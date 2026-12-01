export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getIntegrationStatus } from "@/lib/env";
import { buildMlServiceUrl } from "@/lib/ml-client";

export async function GET() {
  const status = getIntegrationStatus();

  let dbStatus: "connected" | "unconfigured" | "error" = "unconfigured";
  let dbLatencyMs: number | null = null;
  if (status.databaseConfigured) {
    const start = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbStatus = "connected";
      dbLatencyMs = Date.now() - start;
    } catch {
      dbStatus = "error";
    }
  }

  let mlStatus: "online" | "offline" = "offline";
  let mlLatencyMs: number | null = null;
  try {
    const start = Date.now();
    const res = await fetch(buildMlServiceUrl("/health"), {
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (res.ok) {
      mlStatus = "online";
      mlLatencyMs = Date.now() - start;
    }
  } catch {
    mlStatus = "offline";
  }

  return NextResponse.json({
    ok: dbStatus === "connected",
    timestamp: new Date().toISOString(),
    services: {
      webApp: { status: "online" },
      database: { status: dbStatus, latencyMs: dbLatencyMs },
      aiGemini: { configured: status.geminiConfigured },
      aiOpenAI: { configured: status.openaiConfigured },
      googleOAuth: { configured: status.googleOAuthConfigured },
      githubApi: { configured: true, tokenConfigured: status.githubConfigured },
      mlService: { status: mlStatus, latencyMs: mlLatencyMs, urlConfigured: !!process.env.ML_SERVICE_URL },
    },
  });
}
