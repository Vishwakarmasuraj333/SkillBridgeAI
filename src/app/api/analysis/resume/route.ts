export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AIConfigurationError, analyzeResume } from "@/lib/ai";
import { evaluateDeterministicAtsRubric } from "@/lib/ats/rubric";

const requestSchema = z.object({
  resumeId: z.string().trim().min(1, "Resume ID is required."),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Resume ID is required." },
        { status: 400 }
      );
    }

    const resume = await prisma.resume.findFirst({
      where: { id: parsed.data.resumeId, userId: user.id },
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    }

    const deterministicRubric = evaluateDeterministicAtsRubric(resume.text);
    const analysis = await analyzeResume(resume.text);

    // Weighted blend: 40% deterministic ATS structure + 60% semantic AI evaluation
    const blendedScore = Math.round(
      deterministicRubric.totalScore * 0.4 + Number(analysis.score || 0) * 0.6
    );

    const savedAnalysis = await prisma.resumeAnalysis.create({
      data: {
        userId: user.id,
        resumeId: resume.id,
        type: "RESUME_ANALYSIS",
        score: blendedScore,
        summary: analysis.summary || "",
        strengths: analysis.strengths || [],
        weaknesses: analysis.weaknesses || [],
        missingKeywords: analysis.missingKeywords || [],
        suggestions: analysis.suggestions || [],
        skillsFound: analysis.skillsFound || [],
        skillsToAdd: analysis.skillsToAdd || [],
        fullResult: {
          checklist: analysis.checklist || [],
          deterministicRubric,
          semanticScore: Number(analysis.score || 0),
          aiModel: analysis.model,
        } as unknown as object,
      },
    });

    await Promise.all([
      prisma.usageRecord.create({
        data: {
          userId: user.id,
          feature: "RESUME_ANALYSIS",
          provider: analysis.provider || "gemini",
          model: analysis.model,
        },
      }),
      prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "ANALYZE_RESUME",
          message: `Ran ATS scan for resume: ${resume.fileName || resume.title}`,
          details: `Analyzed resume "${resume.fileName || resume.title}". Estimated Score: ${blendedScore}/100`,
        },
      }),
    ]);

    return NextResponse.json({
      message: "Resume analysis complete",
      analysis: {
        id: savedAnalysis.id,
        score: savedAnalysis.score,
        semanticScore: Number(analysis.score || 0),
        deterministicRubric,
        summary: savedAnalysis.summary,
        strengths: analysis.strengths || [],
        weaknesses: analysis.weaknesses || [],
        missingKeywords: analysis.missingKeywords || [],
        suggestions: analysis.suggestions || [],
        skillsFound: analysis.skillsFound || [],
        skillsToAdd: analysis.skillsToAdd || [],
        checklist: analysis.checklist || [],
        model: analysis.model,
        isMock: !!analysis.isMock,
      },
    });
  } catch (error) {
    if (error instanceof AIConfigurationError) {
      return NextResponse.json(
        { error: error.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    console.error("Resume analysis handler error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during resume analysis." },
      { status: 500 }
    );
  }
}
