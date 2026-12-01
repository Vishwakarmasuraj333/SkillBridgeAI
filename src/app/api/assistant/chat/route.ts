export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  getAvailableProvidersFromEnv,
  getSafePageGuide,
  normalizeFloatingChatError,
  resolveSelectedProviderModel,
} from "@/lib/assistant/floating-logic";
import { streamAssistantWithVerifiedProvider } from "@/lib/assistant/provider-adapter";
import { logError } from "@/lib/logger";

const chatPostSchema = z.object({
  conversationId: z.string().trim().min(1).max(64).optional(),
  message: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(MAX_USER_MESSAGE_CHARS, `Message exceeds ${MAX_USER_MESSAGE_CHARS} characters.`),
  currentPath: z.string().trim().max(180).optional(),
  modelSelection: z.string().trim().max(100).optional(),
  regenerateFromMessageId: z.string().trim().max(64).optional(),
});

function ssePacket(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const currentPath = url.searchParams.get("path") || "/";
  const conversationIdParam = url.searchParams.get("conversationId");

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
    });
  }

  const recentConversations = await prisma.chatConversation.findMany({
    where: { userId: user.id, archivedAt: null },
    orderBy: [{ isPinned: "desc" }, { lastMessageAt: "desc" }],
    take: 15,
    select: {
      id: true,
      title: true,
      lastMessageAt: true,
      updatedAt: true,
    },
  });

  const targetId = conversationIdParam || recentConversations[0]?.id || null;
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
    conversations: recentConversations,
  });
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

    // Load or create user-owned conversation cleanly
    let conversationId = parsed.data.conversationId || null;
    if (conversationId) {
      const owned = await prisma.chatConversation.findFirst({
        where: { id: conversationId, userId: user.id },
        select: { id: true, title: true },
      });
      if (!owned) {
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
      }
    }

    const [priorMessages, careerProfile, activeRoadmaps, resumeCount] = await Promise.all([
      prisma.chatMessage.findMany({
        where: { conversationId, userId: user.id },
        orderBy: { createdAt: "asc" },
        take: 40,
        select: { role: true, content: true, status: true },
      }),
      prisma.careerProfile.findUnique({
        where: { userId: user.id },
        select: { targetRole: true, experienceLevel: true, weeklyHoursAvailable: true },
      }),
      prisma.careerRoadmap.findMany({
        where: { userId: user.id, status: "ACTIVE" },
        orderBy: { updatedAt: "desc" },
        take: 2,
        select: { id: true, targetRole: true, currentVersion: true },
      }),
      prisma.resume.count({ where: { userId: user.id } }),
    ]);

    const userMsgRecord = await prisma.chatMessage.create({
      data: {
        conversationId,
        userId: user.id,
        role: "user",
        content: parsed.data.message,
        status: "COMPLETED",
      },
    });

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

    const { history } = buildBoundedConversationHistory(priorMessages);
    const pageGuide = getSafePageGuide(parsed.data.currentPath);
    const authorizedContextLines = [
      `Active route: ${pageGuide.route} (${pageGuide.sectionName})`,
      `Target role: ${careerProfile?.targetRole || user.targetRole || "Not specified yet"}`,
      careerProfile
        ? `Profile availability: ${careerProfile.experienceLevel}, ${careerProfile.weeklyHoursAvailable} hrs/wk`
        : null,
      activeRoadmaps.length > 0
        ? `Active roadmaps: ${activeRoadmaps.map((r) => `${r.targetRole} (v${r.currentVersion})`).join(", ")}`
        : "No active career roadmap yet",
      `Saved resumes count: ${resumeCount}`,
    ]
      .filter(Boolean)
      .join("\n");

    const promptText = buildTurnPrompt({
      userMessage: parsed.data.message,
      toolContext: authorizedContextLines,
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
              userMessageId: userMsgRecord.id,
              assistantMessageId: assistantMsgRecord.id,
              provider: finalProvider,
              model: finalModel,
              pageGuide,
            })
          );

          for await (const event of streamAssistantWithVerifiedProvider({
            selected: providerResolution.selected,
            systemInstruction: SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT,
            history,
            userPrompt: promptText,
            signal: controller.signal,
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

              await prisma.$transaction(async (tx) => {
                await tx.chatMessage.update({
                  where: { id: assistantMsgRecord.id },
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
                  assistantMessageId: assistantMsgRecord.id,
                  model: finalModel,
                  provider: finalProvider,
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

          await prisma.chatMessage
            .update({
              where: { id: assistantMsgRecord.id },
              data: {
                content: fullText,
                status: isAborted && fullText.length > 0 ? "INTERRUPTED" : "FAILED",
                errorMessage: normalized.error,
                model: finalModel,
              },
            })
            .catch(() => null);

          logError(`Floating assistant stream failure [${requestId}]`, provErr);

          streamController.enqueue(
            ssePacket("error", {
              requestId,
              code: normalized.code,
              error: normalized.error,
              retryable: normalized.retryable,
              partialText: fullText,
            })
          );
        } finally {
          streamController.close();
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
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const conversationId = searchParams.get("conversationId");
  if (!conversationId) {
    return NextResponse.json({ error: "conversationId is required." }, { status: 400 });
  }

  const deleted = await prisma.chatConversation.deleteMany({
    where: { id: conversationId, userId: user.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
