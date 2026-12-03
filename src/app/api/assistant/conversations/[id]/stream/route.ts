export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  AssistantProviderError,
  getGeminiChatConfig,
  normalizeGeminiError,
} from "@/lib/assistant/gemini-chat";
import { streamAssistantWithAutoFallback } from "@/lib/assistant/provider-adapter";
import {
  buildBoundedConversationHistory,
  buildTurnPrompt,
  generateTitleFromMessage,
  MAX_USER_MESSAGE_CHARS,
  SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT,
} from "@/lib/assistant/context";
import { assistantToolSchema, executeSkillBridgeTool } from "@/lib/assistant/tools";
import { logError } from "@/lib/logger";

const attachmentPayloadSchema = z.object({
  name: z.string().trim().min(1).max(160),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
  extractedChars: z.number().int().nonnegative(),
  content: z.string().max(15000),
});

const streamRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(MAX_USER_MESSAGE_CHARS, `Message exceeds ${MAX_USER_MESSAGE_CHARS} characters.`),
  attachments: z.array(attachmentPayloadSchema).max(3).optional().default([]),
  toolAction: assistantToolSchema.optional(),
  replaceFromMessageId: z.string().trim().optional(),
});

function sseEvent(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(`assistant:stream:${user.id}`, 30, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Assistant rate limit reached. Please wait briefly before sending another message." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const { id: conversationId } = await params;
  const conversation = await prisma.chatConversation.findFirst({
    where: { id: conversationId, userId: user.id },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = streamRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid chat request." },
      { status: 400 }
    );
  }

  const config = getGeminiChatConfig();
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());
  if (!config.configured && !hasOpenAi) {
    return NextResponse.json(
      {
        error:
          "AI provider API key is not configured on the server. Add GEMINI_API_KEY or OPENAI_API_KEY in settings.",
        code: "MISSING_API_KEY",
      },
      { status: 503 }
    );
  }

  // If editing & resubmitting an earlier user message, remove that message and subsequent turns
  if (parsed.data.replaceFromMessageId) {
    const targetMsg = await prisma.chatMessage.findFirst({
      where: {
        id: parsed.data.replaceFromMessageId,
        conversationId,
        userId: user.id,
      },
    });
    if (targetMsg) {
      await prisma.chatMessage.deleteMany({
        where: {
          conversationId,
          userId: user.id,
          createdAt: { gte: targetMsg.createdAt },
        },
      });
    }
  }

  // Optional SkillBridge tool execution before model turn
  let toolContext: string | null = null;
  let toolResultsMeta: unknown = null;
  if (parsed.data.toolAction) {
    try {
      const toolOutput = await executeSkillBridgeTool(user.id, parsed.data.toolAction);
      toolResultsMeta = toolOutput;
      toolContext = `Tool "${toolOutput.tool}" output:\nSummary: ${toolOutput.summary}\nData: ${JSON.stringify(
        toolOutput.data
      ).slice(0, 6000)}`;
    } catch (toolErr) {
      return NextResponse.json(
        {
          error:
            toolErr instanceof Error ? toolErr.message : "Failed to run SkillBridge tool.",
        },
        { status: 400 }
      );
    }
  }

  // Load bounded prior conversation messages
  const priorMessages = await prisma.chatMessage.findMany({
    where: { conversationId, userId: user.id },
    orderBy: { createdAt: "asc" },
    take: 40,
    select: { role: true, content: true, status: true },
  });

  const { history } = buildBoundedConversationHistory(priorMessages);
  const turnPrompt = buildTurnPrompt({
    userMessage: parsed.data.message,
    attachments: parsed.data.attachments,
    toolContext,
  });

  // Persist user message and placeholder streaming assistant message
  const attachmentsMeta = parsed.data.attachments.map((a) => ({
    name: a.name,
    mimeType: a.mimeType,
    sizeBytes: a.sizeBytes,
    extractedChars: a.extractedChars,
  }));

  const userMsg = await prisma.chatMessage.create({
    data: {
      conversationId,
      userId: user.id,
      role: "user",
      content: parsed.data.message,
      status: "COMPLETED",
      attachmentsMeta: attachmentsMeta.length > 0 ? attachmentsMeta : undefined,
      toolResults: toolResultsMeta ? (toolResultsMeta as object) : undefined,
    },
  });

  const assistantMsg = await prisma.chatMessage.create({
    data: {
      conversationId,
      userId: user.id,
      role: "assistant",
      content: "",
      status: "STREAMING",
      model: config.primaryModel,
    },
  });

  const nextTitle =
    conversation.title === "New Conversation" && priorMessages.length === 0
      ? generateTitleFromMessage(parsed.data.message)
      : conversation.title;

  await prisma.chatConversation.update({
    where: { id: conversationId },
    data: {
      title: nextTitle,
      lastMessageAt: new Date(),
    },
  });

  const abortController = new AbortController();
  req.signal.addEventListener("abort", () => abortController.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let accumulated = "";
      let modelUsed = config.primaryModel;
      let finalized = false;

      try {
        controller.enqueue(
          sseEvent("meta", {
            conversationId,
            conversationTitle: nextTitle,
            userMessageId: userMsg.id,
            assistantMessageId: assistantMsg.id,
            toolResult: toolResultsMeta,
          })
        );

        for await (const part of streamAssistantWithAutoFallback({
          systemInstruction: SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT,
          history,
          userPrompt: turnPrompt,
          signal: abortController.signal,
        })) {
          if (part.type === "delta") {
            accumulated += part.text;
            modelUsed = part.model;
            controller.enqueue(
              sseEvent("delta", {
                messageId: assistantMsg.id,
                text: part.text,
                model: part.model,
              })
            );
          } else if (part.type === "done") {
            modelUsed = part.model;
            await prisma.$transaction([
              prisma.chatMessage.update({
                where: { id: assistantMsg.id },
                data: {
                  content: accumulated,
                  status: "COMPLETED",
                  model: modelUsed,
                  tokenUsage: part.usage ? (part.usage as object) : undefined,
                },
              }),
              prisma.usageRecord.create({
                data: {
                  userId: user.id,
                  feature: "ASSISTANT_CHAT",
                  provider: "gemini",
                  model: modelUsed,
                  tokensOrUnits: part.usage?.totalTokenCount ?? 1,
                },
              }),
            ]);

            finalized = true;
            controller.enqueue(
              sseEvent("done", {
                messageId: assistantMsg.id,
                model: modelUsed,
                usage: part.usage ?? null,
                status: "COMPLETED",
              })
            );
          }
        }
      } catch (err) {
        const normalized =
          err instanceof AssistantProviderError ? err : normalizeGeminiError(err);

        if (normalized.code === "ABORTED") {
          await prisma.chatMessage
            .update({
              where: { id: assistantMsg.id },
              data: {
                content: accumulated,
                status: "INTERRUPTED",
                model: modelUsed,
              },
            })
            .catch(() => null);
          finalized = true;
          try {
            controller.enqueue(
              sseEvent("interrupted", {
                messageId: assistantMsg.id,
                content: accumulated,
                status: "INTERRUPTED",
              })
            );
          } catch {
            // Client already closed stream
          }
        } else {
          logError("assistant_stream_error", err, {
            conversationId,
            userId: user.id,
            code: normalized.code,
          });
          await prisma.chatMessage
            .update({
              where: { id: assistantMsg.id },
              data: {
                content: accumulated,
                status: "FAILED",
                model: modelUsed,
                errorMessage: normalized.message,
              },
            })
            .catch(() => null);
          finalized = true;
          try {
            controller.enqueue(
              sseEvent("error", {
                messageId: assistantMsg.id,
                code: normalized.code,
                error: normalized.message,
                retryable: normalized.retryable,
              })
            );
          } catch {
            // Stream closed
          }
        }
      } finally {
        if (!finalized) {
          await prisma.chatMessage
            .update({
              where: { id: assistantMsg.id },
              data: {
                content: accumulated,
                status: accumulated ? "INTERRUPTED" : "FAILED",
              },
            })
            .catch(() => null);
        }
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
