export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { evaluateInterviewAnswerAI } from "@/lib/ai";
import { handleAiRouteError } from "@/lib/ai-route-error";

const feedbackSchema = z.object({
  sessionId: z.string().trim().min(1),
  questionIndex: z.number().int().min(0).max(50),
  questionText: z.string().trim().min(5).max(2000),
  userAnswer: z.string().trim().min(10, "Please enter at least 10 characters for feedback.").max(10000),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = feedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid answer submission." },
        { status: 400 }
      );
    }

    const session = await prisma.interviewQuestion.findFirst({
      where: { id: parsed.data.sessionId, userId: user.id },
    });

    if (!session) {
      return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    }

    const evaluation = await evaluateInterviewAnswerAI({
      question: parsed.data.questionText,
      userAnswer: parsed.data.userAnswer,
      role: session.role || "Software Developer",
      level: session.level || "Intermediate",
    });

    const savedAnswer = await prisma.interviewAnswer.create({
      data: {
        sessionId: session.id,
        userId: user.id,
        questionIndex: parsed.data.questionIndex,
        questionText: parsed.data.questionText,
        userAnswer: parsed.data.userAnswer,
        score: Math.round(evaluation.score),
        feedback: {
          strengths: evaluation.strengths,
          improvements: evaluation.improvements,
        },
        followUpQuestion: evaluation.followUpQuestion,
      },
    });

    await prisma.usageRecord.create({
      data: {
        userId: user.id,
        feature: "INTERVIEW_FEEDBACK",
        provider: evaluation.provider || "gemini",
        model: evaluation.model,
      },
    });

    return NextResponse.json({
      success: true,
      answer: savedAnswer,
      evaluation,
    });
  } catch (error) {
    return handleAiRouteError(
      error,
      "Unable to evaluate interview answer.",
      "Interview feedback error"
    );
  }
}
