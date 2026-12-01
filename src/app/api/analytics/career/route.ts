export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { parseAnalyticsQuery } from "@/lib/analytics/summary";
import { getCareerAnalyticsForUser } from "@/lib/analytics/queries";

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const parsed = parseAnalyticsQuery(searchParams);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const roleOverride = searchParams.get("role");
    const data = await getCareerAnalyticsForUser({
      userId: user.id,
      targetRole: user.targetRole,
      roleOverride,
      query: parsed.value,
    });

    return NextResponse.json(data);
  } catch (error) {
    console.error("Career analytics API error:", error);
    return NextResponse.json(
      { error: "Unable to load career analytics metrics." },
      { status: 500 }
    );
  }
}
