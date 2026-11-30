export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AIConfigurationError, matchJob } from "@/lib/ai";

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
    if (error instanceof AIConfigurationError) {
      return NextResponse.json(
        { error: error.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    console.error("Job match API route error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during job matching." },
      { status: 500 }
    );
  }
}
