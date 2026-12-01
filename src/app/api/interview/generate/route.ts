export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  AIConfigurationError,
  AIProviderOutputError,
  generateInterviewQuestionsAI,
} from "@/lib/ai";

const interviewSchema = z.object({
  resumeId: z.string().trim().min(1, "Resume ID is required."),
  role: z.string().trim().min(2, "Target role is required.").max(140),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]).default("Intermediate"),
  type: z.enum(["Mixed", "HR", "Technical", "Project Based", "Behavioral"]).default("Mixed"),
  questionCount: z.number().int().min(3).max(10).default(5),
  timeLimitMinutes: z.number().int().min(5).max(60).default(15),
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
      parsed.data.type,
      parsed.data.questionCount
    );

    const savedInterview = await prisma.interviewQuestion.create({
      data: {
        userId: user.id,
        resumeId: resume.id,
        role: interviewData.role || parsed.data.role,
        level: interviewData.level || parsed.data.level,
        focusType: parsed.data.type,
        questionCount: parsed.data.questionCount,
        timeLimitMinutes: parsed.data.timeLimitMinutes,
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
          message: `Generated ${parsed.data.questionCount} ${parsed.data.level} interview questions for ${parsed.data.role}`,
          details: `Focus: ${parsed.data.type}. Time limit: ${parsed.data.timeLimitMinutes} mins.`,
        },
      }),
    ]);

    return NextResponse.json({
      message: "Interview questions generated successfully.",
      interview: {
        id: savedInterview.id,
        role: savedInterview.role,
        level: savedInterview.level,
        focusType: savedInterview.focusType,
        questionCount: savedInterview.questionCount,
        timeLimitMinutes: savedInterview.timeLimitMinutes,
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
    if (error instanceof AIProviderOutputError) {
      return NextResponse.json(
        {
          error: "The AI provider returned an unreadable response while building questions. Please retry.",
          code: "AI_OUTPUT_INVALID",
        },
        { status: 502 }
      );
    }
    const errMsg = error instanceof Error ? error.message : "";
    const lowerErr = errMsg.toLowerCase();
    if (
      lowerErr.includes("resource_exhausted") ||
      lowerErr.includes("quota") ||
      lowerErr.includes("429") ||
      lowerErr.includes("rate limit")
    ) {
      return NextResponse.json(
        {
          error: "Gemini API quota or rate limit exceeded. Wait for quota reset, upgrade billing, or configure OPENAI_API_KEY in .env.",
          code: "AI_QUOTA_EXCEEDED",
        },
        { status: 429 }
      );
    }
    if (errMsg.includes("Gemini connection error") || errMsg.includes("timed out")) {
      return NextResponse.json(
        {
          error: "Gemini API is temporarily busy or timed out. Please try again in a few seconds.",
          code: "AI_PROVIDER_UNAVAILABLE",
        },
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
