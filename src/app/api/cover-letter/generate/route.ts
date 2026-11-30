export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AIConfigurationError, generateCoverLetterAI } from "@/lib/ai";

const coverLetterSchema = z.object({
  resumeId: z.string().trim().min(1, "Resume ID is required."),
  jobTitle: z.string().trim().max(160).optional(),
  company: z.string().trim().max(160).optional(),
  tone: z.string().trim().max(60).optional(),
  length: z.string().trim().max(60).optional(),
  jobDescriptionText: z
    .string()
    .trim()
    .min(20, "Job description text must be at least 20 characters.")
    .max(25000),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = coverLetterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid cover letter payload." },
        { status: 400 }
      );
    }

    const resume = await prisma.resume.findFirst({
      where: { id: parsed.data.resumeId, userId: user.id },
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    }

    const title = parsed.data.jobTitle || "Target Role";
    const jobDescription = await prisma.jobDescription.create({
      data: {
        userId: user.id,
        title,
        company: parsed.data.company || null,
        text: parsed.data.jobDescriptionText,
      },
    });

    const coverLetterData = await generateCoverLetterAI(resume.text, {
      jobTitle: title,
      company: parsed.data.company || "",
      jobDescriptionText: parsed.data.jobDescriptionText,
      tone: parsed.data.tone,
      length: parsed.data.length,
    });

    const coverLetter = await prisma.coverLetter.create({
      data: {
        userId: user.id,
        resumeId: resume.id,
        jobDescriptionId: jobDescription.id,
        jobTitle: title,
        company: parsed.data.company || null,
        title: coverLetterData.title || `Cover Letter for ${title}`,
        content: coverLetterData.content || "",
      },
    });

    await Promise.all([
      prisma.usageRecord.create({
        data: {
          userId: user.id,
          feature: "COVER_LETTER",
          provider: coverLetterData.provider || "gemini",
          model: coverLetterData.model,
        },
      }),
      prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "GENERATE_COVER_LETTER",
          message: `Generated cover letter for job: ${title}`,
          details: `Generated cover letter titled "${coverLetter.title}".`,
        },
      }),
    ]);

    return NextResponse.json({
      message: "Cover letter generated successfully.",
      coverLetter: {
        id: coverLetter.id,
        title: coverLetter.title,
        content: coverLetter.content,
        createdAt: coverLetter.createdAt,
        isMock: !!coverLetterData.isMock,
      },
    });
  } catch (error) {
    if (error instanceof AIConfigurationError) {
      return NextResponse.json(
        { error: error.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    console.error("Cover letter generate API error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during cover letter generation." },
      { status: 500 }
    );
  }
}
