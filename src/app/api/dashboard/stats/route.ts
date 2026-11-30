export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  buildAnalysisScoreSeries,
  buildApplicationStatusSeries,
  buildApplicationsOverTimeSeries,
  calculateRoadmapCompletion,
  formatUtcDayKey,
  getWindowStartUtc,
  parseDateRangeDays,
} from "@/lib/analytics/summary";

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const rangeDays = parseDateRangeDays(searchParams.get("days"));
    const windowStart = getWindowStartUtc(rangeDays);

    const [
      totalResumes,
      avgScoreResult,
      totalInterviews,
      totalCoverLetters,
      totalJobMatches,
      totalApplications,
      totalGitHubScans,
      totalChatConversations,
      applicationGroups,
      recentApplications,
      recentAnalyses,
      recentInterviewAnswers,
      roadmapMilestones,
    ] = await Promise.all([
      prisma.resume.count({ where: { userId: user.id } }),
      prisma.resumeAnalysis.aggregate({
        where: {
          userId: user.id,
          type: "RESUME_ANALYSIS",
          score: { not: null },
        },
        _avg: { score: true },
      }),
      prisma.interviewQuestion.count({ where: { userId: user.id } }),
      prisma.coverLetter.count({ where: { userId: user.id } }),
      prisma.resumeAnalysis.count({
        where: { userId: user.id, type: "JOB_MATCH" },
      }),
      prisma.jobApplication.count({ where: { userId: user.id } }),
      prisma.repositoryScan.count({ where: { userId: user.id } }),
      prisma.chatConversation.count({ where: { userId: user.id } }),
      prisma.jobApplication.groupBy({
        by: ["status"],
        where: { userId: user.id },
        _count: { _all: true },
      }),
      prisma.jobApplication.findMany({
        where: {
          userId: user.id,
          createdAt: { gte: windowStart },
        },
        select: { createdAt: true },
        orderBy: { createdAt: "asc" },
        take: 150,
      }),
      prisma.resumeAnalysis.findMany({
        where: {
          userId: user.id,
          createdAt: { gte: windowStart },
        },
        select: {
          createdAt: true,
          type: true,
          score: true,
          matchPercentage: true,
        },
        orderBy: { createdAt: "asc" },
        take: 60,
      }),
      prisma.interviewAnswer.findMany({
        where: {
          userId: user.id,
          score: { not: null },
          createdAt: { gte: windowStart },
        },
        select: {
          createdAt: true,
          score: true,
        },
        orderBy: { createdAt: "asc" },
        take: 40,
      }),
      prisma.careerMilestone.findMany({
        where: {
          roadmap: { userId: user.id },
        },
        select: { isCompleted: true },
        take: 200,
      }),
    ]);

    const averageScore = Math.round(avgScoreResult._avg.score || 0);
    const applicationStatusSeries = buildApplicationStatusSeries(
      applicationGroups.map((row) => ({
        status: row.status,
        count: row._count._all,
      }))
    );
    const applicationsOverTime = buildApplicationsOverTimeSeries(recentApplications, windowStart);
    const analysisScoreTrend = buildAnalysisScoreSeries(recentAnalyses, windowStart);
    const interviewScoreTrend = recentInterviewAnswers
      .map((row, idx) => ({
        label: `#${idx + 1} (${formatUtcDayKey(row.createdAt) ?? ""})`,
        date: formatUtcDayKey(row.createdAt) ?? "",
        score: Math.min(100, Math.max(0, Math.round(row.score ?? 0))),
      }))
      .filter((item) => item.date.length === 10);

    const roadmapCompletion = calculateRoadmapCompletion(roadmapMilestones);

    return NextResponse.json({
      rangeDays,
      windowStartUtc: windowStart.toISOString(),
      timezone: "UTC",
      stats: {
        totalResumes,
        averageScore,
        totalInterviews,
        totalCoverLetters,
        totalJobMatches,
        totalApplications,
        totalGitHubScans,
        totalChatConversations,
        roadmapCompletion,
      },
      charts: {
        applicationStatusSeries,
        applicationsOverTime,
        analysisScoreTrend,
        interviewScoreTrend,
      },
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while fetching dashboard stats." },
      { status: 500 }
    );
  }
}
