import { GoogleGenAI } from "@google/genai";

const GEMINI_TIMEOUT_MS = 25000;

function getCandidateModels(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  const fallback = process.env.GEMINI_FALLBACK_MODEL?.trim();
  const candidates = [
    configured || "gemini-2.5-flash",
    fallback || "gemini-2.5-flash-lite",
  ];
  return Array.from(new Set(candidates));
}

export async function getWorkingGeminiModel(): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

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
        return modelName;
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini health test failed on all candidate models.");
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

  for (const modelName of models) {
    try {
      const response = await Promise.race([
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
      ]);

      const text = response.text?.trim() || "";
      if (text.length > 0) {
        return { text, modelUsed: modelName };
      }
    } catch (err) {
      lastError = err;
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
  for (const modelName of getCandidateModels()) {
    try {
      const response = await Promise.race([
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
      ]);

      const text = response.text?.trim() || "";
      if (text.length > 0) {
        return text;
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini Vision text extraction failed on all candidate models.");
}
