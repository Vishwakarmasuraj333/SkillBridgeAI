import { GoogleGenAI } from "@google/genai";

const GEMINI_TIMEOUT_MS = 15000;
const HEALTH_CACHE_TTL_MS = 60_000;

interface HealthCacheEntry {
  model: string;
  expiresAt: number;
}

let cachedHealthModel: HealthCacheEntry | null = null;
let pendingHealthProbe: Promise<string> | null = null;

function getCandidateModels(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  const fallback = process.env.GEMINI_FALLBACK_MODEL?.trim();
  const candidates = [
    configured || "gemini-flash-lite-latest",
    fallback || "gemini-3-flash-preview",
    "gemini-flash-lite-latest",
    "gemini-flash-latest",
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite-preview",
  ];
  return Array.from(new Set(candidates));
}

export type GeminiErrorCategory =
  | "invalid_credentials"
  | "hard_quota_exhausted"
  | "rate_limited"
  | "model_not_found"
  | "transient_outage"
  | "unknown";

export function classifyGeminiError(err: unknown): {
  category: GeminiErrorCategory;
  retryable: boolean;
  retryAfterMs?: number;
} {
  const msg = (err instanceof Error ? err.message : String(err || "")).toLowerCase();

  if (
    msg.includes("api_key_invalid") ||
    msg.includes("api key not found") ||
    msg.includes("invalid api key")
  ) {
    return { category: "invalid_credentials", retryable: false };
  }

  if (
    msg.includes("generaterequestsperday") ||
    msg.includes("exceeded your current quota") ||
    msg.includes("billing") ||
    msg.includes("resource_exhausted")
  ) {
    return { category: "hard_quota_exhausted", retryable: false };
  }

  if (msg.includes("model_not_found") || msg.includes("is not found") || msg.includes(" 404 ")) {
    return { category: "model_not_found", retryable: false };
  }

  const retryDelayMatch = msg.match(/retrydelay["':\s]+(\d+)s/i);
  const retryAfterMs = retryDelayMatch ? Math.min(10000, Number(retryDelayMatch[1]) * 1000) : undefined;

  if (msg.includes("429") || msg.includes("rate limit")) {
    return { category: "rate_limited", retryable: true, retryAfterMs };
  }

  if (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("timed out") ||
    msg.includes("econnreset") ||
    msg.includes("fetch failed")
  ) {
    return { category: "transient_outage", retryable: true };
  }

  return { category: "unknown", retryable: false };
}

async function sleepWithJitter(baseMs: number): Promise<void> {
  const jitter = Math.floor(Math.random() * 250);
  await new Promise((resolve) => setTimeout(resolve, baseMs + jitter));
}

async function executeWithBackoff<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      if (!classified.retryable || attempt === maxAttempts - 1) {
        throw err;
      }
      const delayMs = classified.retryAfterMs ?? Math.min(4000, 600 * 2 ** attempt);
      await sleepWithJitter(delayMs);
    }
  }
  throw lastError;
}

export async function getWorkingGeminiModel(): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const now = Date.now();
  if (cachedHealthModel && cachedHealthModel.expiresAt > now) {
    return cachedHealthModel.model;
  }

  if (pendingHealthProbe) {
    return pendingHealthProbe;
  }

  pendingHealthProbe = (async () => {
    const client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
    let lastError: unknown = null;

    for (const modelName of getCandidateModels()) {
      try {
        const response = await Promise.race([
          client.models.generateContent({
            model: modelName,
            contents: "Reply with only OK",
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Gemini health probe timed out")), 10000)
          ),
        ]);
        const text = response.text?.trim() || "";
        if (text.length > 0) {
          cachedHealthModel = { model: modelName, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
          return modelName;
        }
      } catch (err) {
        lastError = err;
        const classified = classifyGeminiError(err);
        if (classified.category === "invalid_credentials") {
          throw err;
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("Gemini health test failed on all candidate models.");
  })();

  try {
    return await pendingHealthProbe;
  } finally {
    pendingHealthProbe = null;
  }
}

export async function testGemini(): Promise<{ success: boolean; model: string; error?: string }> {
  try {
    const workingModel = await getWorkingGeminiModel();
    return { success: true, model: workingModel };
  } catch (err) {
    return {
      success: false,
      model: "",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function generateGeminiContent(
  prompt: string,
  systemInstruction: string
): Promise<{ text: string; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
  const models = getCandidateModels();
  let lastError: unknown = null;

  for (let i = 0; i < models.length; i++) {
    const modelName = models[i];
    const hasMoreModels = i < models.length - 1;
    try {
      const response = await executeWithBackoff(
        () =>
          Promise.race([
            client.models.generateContent({
              model: modelName,
              contents: prompt,
              config: {
                systemInstruction,
                responseMimeType: "application/json",
              },
            }),
            new Promise<never>((_, reject) =>
              setTimeout(
                () => reject(new Error(`Gemini request timed out after ${GEMINI_TIMEOUT_MS}ms`)),
                GEMINI_TIMEOUT_MS
              )
            ),
          ]),
        hasMoreModels ? 1 : 2
      );

      const text = response.text?.trim() || "";
      if (text.length > 0) {
        return { text, modelUsed: modelName };
      }
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      if (classified.category === "invalid_credentials") {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini failed to generate structured content.");
}

export async function extractTextFromFileWithGemini(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
  const prompt =
    "Extract all readable resume text from this file. Return only clean plain text. Do not summarize. Preserve name, email, phone, links, skills, education, experience, projects, certifications, and dates.";

  let lastError: unknown = null;
  const ocrModels = getCandidateModels();
  for (let i = 0; i < ocrModels.length; i++) {
    const modelName = ocrModels[i];
    const hasMoreModels = i < ocrModels.length - 1;
    try {
      const response = await executeWithBackoff(
        () =>
          Promise.race([
            client.models.generateContent({
              model: modelName,
              contents: [
                {
                  inlineData: {
                    data: buffer.toString("base64"),
                    mimeType,
                  },
                },
                prompt,
              ],
            }),
            new Promise<never>((_, reject) =>
              setTimeout(
                () => reject(new Error(`Gemini OCR timed out for ${fileName}`)),
                GEMINI_TIMEOUT_MS
              )
            ),
          ]),
        hasMoreModels ? 1 : 2
      );

      const text = response.text?.trim() || "";
      if (text.length > 0) {
        return text;
      }
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      if (classified.category === "invalid_credentials") {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini Vision text extraction failed on all candidate models.");
}
