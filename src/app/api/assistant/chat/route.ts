export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  buildBoundedConversationHistory,
  buildTurnPrompt,
  generateTitleFromMessage,
  MAX_USER_MESSAGE_CHARS,
  SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT,
} from "@/lib/assistant/context";
import { AssistantProviderError } from "@/lib/assistant/gemini-chat";
import {
  buildContextualFollowUpSuggestions,
  canAccessConversation,
  getAvailableProvidersFromEnv,
  getSafePageGuide,
  normalizeFloatingChatError,
  resolveSelectedProviderModel,
} from "@/lib/assistant/floating-logic";
import { streamAssistantWithVerifiedProvider } from "@/lib/assistant/provider-adapter";
import { logError, logInfo } from "@/lib/logger";

const chatPostSchema = z.object({
  conversationId: z.string().trim().min(1).max(64).optional(),
  message: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(MAX_USER_MESSAGE_CHARS, `Message exceeds ${MAX_USER_MESSAGE_CHARS} characters.`),
  currentPath: z.string().trim().max(180).optional(),
  modelSelection: z.string().trim().max(100).optional(),
  regenerateFromMessageId: z.string().trim().min(1).max(64).optional(),
  temporaryMode: z.boolean().optional(),
});

function ssePacket(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const currentPath = url.searchParams.get("path") || "/";
  const conversationIdParam = url.searchParams.get("conversationId");
  const cursor = url.searchParams.get("cursor") || undefined;
  const limit = Math.min(30, Math.max(1, Number(url.searchParams.get("limit") || 15)));

  const providers = getAvailableProvidersFromEnv();
  const pageGuide = getSafePageGuide(currentPath);

  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({
      authenticated: false,
      providers,
      pageGuide,
      activeConversation: null,
      conversations: [],
      nextCursor: null,
      dbAvailable: true,
    });
  }

  try {
    const recentConversations = await prisma.chatConversation.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: [{ isPinned: "desc" }, { lastMessageAt: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        title: true,
        lastMessageAt: true,
        updatedAt: true,
      },
    });

    const hasMore = recentConversations.length > limit;
    const conversations = hasMore ? recentConversations.slice(0, limit) : recentConversations;
    const nextCursor = hasMore ? conversations[conversations.length - 1]?.id ?? null : null;

    const targetId = conversationIdParam || conversations[0]?.id || null;
    const activeConversation = targetId
      ? await prisma.chatConversation.findFirst({
          where: { id: targetId, userId: user.id },
          include: {
            messages: {
              orderBy: { createdAt: "asc" },
              take: 40,
              select: {
                id: true,
                role: true,
                content: true,
                status: true,
                model: true,
                errorMessage: true,
                createdAt: true,
              },
            },
          },
        })
      : null;

    return NextResponse.json({
      authenticated: true,
      user: { id: user.id, name: user.name },
      providers,
      pageGuide,
      activeConversation,
      conversations,
      nextCursor,
      dbAvailable: true,
    });
  } catch (err) {
    logError("floating_assistant_get_db_error", err, { userId: user.id });
    return NextResponse.json({
      authenticated: true,
      user: { id: user.id, name: user.name },
      providers,
      pageGuide,
      activeConversation: null,
      conversations: [],
      nextCursor: null,
      dbAvailable: false,
      warning: "Database is temporarily unavailable. Chat history could not be loaded.",
    });
  }
}

