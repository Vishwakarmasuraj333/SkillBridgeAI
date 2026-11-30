export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AIConfigurationError, generateInterviewQuestionsAI } from "@/lib/ai";

const interviewSchema = z.object({
  resumeId: z.string().trim().min(1, "Resume ID is required."),
  role: z.string().trim().min(2, "Target role is required.").max(140),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]).default("Intermediate"),
  type: z.enum(["Mixed", "HR", "Technical", "Project Based", "Behavioral"]).default("Mixed"),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = interviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid interview request." },
        { status: 400 }
      );
    }

    const resume = await prisma.resume.findFirst({
      where: { id: parsed.data.resumeId, userId: user.id },
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    }

    const interviewData = await generateInterviewQuestionsAI(
      resume.text,
      parsed.data.role,
      parsed.data.level,
      parsed.data.type
    );

    const savedInterview = await prisma.interviewQuestion.create({
      data: {
        userId: user.id,
        resumeId: resume.id,
        role: interviewData.role || parsed.data.role,
        level: interviewData.level || parsed.data.level,
        questions: interviewData.questions || [],
      },
    });

    await Promise.all([
      prisma.usageRecord.create({
        data: {
          userId: user.id,
          feature: "INTERVIEW_COACH",
          provider: interviewData.provider || "gemini",
          model: interviewData.model,
        },
      }),
      prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "GENERATE_INTERVIEW",
          message: `Generated ${parsed.data.level} interview questions for ${parsed.data.role}`,
          details: `Generated ${interviewData.questions?.length || 0} questions (${parsed.data.type} focus).`,
        },
      }),
    ]);

    return NextResponse.json({
      message: "Interview questions generated successfully.",
      interview: {
        id: savedInterview.id,
        role: savedInterview.role,
        level: savedInterview.level,
        questions: interviewData.questions || [],
        isMock: !!interviewData.isMock,
        createdAt: savedInterview.createdAt,
      },
    });
  } catch (error) {
    if (error instanceof AIConfigurationError) {
      return NextResponse.json(
        { error: error.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    console.error("Interview generate API error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during interview question generation." },
      { status: 500 }
    );
  }
}
