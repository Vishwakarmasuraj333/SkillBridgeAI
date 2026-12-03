export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  AssistantProviderError,
  getGeminiChatConfig,
  normalizeGeminiError,
} from "@/lib/assistant/gemini-chat";
import { streamAssistantWithAutoFallback } from "@/lib/assistant/provider-adapter";
import {
  buildBoundedConversationHistory,
  SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT,
} from "@/lib/assistant/context";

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

  const { id: messageId } = await params;
  const targetMsg = await prisma.chatMessage.findFirst({
    where: { id: messageId, userId: user.id, role: "assistant" },
  });

  if (!targetMsg) {
    return NextResponse.json({ error: "Assistant message not found." }, { status: 404 });
  }

  const config = getGeminiChatConfig();
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());
  if (!config.configured && !hasOpenAi) {
    return NextResponse.json(
      { error: "AI provider API key is not configured on this server.", code: "MISSING_API_KEY" },
      { status: 503 }
    );
  }

  const prior = await prisma.chatMessage.findMany({
    where: {
      conversationId: targetMsg.conversationId,
      userId: user.id,
      createdAt: { lt: targetMsg.createdAt },
    },
    orderBy: { createdAt: "asc" },
    take: 40,
    select: { role: true, content: true, status: true },
  });

  const lastUser = [...prior].reverse().find((m) => m.role === "user");
  if (!lastUser) {
    return NextResponse.json({ error: "No preceding user prompt found to regenerate." }, { status: 400 });
  }

  const historyWithoutLastUser = prior.slice(0, prior.length - 1);
  const { history } = buildBoundedConversationHistory(historyWithoutLastUser);

  await prisma.chatMessage.update({
    where: { id: targetMsg.id },
    data: { content: "", status: "STREAMING", errorMessage: null },
  });

  const abortController = new AbortController();
  req.signal.addEventListener("abort", () => abortController.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let accumulated = "";
      let modelUsed = config.primaryModel;
      try {
        controller.enqueue(
          sseEvent("meta", {
            conversationId: targetMsg.conversationId,
            assistantMessageId: targetMsg.id,
          })
        );

        for await (const part of streamAssistantWithAutoFallback({
          systemInstruction: SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT,
          history,
          userPrompt: lastUser.content,
          signal: abortController.signal,
        })) {
          if (part.type === "delta") {
            accumulated += part.text;
            modelUsed = part.model;
            controller.enqueue(
              sseEvent("delta", { messageId: targetMsg.id, text: part.text, model: part.model })
            );
          } else if (part.type === "done") {
            modelUsed = part.model;
            await prisma.chatMessage.update({
              where: { id: targetMsg.id },
              data: {
                content: accumulated,
                status: "COMPLETED",
                model: modelUsed,
                tokenUsage: part.usage ? (part.usage as object) : undefined,
              },
            });
            controller.enqueue(
              sseEvent("done", {
                messageId: targetMsg.id,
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
        const status = normalized.code === "ABORTED" ? "INTERRUPTED" : "FAILED";
        await prisma.chatMessage
          .update({
            where: { id: targetMsg.id },
            data: {
              content: accumulated,
              status,
              errorMessage: status === "FAILED" ? normalized.message : null,
            },
          })
          .catch(() => null);
        try {
          controller.enqueue(
            sseEvent(status === "INTERRUPTED" ? "interrupted" : "error", {
              messageId: targetMsg.id,
              error: normalized.message,
              code: normalized.code,
            })
          );
        } catch {
          // Ignore closed stream
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Ignore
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