export async function POST(req: Request) {
  const requestId = crypto.randomUUID().slice(0, 12);

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to chat with SkillBridge AI.", code: "UNAUTHORIZED", requestId },
        { status: 401, headers: { "x-request-id": requestId } }
      );
    }

    const rate = checkRateLimit(`assistant:floating:${user.id}`, 30, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "AI usage limit reached. Please wait briefly before sending another message.",
          code: "RATE_LIMITED",
          retryable: true,
          requestId,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSeconds),
            "x-request-id": requestId,
          },
        }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = chatPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid chat request.",
          code: "VALIDATION_ERROR",
          requestId,
        },
        { status: 400, headers: { "x-request-id": requestId } }
      );
    }

    const available = getAvailableProvidersFromEnv();
    const providerResolution = resolveSelectedProviderModel(
      parsed.data.modelSelection,
      available
    );
    if (!providerResolution.ok) {
      return NextResponse.json(
        {
          error: providerResolution.message,
          code: providerResolution.code,
          retryable: false,
          requestId,
        },
        {
          status: providerResolution.code === "MISSING_API_KEY" ? 503 : 400,
          headers: { "x-request-id": requestId },
        }
      );
    }

    let conversationId = parsed.data.conversationId || null;
    const persisted = !parsed.data.temporaryMode;
    let userMsgId = `temp-u-${requestId}`;
    let assistantMsgId = `temp-a-${requestId}`;
    let priorMessages: Array<{ role: string; content: string; status: string }> = [];
    let authorizedContextLines = "";

    const pageGuide = getSafePageGuide(parsed.data.currentPath);

    if (persisted) {
      try {
        if (conversationId) {
          const owned = await prisma.chatConversation.findFirst({
            where: { id: conversationId },
            select: { id: true, userId: true, title: true },
          });
          if (!owned || !canAccessConversation(owned.userId, user.id)) {
            return NextResponse.json(
              { error: "Conversation not found.", code: "NOT_FOUND", requestId },
              { status: 404, headers: { "x-request-id": requestId } }
            );
          }
        } else {
          const created = await prisma.chatConversation.create({
            data: {
              userId: user.id,
              title: generateTitleFromMessage(parsed.data.message),
            },
          });
          conversationId = created.id;
        }

        let reuseExistingUserMessage = false;
        if (parsed.data.regenerateFromMessageId) {
          const target = await prisma.chatMessage.findFirst({
            where: {
              id: parsed.data.regenerateFromMessageId,
              conversationId,
              userId: user.id,
            },
          });
          if (target) {
            await prisma.chatMessage.deleteMany({
              where: {
                conversationId,
                userId: user.id,
                createdAt: { gte: target.createdAt },
              },
            });
            if (target.role === "assistant") {
              const latestRemaining = await prisma.chatMessage.findFirst({
                where: { conversationId, userId: user.id },
                orderBy: { createdAt: "desc" },
                select: { id: true, role: true, content: true },
              });
              if (
                latestRemaining &&
                latestRemaining.role === "user" &&
                latestRemaining.content.trim() === parsed.data.message.trim()
              ) {
                reuseExistingUserMessage = true;
                userMsgId = latestRemaining.id;
              }
            }
          }
        }

        const [loadedPrior, careerProfile, activeRoadmaps, latestResume, latestScan, appCount] =
          await Promise.all([
            prisma.chatMessage.findMany({
              where: { conversationId, userId: user.id },
              orderBy: { createdAt: "asc" },
              take: 40,
              select: { role: true, content: true, status: true },
            }),
            prisma.careerProfile.findUnique({
              where: { userId: user.id },
              select: {
                targetRole: true,
                experienceLevel: true,
                weeklyHoursAvailable: true,
                technicalSkills: true,
              },
            }),
            prisma.careerRoadmap.findMany({
              where: { userId: user.id, status: "ACTIVE" },
              orderBy: { updatedAt: "desc" },
              take: 2,
              select: {
                id: true,
                targetRole: true,
                currentVersion: true,
                tasks: {
                  where: { status: { not: "COMPLETED" } },
                  orderBy: { taskOrder: "asc" },
                  take: 3,
                  select: { title: true, status: true },
                },
              },
            }),
            prisma.resume.findMany({
              where: { userId: user.id },
              orderBy: { createdAt: "desc" },
              take: 3,
              select: { title: true },
            }),
            prisma.repositoryScan.findFirst({
              where: { userId: user.id, status: "COMPLETED" },
              orderBy: { scannedAt: "desc" },
              select: { owner: true, repo: true, overallScore: true },
            }),
            prisma.jobApplication.count({ where: { userId: user.id } }),
          ]);

        // If regenerating with reused user message, exclude that trailing user turn from history
        priorMessages =
          reuseExistingUserMessage && loadedPrior.length > 0
            ? loadedPrior.slice(0, loadedPrior.length - 1)
            : loadedPrior;

        if (!reuseExistingUserMessage) {
          const userMsgRecord = await prisma.chatMessage.create({
            data: {
              conversationId,
              userId: user.id,
              role: "user",
              content: parsed.data.message,
              status: "COMPLETED",
            },
          });
          userMsgId = userMsgRecord.id;
        }

        const assistantMsgRecord = await prisma.chatMessage.create({
          data: {
            conversationId,
            userId: user.id,
            role: "assistant",
            content: "",
            status: "STREAMING",
            model: providerResolution.selected.model,
          },
        });
        assistantMsgId = assistantMsgRecord.id;

        const skillNames = Array.isArray(careerProfile?.technicalSkills)
          ? (careerProfile.technicalSkills as Array<{ name?: string }>)
              .map((s) => s?.name)
              .filter(Boolean)
              .slice(0, 12)
          : [];

        authorizedContextLines = [
          `Active route: ${pageGuide.route} (${pageGuide.sectionName})`,
          `Target role: ${careerProfile?.targetRole || user.targetRole || "Not specified yet"}`,
          careerProfile
            ? `Profile availability: ${careerProfile.experienceLevel}, ${careerProfile.weeklyHoursAvailable} hrs/wk`
            : null,
          skillNames.length > 0 ? `Profile skills: ${skillNames.join(", ")}` : null,
          activeRoadmaps.length > 0
            ? `Active roadmaps: ${activeRoadmaps
                .map((r) => {
                  const nextTasks = r.tasks.map((t) => t.title).join("; ");
                  return `${r.targetRole} (v${r.currentVersion})${nextTasks ? ` [Next: ${nextTasks}]` : ""}`;
                })
                .join(", ")}`
            : "No active career roadmap yet",
          `Saved resumes (${latestResume.length}): ${
            latestResume.map((r) => r.title).join(", ") || "None yet"
          }`,
          latestScan
            ? `Latest GitHub scan: ${latestScan.owner}/${latestScan.repo} (${latestScan.overallScore}/100)`
            : null,
          appCount > 0 ? `Tracked job applications: ${appCount}` : null,
        ]
          .filter(Boolean)
          .join("\n");
      } catch (dbErr) {
        logError("floating_assistant_db_unavailable", dbErr, { requestId, userId: user.id });
        const dbNorm = normalizeFloatingChatError({ code: "DATABASE_UNAVAILABLE" });
        return NextResponse.json(
          {
            error: dbNorm.error,
            code: dbNorm.code,
            retryable: true,
            temporaryModeAvailable: true,
            requestId,
          },
          { status: dbNorm.status, headers: { "x-request-id": requestId } }
        );
      }
    } else {
      authorizedContextLines = [
        `Active route: ${pageGuide.route} (${pageGuide.sectionName})`,
        "Session mode: Temporary unpersisted session (database unavailable or user requested temporary mode)",
      ].join("\n");
    }

    const { history } = buildBoundedConversationHistory(priorMessages);
    const promptText = buildTurnPrompt({
      userMessage: parsed.data.message,
      toolContext: authorizedContextLines,
    });

    logInfo("floating_assistant_stream_start", {
      requestId,
      userId: user.id,
      provider: providerResolution.selected.provider,
      model: providerResolution.selected.model,
      persisted,
    });

    const controller = new AbortController();
    req.signal.addEventListener("abort", () => controller.abort(), { once: true });

    const stream = new ReadableStream<Uint8Array>({
      async start(streamController) {
        let fullText = "";
        let finalModel = providerResolution.selected.model;
        let finalProvider = providerResolution.selected.provider;

        try {
          streamController.enqueue(
            ssePacket("meta", {
              requestId,
              conversationId,
              userMessageId: userMsgId,
              assistantMessageId: assistantMsgId,
              provider: finalProvider,
              model: finalModel,
              persisted,
              temporaryMode: !persisted,
              pageGuide,
            })
          );

          for await (const event of streamAssistantWithVerifiedProvider({
            selected: providerResolution.selected,
            systemInstruction: SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT,
            history,
            userPrompt: promptText,
            signal: controller.signal,
            timeoutMs: 45000,
          })) {
            if (event.type === "delta") {
              fullText += event.text;
              finalModel = event.model;
              streamController.enqueue(
                ssePacket("delta", { text: event.text, model: event.model })
              );
            } else if (event.type === "done") {
              finalModel = event.model;
              finalProvider = event.provider as "gemini" | "openai";

              let savedToDb = false;
              if (persisted && conversationId) {
                try {
                  await prisma.$transaction(async (tx) => {
                    await tx.chatMessage.update({
                      where: { id: assistantMsgId },
                      data: {
                        content: fullText,
                        status: "COMPLETED",
                        model: finalModel,
                        tokenUsage: event.usage ? (event.usage as object) : undefined,
                      },
                    });
                    await tx.chatConversation.update({
                      where: { id: conversationId! },
                      data: { lastMessageAt: new Date() },
                    });
                    await tx.usageRecord.create({
                      data: {
                        userId: user.id,
                        feature: "FLOATING_ASSISTANT",
                        provider: finalProvider,
                        model: finalModel,
                        tokensOrUnits: event.usage?.totalTokenCount ?? 1,
                        status: "SUCCESS",
                      },
                    });
                  });
                  savedToDb = true;
                } catch (saveErr) {
                  logError("floating_assistant_save_failed", saveErr, {
                    requestId,
                    userId: user.id,
                  });
                }
              }

              const followUps = buildContextualFollowUpSuggestions({
                lastUserMessage: parsed.data.message,
                lastAssistantMessage: fullText,
                route: pageGuide.route,
              });

              streamController.enqueue(ssePacket("suggestions", { suggestions: followUps }));
              streamController.enqueue(
                ssePacket("done", {
                  requestId,
                  conversationId,
                  assistantMessageId: assistantMsgId,
                  model: finalModel,
                  provider: finalProvider,
                  persisted: savedToDb,
                  usage: event.usage ?? null,
                })
              );
            }
          }
        } catch (err) {
          const provErr =
            err instanceof AssistantProviderError
              ? err
              : new AssistantProviderError(
                  err instanceof Error ? err.message : "Assistant error",
                  "PROVIDER_ERROR",
                  502,
                  true
                );

          const normalized = normalizeFloatingChatError(provErr);
          const isAborted = normalized.code === "ABORTED";

          if (persisted) {
            await prisma.chatMessage
              .update({
                where: { id: assistantMsgId },
                data: {
                  content: fullText,
                  status: isAborted && fullText.length > 0 ? "INTERRUPTED" : "FAILED",
                  errorMessage: normalized.error,
                  model: finalModel,
                },
              })
              .catch(() => null);
          }

          logError(`Floating assistant stream failure [${requestId}]`, provErr, {
            code: normalized.code,
          });

          try {
            streamController.enqueue(
              ssePacket("error", {
                requestId,
                code: normalized.code,
                error: normalized.error,
                retryable: normalized.retryable,
                partialText: fullText,
              })
            );
          } catch {
            // Stream closed
          }
        } finally {
          try {
            streamController.close();
          } catch {
            // Stream closed
          }
        }
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "x-request-id": requestId,
      },
    });
  } catch (err) {
    logError(`Floating assistant POST error [${requestId}]`, err);
    return NextResponse.json(
      {
        error: "Your conversation could not be saved or initialized cleanly.",
        code: "INTERNAL_ERROR",
        retryable: true,
        requestId,
      },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}

export async function DELETE(req: Request) {
  const requestId = crypto.randomUUID().slice(0, 12);
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", requestId }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get("conversationId");
    if (!conversationId) {
      return NextResponse.json(
        { error: "conversationId is required.", requestId },
        { status: 400 }
      );
    }

    const deleted = await prisma.chatConversation.deleteMany({
      where: { id: conversationId, userId: user.id },
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Conversation not found.", requestId },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, requestId });
  } catch (err) {
    logError(`Floating assistant DELETE error [${requestId}]`, err);
    return NextResponse.json(
      {
        error: "Your conversation could not be deleted because the database is unavailable.",
        code: "DATABASE_UNAVAILABLE",
        requestId,
      },
      { status: 503 }
    );
  }
}
