import { NextResponse } from "next/server";
import { AIConfigurationError, AIProviderOutputError } from "./ai";

/**
 * Maps AI configuration, transient outage, quota, and malformed output errors
 * into consistent, actionable HTTP responses across AI route handlers.
 */
export function handleAiRouteError(
  error: unknown,
  fallbackMessage: string,
  contextLabel: string
): NextResponse {
  if (error instanceof AIConfigurationError) {
    return NextResponse.json(
      { error: error.message, code: "AI_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  if (error instanceof AIProviderOutputError) {
    return NextResponse.json(
      {
        error: "The AI provider returned an unreadable structured response. Please retry.",
        code: "AI_OUTPUT_INVALID",
      },
      { status: 502 }
    );
  }

  const errMsg = error instanceof Error ? error.message : String(error || "");
  const lowerErr = errMsg.toLowerCase();

  if (
    lowerErr.includes("resource_exhausted") ||
    lowerErr.includes("quota") ||
    lowerErr.includes("429") ||
    lowerErr.includes("rate limit")
  ) {
    return NextResponse.json(
      {
        error:
          "Gemini API quota or rate limit exceeded. Wait for quota reset, upgrade billing, or configure OPENAI_API_KEY in .env.",
        code: "AI_QUOTA_EXCEEDED",
      },
      { status: 429 }
    );
  }

  if (
    errMsg.includes("Gemini connection error") ||
    errMsg.includes("OpenAI fallback error") ||
    lowerErr.includes("timed out") ||
    lowerErr.includes("unavailable") ||
    lowerErr.includes("503")
  ) {
    return NextResponse.json(
      {
        error: "AI provider is temporarily busy or unavailable. Please try again in a few seconds.",
        code: "AI_PROVIDER_UNAVAILABLE",
      },
      { status: 503 }
    );
  }

  console.error(`${contextLabel}:`, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
