export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { fetchMlService } from "@/lib/ml-client";
import { predictJobRiskBuiltin } from "@/lib/ml-builtin";
import { prisma } from "@/lib/db";

const riskSchema = z.object({
  title: z.string().trim().min(2).max(250),
  description: z.string().trim().min(15).max(20000),
  requirements: z.string().trim().max(10000).optional().default(""),
  companyProfile: z.string().trim().max(10000).optional().default(""),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = riskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid job posting input." },
      { status: 400 }
    );
  }

  const res = await fetchMlService<Record<string, unknown>>("/predict/job-risk", {
    method: "POST",
    body: JSON.stringify({
      title: parsed.data.title,
      description: parsed.data.description,
      requirements: parsed.data.requirements,
      company_profile: parsed.data.companyProfile,
    }),
  });

  const prediction: Record<string, unknown> | null = res.ok
    ? { ...res.data, engine: "fastapi-sklearn" }
    : res.status === 503
    ? predictJobRiskBuiltin({
        title: parsed.data.title,
        description: parsed.data.description,
        requirements: parsed.data.requirements,
        companyProfile: parsed.data.companyProfile,
      })
    : null;

  if (!prediction) {
    return NextResponse.json({ error: res.ok ? "Prediction failed." : res.error, offline: true }, { status: res.ok ? 500 : res.status });
  }

  await prisma.activityLog
    .create({
      data: {
        userId: user.id,
        action: "ML_JOB_RISK_PREDICT",
        message: `Ran ML job posting risk check for "${parsed.data.title}"`,
        details: `Risk level: ${String(prediction.riskLevel || "UNKNOWN")} (${String(prediction.engine || "ml")})`,
      },
    })
    .catch(() => null);

  return NextResponse.json({ prediction });
}
