export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT,
} from "@/lib/assistant/context";
import { AssistantProviderError, type ChatTurnMessage } from "@/lib/assistant/gemini-chat";
import {
  buildContextualFollowUpSuggestions,
  getAvailableProvidersFromEnv,
  getSafePageGuide,
  normalizeFloatingChatError,
  resolveSelectedProviderModel,
} from "@/lib/assistant/floating-logic";
import { streamAssistantWithVerifiedProvider } from "@/lib/assistant/provider-adapter";
import { logError } from "@/lib/logger";

const guestHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(3000),
});

const guestChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(4000, "Guest messages are limited to 4000 characters."),
  history: z.array(guestHistoryItemSchema).max(8).optional(),
  currentPath: z.string().trim().max(180).optional(),
  modelSelection: z.string().trim().max(100).optional(),
});

function ssePacket(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function POST(req: Request) {
  const requestId = crypto.randomUUID().slice(0, 12);
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`floating-assistant:guest:${ip}`, 20, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Too many messages sent. Please wait a moment and try again.",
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
    const parsed = guestChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid chat payload.",
          code: "INVALID_INPUT",
          requestId,
        },
        { status: 400, headers: { "x-request-id": requestId } }
      );
    }

    const availableProviders = getAvailableProvidersFromEnv();
    const providerResolution = resolveSelectedProviderModel(
      parsed.data.modelSelection,
      availableProviders
    );
    if (!providerResolution.ok) {
      return NextResponse.json(
        {
          error: "SkillBridge AI service is temporarily unavailable.",
          code: providerResolution.code,
          retryable: false,
          requestId,
        },
        { status: 503, headers: { "x-request-id": requestId } }
      );
    }

    const pageGuide = getSafePageGuide(parsed.data.currentPath);
    const history: ChatTurnMessage[] = (parsed.data.history || []).map((item) => ({
      role: item.role,
      content: item.content,
    }));

    const controller = new AbortController();
    req.signal.addEventListener("abort", () => controller.abort(), { once: true });

    let fullText = "";
    let finalModel = providerResolution.selected.model;

    const stream = new ReadableStream({
      async start(streamController) {
        try {
          streamController.enqueue(
            ssePacket("meta", {
              requestId,
              guestMode: true,
              model: finalModel,
              pageGuide,
            })
          );

          for await (const event of streamAssistantWithVerifiedProvider({
            selected: providerResolution.selected,
            systemInstruction: `${SKILLBRIDGE_ASSISTANT_SYSTEM_PROMPT}\n\nPUBLIC GUEST CONTEXT: The visitor is currently browsing "${pageGuide.sectionName}" (${pageGuide.route}). Answer any general coding, career, resume, interview, AI/ML, or SkillBridge AI platform question clearly and helpfully without requiring sign-in. Do not claim access to private user records.`,
            history,
            userPrompt: parsed.data.message,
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
              const followUps = buildContextualFollowUpSuggestions({
                lastUserMessage: parsed.data.message,
                lastAssistantMessage: fullText,
                route: pageGuide.route,
              });
              streamController.enqueue(ssePacket("suggestions", { suggestions: followUps }));
              streamController.enqueue(
                ssePacket("done", {
                  requestId,
                  guestMode: true,
                  model: finalModel,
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
          logError(`Guest assistant stream failure [${requestId}]`, provErr, {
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
    logError(`Guest assistant POST error [${requestId}]`, err);
    return NextResponse.json(
      {
        error: "Unable to process your request right now.",
        code: "INTERNAL_ERROR",
        retryable: true,
        requestId,
      },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}
