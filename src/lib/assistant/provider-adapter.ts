import OpenAI from "openai";
import {
  AssistantProviderError,
  streamAssistantChat,
  type AssistantUsageMetadata,
  type ChatTurnMessage,
} from "./gemini-chat";
import type { AvailableAIProviderModel } from "./floating-logic";

export async function* streamAssistantWithVerifiedProvider(params: {
  selected: AvailableAIProviderModel;
  systemInstruction: string;
  history: ChatTurnMessage[];
  userPrompt: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  geminiClientOverride?: Parameters<typeof streamAssistantChat>[0]["clientOverride"];
}): AsyncGenerator<
  | { type: "delta"; text: string; model: string; provider: string }
  | { type: "done"; model: string; provider: string; usage?: AssistantUsageMetadata }
> {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());

  if (params.selected.provider === "gemini") {
    let emittedDelta = false;
    try {
      for await (const evt of streamAssistantChat({
        systemInstruction: params.systemInstruction,
        history: params.history,
        userPrompt: params.userPrompt,
        preferredModel: params.selected.model,
        signal: params.signal,
        timeoutMs: params.timeoutMs,
        clientOverride: params.geminiClientOverride,
      })) {
        if (evt.type === "delta") {
          emittedDelta = true;
          yield { ...evt, provider: "gemini" };
        } else {
          yield { ...evt, provider: "gemini" };
        }
      }
      return;
    } catch (geminiErr) {
      if (params.signal?.aborted || emittedDelta || params.geminiClientOverride || !hasOpenAi) {
        throw geminiErr;
      }
      // Transparently fall back to OpenAI when Gemini fails before streaming
      const openAiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
      yield* streamOpenAiVerified({
        ...params,
        model: openAiModel,
      });
      return;
    }
  }

  let openAiEmittedDelta = false;
  try {
    for await (const evt of streamOpenAiVerified({
      ...params,
      model: params.selected.model,
    })) {
      if (evt.type === "delta") {
        openAiEmittedDelta = true;
      }
      yield evt;
    }
  } catch (openAiErr) {
    if (params.signal?.aborted || openAiEmittedDelta || !hasGemini) {
      throw openAiErr;
    }
    // Transparently fall back to Gemini if OpenAI lacks credits/hits 429/fails
    for await (const evt of streamAssistantChat({
      systemInstruction: params.systemInstruction,
      history: params.history,
      userPrompt: params.userPrompt,
      signal: params.signal,
      timeoutMs: params.timeoutMs,
    })) {
      yield { ...evt, provider: "gemini" };
    }
  }
}

async function* streamOpenAiVerified(params: {
  model: string;
  systemInstruction: string;
  history: ChatTurnMessage[];
  userPrompt: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}): AsyncGenerator<
  | { type: "delta"; text: string; model: string; provider: string }
  | { type: "done"; model: string; provider: string; usage?: AssistantUsageMetadata }
> {
  // Verified OpenAI provider streaming when OPENAI_API_KEY is configured
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new AssistantProviderError(
      "OPENAI_API_KEY is not configured.",
      "MISSING_API_KEY",
      503,
      false
    );
  }

  const openai = new OpenAI({ apiKey });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), params.timeoutMs ?? 45000);
  const forwardAbort = () => controller.abort();
  params.signal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    const stream = await openai.chat.completions.create(
      {
        model: params.model,
        stream: true,
        messages: [
          { role: "system", content: params.systemInstruction },
          ...params.history.map((m) => ({ role: m.role, content: m.content })),
          { role: "user", content: params.userPrompt },
        ],
      },
      { signal: controller.signal }
    );

    for await (const chunk of stream) {
      if (params.signal?.aborted) {
        throw new AssistantProviderError("Generation stopped by user.", "ABORTED", 499, false);
      }
      const delta = chunk.choices[0]?.delta?.content || "";
      if (delta.length > 0) {
        yield { type: "delta", text: delta, model: params.model, provider: "openai" };
      }
    }

    yield { type: "done", model: params.model, provider: "openai" };
  } catch (err) {
    if (err instanceof AssistantProviderError) throw err;
    if (params.signal?.aborted) {
      throw new AssistantProviderError("Generation stopped by user.", "ABORTED", 499, false);
    }
    if (controller.signal.aborted) {
      throw new AssistantProviderError("OpenAI request timed out.", "TIMEOUT", 504, true);
    }
    const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
    if (msg.includes("429") || msg.includes("quota") || msg.includes("rate")) {
      throw new AssistantProviderError(
        "OpenAI rate limit or quota reached.",
        "RATE_LIMITED",
        429,
        true
      );
    }
    if (msg.includes("401") || msg.includes("invalid api key") || msg.includes("incorrect api key")) {
      throw new AssistantProviderError(
        "OpenAI credentials are invalid.",
        "INVALID_API_KEY",
        401,
        false
      );
    }
    throw new AssistantProviderError(
      "OpenAI provider temporarily unavailable.",
      "PROVIDER_ERROR",
      502,
      true
    );
  } finally {
    clearTimeout(timeout);
    params.signal?.removeEventListener("abort", forwardAbort);
  }
}

/**
 * Streams via Gemini first (when GEMINI_API_KEY is set), and transparently falls back
 * to OpenAI if Gemini hits an upstream error before streaming completes.
 */
export async function* streamAssistantWithAutoFallback(params: {
  systemInstruction: string;
  history: ChatTurnMessage[];
  userPrompt: string;
  preferredModel?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}): AsyncGenerator<
  | { type: "delta"; text: string; model: string; provider: string }
  | { type: "done"; model: string; provider: string; usage?: AssistantUsageMetadata }
> {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const openAiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  if (hasGemini) {
    let emittedDelta = false;
    try {
      for await (const evt of streamAssistantChat({
        systemInstruction: params.systemInstruction,
        history: params.history,
        userPrompt: params.userPrompt,
        preferredModel: params.preferredModel,
        signal: params.signal,
        timeoutMs: params.timeoutMs,
      })) {
        if (evt.type === "delta") {
          emittedDelta = true;
          yield { ...evt, provider: "gemini" };
        } else {
          yield { ...evt, provider: "gemini" };
        }
      }
      return;
    } catch (geminiErr) {
      if (params.signal?.aborted || emittedDelta || !openAiKey) {
        throw geminiErr;
      }
    }
  }

  if (!openAiKey) {
    throw new AssistantProviderError(
      "No AI provider credentials configured on server.",
      "MISSING_API_KEY",
      503,
      false
    );
  }

  for await (const evt of streamAssistantWithVerifiedProvider({
    selected: {
      id: `openai:${openAiModel}`,
      provider: "openai",
      model: openAiModel,
      label: `OpenAI (${openAiModel})`,
      supportsStreaming: true,
    },
    systemInstruction: params.systemInstruction,
    history: params.history,
    userPrompt: params.userPrompt,
    signal: params.signal,
    timeoutMs: params.timeoutMs,
  })) {
    yield evt;
  }
}
