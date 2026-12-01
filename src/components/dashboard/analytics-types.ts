import type { CSSProperties } from "react";

export const ANALYTICS_TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "0.75rem",
  color: "var(--foreground)",
  fontSize: "12px",
  boxShadow: "0 10px 24px -10px rgba(0, 0, 0, 0.3)",
};

export interface CareerAnalyticsResponse {
  rangeDays: number | "all";
  windowStartUtc: string | null;
  timezone: string;
  role: string;
  availableRoles: string[];
  overview: {
    totalResumes: number;
    totalCompletedAnalyses: number;
    totalInterviewSessions: number;
    totalEvaluatedAnswers: number;
    totalGitHubScans: number;
    resumeAtsAvg: number | null;
    interviewRubricAvg: number | null;
    skillCoveragePct: number | null;
    verifiedSkillCount: number;
    totalBenchmarkSkills: number;
    readiness: {
      score: number | null;
      componentsUsed: Array<{ label: string; value: number; weight: number }>;
      formula: string;
    };
    roadmapCompletion: { completed: number; total: number; percentage: number };
    latestInterview: {
      id: string;
      role: string | null;
      level: string | null;
      focusType: string;
      createdAt: string;
    } | null;
    latestAnalysis: { date: string; score: number; type: string } | null;
  };
  charts: {
    skillProficiency: Array<{
      skill: string;
      evidenceCount: number;
      verified: boolean;
      measurementType: "artifact-verified" | "unverified";
      sources: string[];
    }>;
    assessmentTrends: Array<{ date: string; score: number; type: string }>;
    interviewScoreTrend: Array<{
      id: string;
      label: string;
      date: string;
      score: number;
      questionPreview: string;
    }>;
    skillsGapComparisons: Array<{
      analysisId: string;
      jobTitle: string;
      company: string | null;
      matchPercentage: number | null;
      matchedCount: number;
      partialCount: number;
      missingCount: number;
      matchedSkills: string[];
      partialSkills: string[];
      missingSkills: string[];
      createdAt: string;
    }>;
  };
  careerIntelligence?: {
    assessedSkills: Array<{
      skillSlug: string;
      canonicalName: string;
      evidenceType: string;
      proficiencyLevel: number;
      verifiedAt: string;
    }>;
    skillAssessmentTrend: Array<{
      id: string;
      skillSlug: string;
      mode: string;
      scorePct: number;
      derivedProficiency: number;
      date: string;
    }>;
    taskStatusDistribution: Array<{ status: string; count: number }>;
    weeklyLearningActivity: Array<{ weekStart: string; hours: number }>;
    beforeAfterSkills: Array<{
      skillSlug: string;
      initialScore: number;
      latestScore: number;
      delta: number;
      attempts: number;
    }>;
    evidenceStateBreakdown: Array<{ evidenceType: string; count: number }>;
  };
  recentActivity: Array<{
    id: string;
    action: string;
    message: string;
    createdAt: string;
  }>;
}

export interface PipelineAnalyticsResponse {
  rangeDays: number | "all";
  windowStartUtc: string | null;
  granularity: "daily" | "weekly" | "monthly";
  statusFilter: string;
  timezone: string;
  canonicalStatusMapping: Array<{
    status: string;
    label: string;
    funnelGroup: string;
    color: string;
  }>;
  summary: {
    totalApplications: number;
    filteredCount: number;
    statusCounts: Record<string, number>;
    interviewAndOfferOutcomes: {
      activeInterviews: number;
      offersPending: number;
      hiredCount: number;
      rejectedCount: number;
      withdrawnCount: number;
      upcomingDeadlinesCount: number;
      upcomingDeadlines: Array<{
        id: string;
        company: string;
        roleTitle: string;
        status: string;
        deadline: string | null;
      }>;
    };
  };
  charts: {
    statusDistribution: Array<{
      status: string;
      label: string;
      count: number;
      percentage: number;
      color: string;
    }>;
    funnelStages: Array<{ stage: string; count: number; color: string }>;
    applicationsOverTime: Array<{ date: string; count: number }>;
    conversions: Array<{
      id: string;
      label: string;
      formula: string;
      numerator: number;
      denominator: number;
      rate: number | null;
    }>;
  };
  recentApplications: Array<{
    id: string;
    company: string;
    roleTitle: string;
    status: string;
    priority: string;
    location: string | null;
    salaryRange: string | null;
    matchScore: number | null;
    deadline: string | null;
    appliedAt: string | null;
    createdAt: string;
    updatedAt: string;
    nextAction: string;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
