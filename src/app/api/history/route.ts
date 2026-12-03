export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 1. Fetch Resume Analyses (both standalone and job-matching ones)
    const analyses = await prisma.resumeAnalysis.findMany({
      where: { userId: user.id },
      include: {
        resume: {
          select: { fileName: true, title: true },
        },
        jobDescription: {
          select: { title: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // 2. Fetch Interview Coaching sessions
    const interviews = await prisma.interviewQuestion.findMany({
      where: { userId: user.id },
      include: {
        resume: {
          select: { fileName: true, title: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // 3. Fetch Cover Letters
    const coverLetters = await prisma.coverLetter.findMany({
      where: { userId: user.id },
      include: {
        resume: {
          select: { fileName: true, title: true },
        },
        jobDescription: {
          select: { title: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // 4. Fetch Activity Logs
    const activityLogs = await prisma.activityLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100, // Keep to recent logs for dashboard display
    });

    const parsedAnalyses = analyses.map((a) => ({
      id: a.id,
      score: a.score,
      summary: a.summary,
      resumeFilename: a.resume?.fileName || a.resume?.title || "Unnamed Resume",
      jobTitle: a.jobDescription?.title || null,
      isJobMatch: !!a.jobDescriptionId,
      strengths: (a.strengths as string[] | null) || [],
      weaknesses: (a.weaknesses as string[] | null) || [],
      missingKeywords: (a.missingKeywords as string[] | null) || [],
      suggestions: (a.suggestions as string[] | null) || [],
      skillsFound: (a.skillsFound as string[] | null) || [],
      skillsToAdd: (a.skillsToAdd as string[] | null) || [],
      matchPercentage: a.matchPercentage,
      matchingSkills: (a.matchingSkills as string[] | null) || [],
      missingSkills: (a.missingSkills as string[] | null) || [],
      recommendedKeywords: (a.recommendedKeywords as string[] | null) || [],
      experienceGap: a.experienceGap,
      improvementPoints: (a.improvementPoints as string[] | null) || [],
      createdAt: a.createdAt,
    }));

    const parsedInterviews = interviews.map((i) => ({
      id: i.id,
      role: i.role,
      level: i.level,
      resumeFilename: i.resume?.fileName || i.resume?.title || "Unnamed Resume",
      questions:
        (i.questions as Array<{ question: string; type: string; sampleAnswer?: string }> | null) || [],
      createdAt: i.createdAt,
    }));

    const parsedCoverLetters = coverLetters.map((c) => ({
      id: c.id,
      title: c.title,
      content: c.content,
      resumeFilename: c.resume?.fileName || c.resume?.title || "Unnamed Resume",
      jobTitle: c.jobDescription?.title || null,
      createdAt: c.createdAt,
    }));

    return NextResponse.json({
      analyses: parsedAnalyses,
      interviews: parsedInterviews,
      coverLetters: parsedCoverLetters,
      activityLogs,
    });
  } catch (error) {
    console.error("Fetch history error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve history items." },
      { status: 500 }
    );
  }
}

const bulkDeleteHistorySchema = z.object({
  type: z.enum(["analyses", "cover-letters", "interviews", "logs"]),
  ids: z.array(z.string().min(1)).max(200).optional(),
  deleteAll: z.boolean().optional().default(false),
});

export async function DELETE(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = bulkDeleteHistorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bulk delete payload." },
        { status: 400 }
      );
    }

    const { type, ids, deleteAll } = parsed.data;
    if (!deleteAll && (!ids || ids.length === 0)) {
      return NextResponse.json(
        { error: "Select at least one record or pass deleteAll: true." },
        { status: 400 }
      );
    }

    const where = deleteAll
      ? { userId: user.id }
      : { id: { in: ids }, userId: user.id };

    let deletedCount = 0;
    if (type === "analyses") {
      const res = await prisma.resumeAnalysis.deleteMany({ where });
      deletedCount = res.count;
    } else if (type === "cover-letters") {
      const res = await prisma.coverLetter.deleteMany({ where });
      deletedCount = res.count;
    } else if (type === "interviews") {
      const res = await prisma.interviewQuestion.deleteMany({ where });
      deletedCount = res.count;
    } else if (type === "logs") {
      const res = await prisma.activityLog.deleteMany({ where });
      deletedCount = res.count;
    }

    return NextResponse.json({ success: true, deletedCount });
  } catch (error) {
    console.error("Bulk delete history error:", error);
    return NextResponse.json(
      { error: "Failed to delete history items." },
      { status: 500 }
    );
  }
}
