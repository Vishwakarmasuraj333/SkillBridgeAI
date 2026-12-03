export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { matchJob } from "@/lib/ai";
import { handleAiRouteError } from "@/lib/ai-route-error";
import { normalizeSkillName } from "@/lib/career/skill-catalog";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [analyses, evidences] = await Promise.all([
    prisma.resumeAnalysis.findMany({
      where: { userId: user.id, type: "JOB_MATCH" },
      include: {
        resume: { select: { id: true, title: true, fileName: true } },
        jobDescription: { select: { id: true, title: true, company: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.skillEvidence.findMany({
      where: { userId: user.id },
      select: {
        skillSlug: true,
        canonicalName: true,
        evidenceType: true,
        proficiencyLevel: true,
      },
    }),
  ]);

  const evBySlug = new Map<string, { evidenceType: string; proficiencyLevel: number }>();
  for (const e of evidences) {
    const prev = evBySlug.get(e.skillSlug);
    if (!prev || e.proficiencyLevel > prev.proficiencyLevel) {
      evBySlug.set(e.skillSlug, {
        evidenceType: e.evidenceType,
        proficiencyLevel: e.proficiencyLevel,
      });
    }
  }

  const comparisons = analyses.map((a) => {
    const matching = Array.isArray(a.matchingSkills) ? a.matchingSkills.map(String) : [];
    const missing = Array.isArray(a.missingSkills) ? a.missingSkills.map(String) : [];
    const recommended = Array.isArray(a.recommendedKeywords)
      ? a.recommendedKeywords.map(String)
      : [];

    const assessedMatches = matching.filter((s) => {
      const slug = normalizeSkillName(s).slug;
      const ev = evBySlug.get(slug);
      return ev && (ev.evidenceType === "ASSESSED" || ev.evidenceType === "PROJECT_VERIFIED" || ev.evidenceType === "GITHUB_VERIFIED");
    });

    return {
      id: a.id,
      jobTitle: a.jobDescription?.title || "Target Job Description",
      company: a.jobDescription?.company || null,
      resumeTitle: a.resume?.fileName || a.resume?.title || "Uploaded Resume",
      heuristicMatchPercentage: a.matchPercentage ?? a.score ?? 0,
      matchingSkills: matching,
      missingSkills: missing,
      preferredOrRecommendedKeywords: recommended,
      evidenceBackedMatchedCount: assessedMatches.length,
      disclaimer:
        "Heuristic keyword/skill overlap indicator only — NOT a probability of being hired or receiving recruiter responses.",
      createdAt: a.createdAt,
    };
  });

  return NextResponse.json({ comparisons });
}

const matchSchema = z.object({
  resumeId: z.string().trim().min(1, "Resume ID is required."),
  jobTitle: z.string().trim().max(160).optional(),
  jobDescriptionText: z
    .string()
    .trim()
    .min(30, "Job description must be at least 30 characters.")
    .max(25000),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = matchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid job match payload." },
        { status: 400 }
      );
    }

    const resume = await prisma.resume.findFirst({
      where: { id: parsed.data.resumeId, userId: user.id },
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    }

    const title = parsed.data.jobTitle || "Target Job Description";
    const jobDescription = await prisma.jobDescription.create({
      data: {
        userId: user.id,
        title,
        text: parsed.data.jobDescriptionText,
      },
    });

    const match = await matchJob(resume.text, parsed.data.jobDescriptionText);

    const savedAnalysis = await prisma.resumeAnalysis.create({
      data: {
        userId: user.id,
        resumeId: resume.id,
        jobDescriptionId: jobDescription.id,
        type: "JOB_MATCH",
        score: Number(match.matchPercentage || 0),
        summary: match.experienceGap || "",
        strengths: match.matchingSkills || [],
        weaknesses: match.missingSkills || [],
        missingKeywords: match.recommendedKeywords || [],
        suggestions: match.improvementPoints || [],
        skillsFound: match.matchingSkills || [],
        skillsToAdd: match.missingSkills || [],
        matchPercentage: Number(match.matchPercentage || 0),
        matchingSkills: match.matchingSkills || [],
        missingSkills: match.missingSkills || [],
        recommendedKeywords: match.recommendedKeywords || [],
        experienceGap: match.experienceGap || "",
        improvementPoints: match.improvementPoints || [],
        fullResult: {
          resumeEvidence: match.resumeEvidence || [],
          jdRequirements: match.jdRequirements || [],
          aiModel: match.model,
        },
      },
    });

    await Promise.all([
      prisma.usageRecord.create({
        data: {
          userId: user.id,
          feature: "JOB_MATCH",
          provider: match.provider || "gemini",
          model: match.model,
        },
      }),
      prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "JOB_MATCH",
          message: `Ran Job Matcher for resume: ${resume.fileName || resume.title} with job ${title}`,
          details: `Matched resume "${resume.fileName || resume.title}" with job "${title}". Match rate: ${match.matchPercentage}%`,
        },
      }),
    ]);

    return NextResponse.json({
      message: "Job match analysis complete",
      analysis: {
        id: savedAnalysis.id,
        matchPercentage: match.matchPercentage,
        matchingSkills: match.matchingSkills,
        missingSkills: match.missingSkills,
        recommendedKeywords: match.recommendedKeywords,
        experienceGap: match.experienceGap,
        improvementPoints: match.improvementPoints,
        resumeEvidence: match.resumeEvidence || [],
        jdRequirements: match.jdRequirements || [],
        model: match.model,
        createdAt: savedAnalysis.createdAt,
        isMock: !!match.isMock,
      },
    });
  } catch (error) {
    return handleAiRouteError(
      error,
      "An unexpected error occurred during job matching.",
      "Job match API route error"
    );
  }
}
