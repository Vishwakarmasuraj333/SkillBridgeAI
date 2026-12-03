import { GoogleGenAI } from "@google/genai";

export type AssistantErrorCode =
  | "MISSING_API_KEY"
  | "INVALID_API_KEY"
  | "RATE_LIMITED"
  | "MODEL_UNAVAILABLE"
  | "TIMEOUT"
  | "ABORTED"
  | "PROVIDER_ERROR";

export class AssistantProviderError extends Error {
  code: AssistantErrorCode;
  statusCode: number;
  retryable: boolean;

  constructor(
    message: string,
    code: AssistantErrorCode,
    statusCode = 502,
    retryable = false
  ) {
    super(message);
    this.name = "AssistantProviderError";
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export interface AssistantUsageMetadata {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

export interface ChatTurnMessage {
  role: "user" | "assistant";
  content: string;
}

export function getGeminiChatConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3-flash-preview";
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.1-flash-lite";
  return {
    configured: apiKey.length > 0,
    primaryModel,
    fallbackModel,
    candidateModels: Array.from(
      new Set([
        primaryModel,
        fallbackModel,
        "gemini-flash-lite-latest",
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3-flash-preview",
        "gemini-flash-latest",
        "gemini-3.1-flash-lite-preview",
      ])
    ),
  };
}

export function normalizeGeminiError(err: unknown): AssistantProviderError {
  if (err instanceof AssistantProviderError) return err;

  const rawMsg = err instanceof Error ? err.message : String(err);
  const lower = rawMsg.toLowerCase();

  if (err instanceof Error && (err.name === "AbortError" || lower.includes("abort"))) {
    return new AssistantProviderError(
      "Generation was stopped.",
      "ABORTED",
      499,
      false
    );
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return new AssistantProviderError(
      "Gemini request timed out. Please retry.",
      "TIMEOUT",
      504,
      true
    );
  }
  if (
    lower.includes("api_key_invalid") ||
    lower.includes("invalid api key") ||
    lower.includes("api key not valid") ||
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated")
  ) {
    return new AssistantProviderError(
      "Gemini API authentication failed. Verify GEMINI_API_KEY on the server.",
      "INVALID_API_KEY",
      401,
      false
    );
  }
  if (
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted")
  ) {
    return new AssistantProviderError(
      "Gemini API rate limit or quota reached. Please wait briefly and retry.",
      "RATE_LIMITED",
      429,
      true
    );
  }
  if (
    lower.includes("404") ||
    lower.includes("not found") ||
    lower.includes("unsupported") ||
    lower.includes("model")
  ) {
    return new AssistantProviderError(
      "Configured Gemini model is unavailable. Check GEMINI_MODEL in .env.",
      "MODEL_UNAVAILABLE",
      502,
      true
    );
  }

  return new AssistantProviderError(
    "Gemini service encountered a temporary error. Please retry.",
    "PROVIDER_ERROR",
    502,
    true
  );
}

export async function* streamAssistantChat(params: {
  systemInstruction: string;
  history: ChatTurnMessage[];
  userPrompt: string;
  preferredModel?: string;
  signal?: AbortSignal;
  maxOutputTokens?: number;
  timeoutMs?: number;
  clientOverride?: {
    models: {
      generateContentStream: (args: Record<string, unknown>) => Promise<
        AsyncIterable<{
          text?: string;
          usageMetadata?: AssistantUsageMetadata;
        }>
      >;
    };
  };
}): AsyncGenerator<
  | { type: "delta"; text: string; model: string }
  | { type: "done"; model: string; usage?: AssistantUsageMetadata }
> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey && !params.clientOverride) {
    throw new AssistantProviderError(
      "GEMINI_API_KEY is not configured on this server. Add it in .env to enable SkillBridge AI Assistant.",
      "MISSING_API_KEY",
      503,
      false
    );
  }

  const config = getGeminiChatConfig();
  const modelsToTry = params.preferredModel
    ? Array.from(new Set([params.preferredModel, ...config.candidateModels]))
    : config.candidateModels;
  const ai =
    params.clientOverride ??
    new GoogleGenAI({
      apiKey: apiKey!,
      httpOptions: { apiVersion: "v1beta" },
    });
  const timeoutMs = params.timeoutMs ?? 45000;
  const maxOutputTokens = params.maxOutputTokens ?? 4096;

  const contents = [
    ...params.history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    {
      role: "user",
      parts: [{ text: params.userPrompt }],
    },
  ];

  let lastError: AssistantProviderError | null = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const modelName = modelsToTry[i];
    if (params.signal?.aborted) {
      throw new AssistantProviderError("Generation stopped by user.", "ABORTED", 499, false);
    }

    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    let receivedFirstDelta = false;
    const connectTimer = setTimeout(() => {
      if (!receivedFirstDelta) {
        timeoutController.abort();
      }
    }, Math.min(timeoutMs, 9500));
    const abortForwarder = () => timeoutController.abort();
    params.signal?.addEventListener("abort", abortForwarder, { once: true });

    try {
      const responseStream = await ai.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          systemInstruction: params.systemInstruction,
          maxOutputTokens,
          abortSignal: timeoutController.signal,
        },
      });

      let latestUsage: AssistantUsageMetadata | undefined;

      for await (const chunk of responseStream) {
        if (params.signal?.aborted) {
          throw new AssistantProviderError("Generation stopped by user.", "ABORTED", 499, false);
        }
        if (chunk.usageMetadata) {
          latestUsage = {
            promptTokenCount: chunk.usageMetadata.promptTokenCount,
            candidatesTokenCount: chunk.usageMetadata.candidatesTokenCount,
            totalTokenCount: chunk.usageMetadata.totalTokenCount,
          };
        }
        const text = chunk.text || "";
        if (text.length > 0) {
          if (!receivedFirstDelta) {
            receivedFirstDelta = true;
            clearTimeout(connectTimer);
          }
          yield { type: "delta", text, model: modelName };
        }
      }

      clearTimeout(connectTimer);
      clearTimeout(timer);
      params.signal?.removeEventListener("abort", abortForwarder);
      yield { type: "done", model: modelName, usage: latestUsage };
      return;
    } catch (err) {
      clearTimeout(connectTimer);
      clearTimeout(timer);
      params.signal?.removeEventListener("abort", abortForwarder);

      if (params.signal?.aborted) {
        throw new AssistantProviderError("Generation stopped by user.", "ABORTED", 499, false);
      }

      const normalized = timeoutController.signal.aborted
        ? new AssistantProviderError("Gemini request timed out. Please retry.", "TIMEOUT", 504, true)
        : normalizeGeminiError(err);

      lastError = normalized;

      // Never retry permanent auth errors or user cancellations
      if (!normalized.retryable) {
        throw normalized;
      }
    }
  }

  throw (
    lastError ??
    new AssistantProviderError(
      "Unable to reach Gemini models.",
      "PROVIDER_ERROR",
      502,
      true
    )
  );
}
