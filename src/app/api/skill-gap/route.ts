export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureCareerCatalogSeeded } from "@/lib/career/catalog-sync";
import { runFullSkillGapAnalysisForUser } from "@/lib/career/evidence-aggregator";
import { PROFICIENCY_SCALE } from "@/lib/career/scoring-engine";
import { SYSTEM_ROLE_TEMPLATES } from "@/lib/career/skill-catalog";

const analyzeGapSchema = z.object({
  targetRole: z.string().trim().min(2).max(140).optional(),
  jobDescriptionText: z.string().trim().max(25000).optional(),
  jobDescriptionId: z.string().min(1).optional(),
  customSkillNames: z.array(z.string().trim().min(1).max(60)).max(25).optional(),
  explicitResumeIds: z.array(z.string().min(1)).max(10).optional(),
  explicitDocumentIds: z.array(z.string().min(1)).max(15).optional(),
});

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureCareerCatalogSeeded();
    const { searchParams } = new URL(req.url);
    const targetRoleOverride = searchParams.get("role");
    const jobDescriptionId = searchParams.get("jdId");

    const result = await runFullSkillGapAnalysisForUser({
      userId: user.id,
      targetRoleOverride,
      jobDescriptionId,
    });

    return NextResponse.json({
      ...result,
      proficiencyScale: PROFICIENCY_SCALE,
      availableRoles: SYSTEM_ROLE_TEMPLATES.map((t) => ({
        slug: t.slug,
        title: t.title,
        domain: t.domain,
        version: t.version,
      })),
    });
  } catch (err) {
    console.error("Skill gap GET error:", err);
    return NextResponse.json({ error: "Failed to run skill gap analysis." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureCareerCatalogSeeded();
    const body = await req.json().catch(() => null);
    const parsed = analyzeGapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid skill gap analysis payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await runFullSkillGapAnalysisForUser({
      userId: user.id,
      targetRoleOverride: parsed.data.targetRole,
      jobDescriptionText: parsed.data.jobDescriptionText,
      jobDescriptionId: parsed.data.jobDescriptionId,
      customSkillNames: parsed.data.customSkillNames,
      explicitResumeIds: parsed.data.explicitResumeIds,
      explicitDocumentIds: parsed.data.explicitDocumentIds,
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "SKILL_GAP_ANALYZED",
        message: `Analyzed skill gaps for ${result.report.targetRole}`,
        details: `${result.report.matchedRequiredCount}/${result.report.totalRequiredCount} required skills evidenced.`,
      },
    });

    return NextResponse.json({
      ...result,
      proficiencyScale: PROFICIENCY_SCALE,
      availableRoles: SYSTEM_ROLE_TEMPLATES.map((t) => ({
        slug: t.slug,
        title: t.title,
        domain: t.domain,
        version: t.version,
      })),
    });
  } catch (err) {
    console.error("Skill gap POST error:", err);
    return NextResponse.json({ error: "Failed to evaluate skill gaps." }, { status: 500 });
  }
}
