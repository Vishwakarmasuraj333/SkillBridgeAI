export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { fetchMlService } from "@/lib/ml-client";
import { computeSkillMatchBuiltin } from "@/lib/ml-builtin";

const skillMatchSchema = z.object({
  resumeText: z.string().trim().min(20).max(40000),
  jobDescription: z.string().trim().min(20).max(25000),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = skillMatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid skill match payload." },
      { status: 400 }
    );
  }

  const res = await fetchMlService<Record<string, unknown>>("/skills/match", {
    method: "POST",
    body: JSON.stringify({
      resume_text: parsed.data.resumeText,
      job_description: parsed.data.jobDescription,
    }),
  });

  if (!res.ok) {
    if (res.status === 503) {
      const fallbackMatch = computeSkillMatchBuiltin(
        parsed.data.resumeText,
        parsed.data.jobDescription
      );
      return NextResponse.json({ match: fallbackMatch });
    }
    return NextResponse.json({ error: res.error, offline: true }, { status: res.status });
  }

  return NextResponse.json({ match: { ...res.data, engine: "fastapi-sklearn" } });
}
