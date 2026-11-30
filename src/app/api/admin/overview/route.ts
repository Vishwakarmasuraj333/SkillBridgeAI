export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: authUser.id },
      select: { id: true, role: true },
    });

    if (!dbUser || dbUser.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Administrator privileges are required." },
        { status: 403 }
      );
    }

    const [
      userCount,
      resumeCount,
      analysisCount,
      applicationCount,
      scanCount,
      interviewCount,
      chatConversationCount,
      mlExperiments,
      recentContactSubmissions,
      recentUsageSummary,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.resume.count(),
      prisma.resumeAnalysis.count(),
      prisma.jobApplication.count(),
      prisma.repositoryScan.count(),
      prisma.interviewQuestion.count(),
      prisma.chatConversation.count(),
      prisma.mLExperiment.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
      prisma.contactSubmission.findMany({
        select: { id: true, subject: true, status: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.usageRecord.groupBy({
        by: ["feature", "provider", "status"],
        _count: { _all: true },
      }),
    ]);

    await prisma.activityLog.create({
      data: {
        userId: authUser.id,
        action: "ADMIN_OVERVIEW_VIEWED",
        message: "Administrator viewed aggregate platform telemetry",
      },
    });

    return NextResponse.json({
      totals: {
        users: userCount,
        resumes: resumeCount,
        analyses: analysisCount,
        jobApplications: applicationCount,
        repositoryScans: scanCount,
        interviews: interviewCount,
        chatConversations: chatConversationCount,
      },
      mlExperiments,
      recentContactSubmissions,
      usageBreakdown: recentUsageSummary.map((row) => ({
        feature: row.feature,
        provider: row.provider,
        status: row.status,
        count: row._count._all,
      })),
    });
  } catch (err) {
    console.error("Admin overview API error:", err);
    return NextResponse.json({ error: "Failed to load administrator overview." }, { status: 500 });
  }
}
