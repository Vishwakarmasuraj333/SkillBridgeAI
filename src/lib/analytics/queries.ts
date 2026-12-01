import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AVAILABLE_BENCHMARK_ROLES, getBenchmarkSkillsForRole } from "./benchmarks";
import {
  APPLICATION_STATUS_ORDER,
  buildAnalysisScoreSeries,
  buildApplicationsOverTimeSeries,
  buildApplicationStatusSeries,
  calculateCareerReadinessIndex,
  calculatePipelineConversions,
  calculateRoadmapCompletion,
  formatUtcDayKey,
  PIPELINE_STAGE_META,
  type ParsedAnalyticsQuery,
} from "./summary";

function buildDateWhere(
  windowStart: Date | null,
  windowEnd: Date | null
): Prisma.DateTimeFilter | undefined {
  if (!windowStart && !windowEnd) return undefined;
  return {
    ...(windowStart ? { gte: windowStart } : {}),
    ...(windowEnd ? { lte: windowEnd } : {}),
  };
}

export async function getCareerAnalyticsForUser(params: {
  userId: string;
  targetRole?: string | null;
  roleOverride?: string | null;
  query: ParsedAnalyticsQuery;
}) {
  const role =
    params.roleOverride?.trim() ||
    params.targetRole?.trim() ||
    "Full Stack Software Developer";
  const createdAtFilter = buildDateWhere(params.query.windowStart, params.query.windowEnd);

  const [
    totalAnalysesAllTime,
    totalInterviewsAllTime,
    totalResumes,
    avgResumeScoreAgg,
    avgInterviewScoreAgg,
    resumes,
    windowAnalyses,
    latestJobMatches,
    windowInterviewAnswers,
    latestInterviewSessions,
    scans,
    roadmaps,
    recentActivities,
    skillEvidences,
    skillAssessmentSessions,
    roadmapTasks,
    roadmapProgressEvents,
  ] = await Promise.all([
    prisma.resumeAnalysis.count({ where: { userId: params.userId } }),
    prisma.interviewQuestion.count({ where: { userId: params.userId } }),
    prisma.resume.count({ where: { userId: params.userId } }),
    prisma.resumeAnalysis.aggregate({
      where: { userId: params.userId, type: "RESUME_ANALYSIS", score: { not: null } },
      _avg: { score: true },
    }),
    prisma.interviewAnswer.aggregate({
      where: { userId: params.userId, score: { not: null } },
      _avg: { score: true },
    }),
    prisma.resume.findMany({
      where: { userId: params.userId },
      select: { id: true, title: true, text: true },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.resumeAnalysis.findMany({
      where: {
        userId: params.userId,
        ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
      },
      select: {
        id: true,
        type: true,
        score: true,
        matchPercentage: true,
        skillsFound: true,
        missingSkills: true,
        recommendedKeywords: true,
        createdAt: true,
        resume: { select: { id: true, title: true, fileName: true } },
        jobDescription: { select: { id: true, title: true, company: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
    prisma.resumeAnalysis.findMany({
      where: { userId: params.userId, type: "JOB_MATCH" },
      select: {
        id: true,
        matchPercentage: true,
        matchingSkills: true,
        missingSkills: true,
        recommendedKeywords: true,
        createdAt: true,
        jobDescription: { select: { id: true, title: true, company: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.interviewAnswer.findMany({
      where: {
        userId: params.userId,
        score: { not: null },
        ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
      },
      select: { id: true, score: true, createdAt: true, questionText: true },
      orderBy: { createdAt: "asc" },
      take: 80,
    }),
    prisma.interviewQuestion.findMany({
      where: { userId: params.userId },
      select: { id: true, role: true, level: true, focusType: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.repositoryScan.findMany({
      where: { userId: params.userId },
      select: {
        id: true,
        owner: true,
        repo: true,
        overallScore: true,
        primaryLanguage: true,
        skillEvidence: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.careerRoadmap.findMany({
      where: { userId: params.userId },
      select: {
        id: true,
        targetRole: true,
        status: true,
        milestones: { select: { id: true, isCompleted: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.activityLog.findMany({
      where: {
        userId: params.userId,
        ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
      },
      select: { id: true, action: true, message: true, details: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.skillEvidence.findMany({
      where: { userId: params.userId },
      select: {
        skillSlug: true,
        canonicalName: true,
        evidenceType: true,
        proficiencyLevel: true,
        verifiedAt: true,
      },
      orderBy: { verifiedAt: "asc" },
    }),
    prisma.skillAssessmentSession.findMany({
      where: {
        userId: params.userId,
        status: "COMPLETED",
        ...(createdAtFilter ? { completedAt: createdAtFilter } : {}),
      },
      select: {
        id: true,
        skillSlug: true,
        assessmentMode: true,
        scorePct: true,
        derivedProficiency: true,
        completedAt: true,
      },
      orderBy: { completedAt: "asc" },
      take: 80,
    }),
    prisma.roadmapTask.findMany({
      where: { userId: params.userId },
      select: {
        id: true,
        status: true,
        estimatedHours: true,
        actualHoursSpent: true,
      },
    }),
    prisma.roadmapProgressEvent.findMany({
      where: {
        userId: params.userId,
        hoursLogged: { not: null },
        ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
      },
      select: {
        hoursLogged: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const benchmarkSkills = getBenchmarkSkillsForRole(role);
  const combinedResumeText = resumes.map((r) => r.text.toLowerCase()).join("\n");

  const skillProficiency = benchmarkSkills.map((skill) => {
    const lowerSkill = skill.toLowerCase();
    const sources: string[] = [];

    if (combinedResumeText.includes(lowerSkill)) {
      sources.push("Resume Text");
    }

    const analysisHits = windowAnalyses.filter((a) => {
      const found = Array.isArray(a.skillsFound) ? (a.skillsFound as unknown[]) : [];
      return found.some((item) => String(item).toLowerCase().includes(lowerSkill));
    }).length;
    if (analysisHits > 0) {
      sources.push(`AI Analysis (${analysisHits})`);
    }

    const matchingRepos = scans.filter((s) => {
      const evidenceArr = Array.isArray(s.skillEvidence)
        ? (s.skillEvidence as Array<{ skill?: string }>)
        : [];
      return (
        s.primaryLanguage?.toLowerCase() === lowerSkill ||
        evidenceArr.some((e) => String(e?.skill || "").toLowerCase().includes(lowerSkill))
      );
    });
    for (const repo of matchingRepos.slice(0, 3)) {
      sources.push(`GitHub: ${repo.owner}/${repo.repo}`);
    }

    const evidenceCount = sources.length;
    return {
      skill,
      evidenceCount,
      verified: evidenceCount > 0,
      measurementType: evidenceCount > 0 ? "artifact-verified" : "unverified",
      sources,
    };
  });

  const verifiedSkillCount = skillProficiency.filter((s) => s.verified).length;
  const hasAnySkillEvidenceSource =
    resumes.length > 0 || windowAnalyses.length > 0 || scans.length > 0;
  const skillCoveragePct = hasAnySkillEvidenceSource
    ? Math.round((verifiedSkillCount / benchmarkSkills.length) * 100)
    : null;

  const allMilestones = roadmaps.flatMap((rm) => rm.milestones);
  const roadmapCompletion = calculateRoadmapCompletion(allMilestones);

  const resumeAtsAvg =
    avgResumeScoreAgg._avg.score !== null && avgResumeScoreAgg._avg.score !== undefined
      ? Math.round(avgResumeScoreAgg._avg.score)
      : null;
  const interviewRubricAvg =
    avgInterviewScoreAgg._avg.score !== null && avgInterviewScoreAgg._avg.score !== undefined
      ? Math.round(avgInterviewScoreAgg._avg.score)
      : null;

  const readiness = calculateCareerReadinessIndex({
    resumeAtsAvg,
    interviewRubricAvg,
    skillCoveragePct,
    roadmapCompletionPct: roadmapCompletion.total > 0 ? roadmapCompletion.percentage : null,
  });

  const analysisScoreTrend = buildAnalysisScoreSeries(
    windowAnalyses,
    params.query.windowStart,
    params.query.windowEnd
  );

  const interviewScoreTrend = windowInterviewAnswers
    .map((ans, idx) => ({
      id: ans.id,
      label: `#${idx + 1}`,
      date: formatUtcDayKey(ans.createdAt) ?? "",
      score: Math.min(100, Math.max(0, Math.round(ans.score ?? 0))),
      questionPreview: ans.questionText.slice(0, 80),
    }))
    .filter((item) => item.date.length === 10);

  const skillsGapComparisons = latestJobMatches.map((jm) => {
    const matched = Array.isArray(jm.matchingSkills) ? jm.matchingSkills.map(String) : [];
    const partial = Array.isArray(jm.recommendedKeywords) ? jm.recommendedKeywords.map(String) : [];
    const missing = Array.isArray(jm.missingSkills) ? jm.missingSkills.map(String) : [];
    return {
      analysisId: jm.id,
      jobTitle: jm.jobDescription?.title || "Target Job Description",
      company: jm.jobDescription?.company || null,
      matchPercentage: jm.matchPercentage ?? null,
      matchedCount: matched.length,
      partialCount: partial.length,
      missingCount: missing.length,
      matchedSkills: matched.slice(0, 12),
      partialSkills: partial.slice(0, 12),
      missingSkills: missing.slice(0, 12),
      createdAt: jm.createdAt.toISOString(),
    };
  });

  return {
    rangeDays: params.query.rangeDays,
    windowStartUtc: params.query.windowStart ? params.query.windowStart.toISOString() : null,
    timezone: "UTC",
    role,
    availableRoles: AVAILABLE_BENCHMARK_ROLES,
    overview: {
      totalResumes,
      totalCompletedAnalyses: totalAnalysesAllTime,
      totalInterviewSessions: totalInterviewsAllTime,
      totalEvaluatedAnswers: windowInterviewAnswers.length,
      totalGitHubScans: scans.length,
      resumeAtsAvg,
      interviewRubricAvg,
      skillCoveragePct,
      verifiedSkillCount,
      totalBenchmarkSkills: benchmarkSkills.length,
      readiness,
      roadmapCompletion,
      latestInterview: latestInterviewSessions[0] || null,
      latestAnalysis: analysisScoreTrend.length > 0 ? analysisScoreTrend[analysisScoreTrend.length - 1] : null,
    },
    charts: {
      skillProficiency,
      assessmentTrends: analysisScoreTrend,
      interviewScoreTrend,
      skillsGapComparisons,
    },
    careerIntelligence: {
      assessedSkills: skillEvidences
        .filter((e) => e.evidenceType === "ASSESSED" || e.evidenceType === "PROJECT_VERIFIED")
        .map((e) => ({
          skillSlug: e.skillSlug,
          canonicalName: e.canonicalName,
          evidenceType: e.evidenceType,
          proficiencyLevel: e.proficiencyLevel,
          verifiedAt: e.verifiedAt.toISOString(),
        })),
      skillAssessmentTrend: skillAssessmentSessions
        .filter((s) => s.completedAt !== null)
        .map((s) => ({
          id: s.id,
          skillSlug: s.skillSlug,
          mode: s.assessmentMode,
          scorePct: s.scorePct ?? 0,
          derivedProficiency: s.derivedProficiency ?? 1,
          date: formatUtcDayKey(s.completedAt!) ?? "",
        }))
        .filter((x) => x.date.length === 10),
      taskStatusDistribution: ["NOT_STARTED", "IN_PROGRESS", "BLOCKED", "COMPLETED"].map(
        (status) => ({
          status,
          count: roadmapTasks.filter((t) => t.status === status).length,
        })
      ),
      weeklyLearningActivity: (() => {
        const weekBuckets = new Map<string, number>();
        for (const ev of roadmapProgressEvents) {
          const hrs = Number(ev.hoursLogged || 0);
          if (hrs <= 0) continue;
          const d = new Date(ev.createdAt);
          const day = d.getUTCDay();
          const monday = new Date(
            Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((day + 6) % 7))
          );
          const key = formatUtcDayKey(monday);
          if (key) weekBuckets.set(key, Number(((weekBuckets.get(key) ?? 0) + hrs).toFixed(2)));
        }
        return Array.from(weekBuckets.entries()).map(([weekStart, hours]) => ({
          weekStart,
          hours,
        }));
      })(),
      beforeAfterSkills: (() => {
        const bySkill = new Map<string, number[]>();
        for (const sess of skillAssessmentSessions) {
          if (sess.scorePct === null) continue;
          const arr = bySkill.get(sess.skillSlug) ?? [];
          arr.push(sess.scorePct);
          bySkill.set(sess.skillSlug, arr);
        }
        const pairs: Array<{
          skillSlug: string;
          initialScore: number;
          latestScore: number;
          delta: number;
          attempts: number;
        }> = [];
        for (const [slug, scores] of bySkill.entries()) {
          if (scores.length >= 2) {
            pairs.push({
              skillSlug: slug,
              initialScore: scores[0],
              latestScore: scores[scores.length - 1],
              delta: scores[scores.length - 1] - scores[0],
              attempts: scores.length,
            });
          }
        }
        return pairs;
      })(),
      evidenceStateBreakdown: (() => {
        const counts = new Map<string, number>();
        for (const ev of skillEvidences) {
          counts.set(ev.evidenceType, (counts.get(ev.evidenceType) ?? 0) + 1);
        }
        return Array.from(counts.entries()).map(([evidenceType, count]) => ({
          evidenceType,
          count,
        }));
      })(),
    },
    recentActivity: recentActivities.map((act) => ({
      id: act.id,
      action: act.action,
      message: act.message || act.details || act.action,
      createdAt: act.createdAt.toISOString(),
    })),
  };
}

export async function getPipelineAnalyticsForUser(params: {
  userId: string;
  query: ParsedAnalyticsQuery;
}) {
  const createdAtFilter = buildDateWhere(params.query.windowStart, params.query.windowEnd);
  const now = new Date();

  const filteredWhere: Prisma.JobApplicationWhereInput = {
    userId: params.userId,
    ...(params.query.statusFilter ? { status: params.query.statusFilter } : {}),
    ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
  };

  const [
    groupedAllTime,
    filteredTotal,
    paginatedApplications,
    timelineApplications,
    upcomingDeadlines,
    totalAllApplications,
  ] = await Promise.all([
    prisma.jobApplication.groupBy({
      by: ["status"],
      where: { userId: params.userId },
      _count: { _all: true },
    }),
    prisma.jobApplication.count({ where: filteredWhere }),
    prisma.jobApplication.findMany({
      where: filteredWhere,
      select: {
        id: true,
        company: true,
        roleTitle: true,
        status: true,
        priority: true,
        location: true,
        salaryRange: true,
        matchScore: true,
        deadline: true,
        appliedAt: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [{ updatedAt: "desc" }],
      skip: (params.query.page - 1) * params.query.pageSize,
      take: params.query.pageSize,
    }),
    prisma.jobApplication.findMany({
      where: filteredWhere,
      select: { createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 1000,
    }),
    prisma.jobApplication.findMany({
      where: {
        userId: params.userId,
        deadline: { gte: now },
        status: { in: ["SAVED", "APPLIED", "ASSESSMENT", "INTERVIEW"] },
      },
      select: {
        id: true,
        company: true,
        roleTitle: true,
        status: true,
        deadline: true,
      },
      orderBy: { deadline: "asc" },
      take: 6,
    }),
    prisma.jobApplication.count({ where: { userId: params.userId } }),
  ]);

  const statusSeries = buildApplicationStatusSeries(
    groupedAllTime.map((row) => ({ status: row.status, count: row._count._all }))
  );

  const statusCounts: Record<string, number> = Object.fromEntries(
    APPLICATION_STATUS_ORDER.map((s) => [s, 0])
  );
  for (const row of statusSeries) {
    statusCounts[row.status] = row.count;
  }

  const submittedPool =
    statusCounts.APPLIED +
    statusCounts.ASSESSMENT +
    statusCounts.INTERVIEW +
    statusCounts.OFFER +
    statusCounts.HIRED +
    statusCounts.REJECTED +
    statusCounts.WITHDRAWN;

  const funnelStages = [
    {
      stage: "Saved",
      count: statusCounts.SAVED,
      color: PIPELINE_STAGE_META.SAVED.color,
    },
    {
      stage: "Submitted Pool",
      count: submittedPool,
      color: PIPELINE_STAGE_META.APPLIED.color,
    },
    {
      stage: "Screening / OA",
      count:
        statusCounts.ASSESSMENT +
        statusCounts.INTERVIEW +
        statusCounts.OFFER +
        statusCounts.HIRED,
      color: PIPELINE_STAGE_META.ASSESSMENT.color,
    },
    {
      stage: "Interview Reached",
      count: statusCounts.INTERVIEW + statusCounts.OFFER + statusCounts.HIRED,
      color: PIPELINE_STAGE_META.INTERVIEW.color,
    },
    {
      stage: "Offer Received",
      count: statusCounts.OFFER + statusCounts.HIRED,
      color: PIPELINE_STAGE_META.OFFER.color,
    },
    {
      stage: "Hired",
      count: statusCounts.HIRED,
      color: PIPELINE_STAGE_META.HIRED.color,
    },
  ];

  const applicationsOverTime = buildApplicationsOverTimeSeries(
    timelineApplications,
    params.query.windowStart,
    params.query.granularity,
    params.query.windowEnd
  );

  const conversions = calculatePipelineConversions(statusCounts);

  return {
    rangeDays: params.query.rangeDays,
    windowStartUtc: params.query.windowStart ? params.query.windowStart.toISOString() : null,
    granularity: params.query.granularity,
    statusFilter: params.query.statusFilter || "ALL",
    timezone: "UTC",
    canonicalStatusMapping: Object.values(PIPELINE_STAGE_META),
    summary: {
      totalApplications: totalAllApplications,
      filteredCount: filteredTotal,
      statusCounts,
      interviewAndOfferOutcomes: {
        activeInterviews: statusCounts.INTERVIEW,
        offersPending: statusCounts.OFFER,
        hiredCount: statusCounts.HIRED,
        rejectedCount: statusCounts.REJECTED,
        withdrawnCount: statusCounts.WITHDRAWN,
        upcomingDeadlinesCount: upcomingDeadlines.length,
        upcomingDeadlines: upcomingDeadlines.map((d) => ({
          id: d.id,
          company: d.company,
          roleTitle: d.roleTitle,
          status: d.status,
          deadline: d.deadline ? d.deadline.toISOString() : null,
        })),
      },
    },
    charts: {
      statusDistribution: statusSeries,
      funnelStages,
      applicationsOverTime,
      conversions,
    },
    recentApplications: paginatedApplications.map((app) => ({
      ...app,
      deadline: app.deadline ? app.deadline.toISOString() : null,
      appliedAt: app.appliedAt ? app.appliedAt.toISOString() : null,
      createdAt: app.createdAt.toISOString(),
      updatedAt: app.updatedAt.toISOString(),
      nextAction:
        app.status === "SAVED"
          ? "Submit application"
          : app.status === "APPLIED"
          ? "Follow up / prepare OA"
          : app.status === "ASSESSMENT"
          ? "Complete screening assessment"
          : app.status === "INTERVIEW"
          ? "Prepare technical & HR rounds"
          : app.status === "OFFER"
          ? "Review compensation & terms"
          : "Archive or update outcome",
    })),
    pagination: {
      page: params.query.page,
      pageSize: params.query.pageSize,
      total: filteredTotal,
      totalPages: Math.max(1, Math.ceil(filteredTotal / params.query.pageSize)),
    },
  };
}
