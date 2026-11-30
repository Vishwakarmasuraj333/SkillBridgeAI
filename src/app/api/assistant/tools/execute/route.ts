export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { assistantToolSchema, executeSkillBridgeTool } from "@/lib/assistant/tools";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(`assistant:tool:${user.id}`, 30, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Tool rate limit reached. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = assistantToolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Unsupported or invalid SkillBridge tool request." },
      { status: 400 }
    );
  }

  try {
    const result = await executeSkillBridgeTool(user.id, parsed.data);
    await prisma.activityLog
      .create({
        data: {
          userId: user.id,
          action: "ASSISTANT_TOOL",
          message: `Executed assistant tool: ${parsed.data.tool}`,
          details: result.summary,
        },
      })
      .catch(() => null);

    return NextResponse.json({ success: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tool execution failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
