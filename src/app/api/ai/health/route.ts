export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getWorkingGeminiModel } from "@/lib/gemini";

function parseAiErrorMsg(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const msg = raw.toLowerCase();

  if (
    msg.includes("api key") ||
    msg.includes("key invalid") ||
    msg.includes("invalid key") ||
    msg.includes("api_key_invalid") ||
    msg.includes("invalid_api_key") ||
    msg.includes("api key not found")
  ) {
    return "Invalid API key";
  }
  if (
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("429") ||
    msg.includes("rate_limit_exceeded") ||
    msg.includes("resource_exhausted") ||
    msg.includes("exhausted") ||
    msg.includes("billing") ||
    msg.includes("insufficient_quota") ||
    msg.includes("credit") ||
    msg.includes("credits") ||
    msg.includes("insufficient")
  ) {
    return "Rate limit, quota, or billing issue encountered.";
  }
  if (
    msg.includes("model_not_found") ||
    msg.includes("model not available") ||
    msg.includes("model not found") ||
    msg.includes("404")
  ) {
    return "Model not available";
  }

  return `Network/API request failed: ${raw || "Unknown error"}`;
}

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let dbConnected = false;
    let dbError: string | null = null;
    try {
      await prisma.user.count();
      dbConnected = true;
    } catch (err: unknown) {
      dbError = err instanceof Error ? err.message : "Failed to query database";
    }

    const geminiConfigured = !!process.env.GEMINI_API_KEY?.trim();
    let geminiWorking = false;
    let geminiWorkingModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    let geminiError: string | null = null;
    if (geminiConfigured) {
      try {
        geminiWorkingModel = await getWorkingGeminiModel();
        geminiWorking = true;
      } catch (err: unknown) {
        geminiError = parseAiErrorMsg(err);
      }
    }

    const openaiConfigured = !!process.env.OPENAI_API_KEY?.trim();
    let openaiWorking = false;
    const openaiWorkingModel = process.env.OPENAI_MODEL || "gpt-4o-mini";
    let openaiError: string | null = null;
    if (openaiConfigured) {
      try {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: openaiWorkingModel,
            messages: [{ role: "user", content: "Reply with only OK" }],
            max_tokens: 5,
          }),
        });

        if (response.status === 200) {
          const json = (await response.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const text = json.choices?.[0]?.message?.content;
          if (text && text.trim().length > 0) {
            openaiWorking = true;
          } else {
            throw new Error("Empty response returned from OpenAI API");
          }
        } else {
          const errText = await response.text();
          let parsedError: { error?: { message?: string } } | null = null;
          try {
            parsedError = JSON.parse(errText) as { error?: { message?: string } };
          } catch {
            parsedError = null;
          }
          const errMsg = parsedError?.error?.message || errText || `Status ${response.status}`;
          throw new Error(errMsg);
        }
      } catch (err: unknown) {
        console.error("Health check - OpenAI failed:", err);
        openaiError = parseAiErrorMsg(err);
      }
    }

    return NextResponse.json({
      database: {
        configured: !!process.env.DATABASE_URL,
        connected: dbConnected,
        error: dbError,
      },
      gemini: {
        configured: geminiConfigured,
        working: geminiWorking,
        model: geminiWorkingModel,
        error: geminiError,
      },
      openai: {
        configured: openaiConfigured,
        working: openaiWorking,
        model: openaiWorkingModel,
        error: openaiError,
      },
    });
  } catch (error: unknown) {
    console.error("Health check handler error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during health check." },
      { status: 500 }
    );
  }
}
