export type RoadmapPhaseKey =
  | "FOUNDATION"
  | "CORE_SKILLS"
  | "INTERMEDIATE"
  | "ADVANCED"
  | "PORTFOLIO"
  | "INTERVIEW_PREP"
  | "JOB_READINESS";

export interface TaskEstimateInput {
  id: string;
  status: string; // NOT_STARTED | IN_PROGRESS | BLOCKED | COMPLETED
  estimatedHours: number;
  actualHoursSpent?: number;
}

export interface TimelineProjection {
  totalTasks: number;
  completedTasks: number;
  blockedTasks: number;
  inProgressTasks: number;
  completionPercentage: number;
  totalEstimatedHours: number;
  remainingEstimatedHours: number;
  loggedHours: number;
  weeklyHoursBudget: number;
  approximateWeeksRemaining: number;
  approximateCompletionDateIso: string;
  isApproximate: true;
  disclaimer: string;
}

/**
 * Calculates remaining hours, completion percentage, and approximate completion date
 * strictly from persisted tasks and the user's weekly hour budget.
 */
export function calculateRoadmapTimeline(params: {
  tasks: TaskEstimateInput[];
  weeklyHoursBudget: number;
  fromDate?: Date;
}): TimelineProjection {
  const fromDate = params.fromDate ?? new Date();
  const weeklyHours = Math.max(1, Math.min(80, Math.round(params.weeklyHoursBudget || 8)));

  let totalEstimatedHours = 0;
  let remainingEstimatedHours = 0;
  let loggedHours = 0;
  let completedTasks = 0;
  let blockedTasks = 0;
  let inProgressTasks = 0;

  for (const t of params.tasks) {
    const est = Math.max(0.5, Number(t.estimatedHours || 0));
    const logged = Math.max(0, Number(t.actualHoursSpent || 0));
    totalEstimatedHours += est;
    loggedHours += logged;

    if (t.status === "COMPLETED") {
      completedTasks++;
    } else {
      remainingEstimatedHours += est;
      if (t.status === "BLOCKED") blockedTasks++;
      else if (t.status === "IN_PROGRESS") inProgressTasks++;
    }
  }

  const totalTasks = params.tasks.length;
  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const approximateWeeksRemaining =
    remainingEstimatedHours > 0
      ? Number((remainingEstimatedHours / weeklyHours).toFixed(1))
      : 0;

  const etaMs =
    fromDate.getTime() + approximateWeeksRemaining * 7 * 24 * 60 * 60 * 1000;

  return {
    totalTasks,
    completedTasks,
    blockedTasks,
    inProgressTasks,
    completionPercentage,
    totalEstimatedHours: Number(totalEstimatedHours.toFixed(1)),
    remainingEstimatedHours: Number(remainingEstimatedHours.toFixed(1)),
    loggedHours: Number(loggedHours.toFixed(1)),
    weeklyHoursBudget: weeklyHours,
    approximateWeeksRemaining,
    approximateCompletionDateIso: new Date(etaMs).toISOString(),
    isApproximate: true,
    disclaimer:
      "Approximate estimate derived from remaining task hours divided by weekly availability. It does not guarantee a job placement timeline.",
  };
}

export interface AdaptationProposal {
  id: string;
  triggerType: "LOW_ASSESSMENT_SCORE" | "PREREQUISITE_UNLOCKED" | "SCHEDULE_CHANGED" | "NEW_SKILL_EVIDENCE";
  title: string;
  reason: string;
  skillSlug?: string;
  proposedAction: "ADD_REMEDIAL_TASK" | "UNLOCK_PHASE" | "UPDATE_TIMELINE" | "MARK_OPTIONAL_REVIEW";
  previewDiff: {
    beforeSummary: string;
    afterSummary: string;
    preservesCompletedTasks: true;
    preservesUserNotes: true;
  };
  suggestedTask?: {
    title: string;
    description: string;
    estimatedHours: number;
    taskType: "STUDY" | "EXERCISE" | "QUIZ";
    skillSlug: string;
  };
}

/**
 * Inspects real assessment results, existing tasks, and weekly availability changes
 * to propose non-destructive roadmap adaptations requiring explicit user approval.
 */
export function evaluateProgressAdaptations(params: {
  assessments: Array<{
    skillSlug: string;
    scorePct: number | null;
    weakTopics?: string[];
  }>;
  tasks: Array<{
    id: string;
    skillSlug: string | null;
    status: string;
    title: string;
    estimatedHours: number;
  }>;
  previousWeeklyHours: number;
  currentWeeklyHours: number;
  evidencedSkillSlugs: string[];
}): AdaptationProposal[] {
  const proposals: AdaptationProposal[] = [];

  // 1. Low assessment score -> propose targeted remedial practice
  const recentLowBySkill = new Map<string, { scorePct: number; weakTopics: string[] }>();
  for (const a of params.assessments) {
    if (a.scorePct !== null && a.scorePct < 60 && !recentLowBySkill.has(a.skillSlug)) {
      recentLowBySkill.set(a.skillSlug, {
        scorePct: a.scorePct,
        weakTopics: a.weakTopics ?? [],
      });
    }
  }

  for (const [skillSlug, info] of recentLowBySkill.entries()) {
    const alreadyHasPractice = params.tasks.some(
      (t) =>
        t.skillSlug === skillSlug &&
        t.status !== "COMPLETED" &&
        t.title.toLowerCase().includes("targeted practice")
    );
    if (!alreadyHasPractice) {
      const topics = info.weakTopics.length > 0 ? info.weakTopics.join(", ") : "core concepts";
      proposals.push({
        id: `remedial-${skillSlug}`,
        triggerType: "LOW_ASSESSMENT_SCORE",
        title: `Add targeted practice for ${skillSlug}`,
        reason: `Recent assessment scored ${info.scorePct}% (<60%). Weak area(s): ${topics}.`,
        skillSlug,
        proposedAction: "ADD_REMEDIAL_TASK",
        previewDiff: {
          beforeSummary: `Current ${skillSlug} track assumes baseline comprehension.`,
          afterSummary: `Inserts 3h focused practice task on ${topics} without touching completed tasks or notes.`,
          preservesCompletedTasks: true,
          preservesUserNotes: true,
        },
        suggestedTask: {
          title: `Targeted Practice: ${skillSlug} (${topics.slice(0, 60)})`,
          description: `Review weak assessment topics (${topics}), complete 2 focused exercises, and retake assessment.`,
          estimatedHours: 3,
          taskType: "EXERCISE",
          skillSlug,
        },
      });
    }
  }

  // 2. Schedule availability changed -> propose timeline recalculation
  if (
    params.previousWeeklyHours > 0 &&
    params.currentWeeklyHours > 0 &&
    params.previousWeeklyHours !== params.currentWeeklyHours
  ) {
    const prevProj = calculateRoadmapTimeline({
      tasks: params.tasks,
      weeklyHoursBudget: params.previousWeeklyHours,
    });
    const nextProj = calculateRoadmapTimeline({
      tasks: params.tasks,
      weeklyHoursBudget: params.currentWeeklyHours,
    });
    proposals.push({
      id: `schedule-${params.currentWeeklyHours}`,
      triggerType: "SCHEDULE_CHANGED",
      title: `Adjust approximate schedule (${params.currentWeeklyHours} hrs/week)`,
      reason: `Career profile weekly hours changed from ${params.previousWeeklyHours}h to ${params.currentWeeklyHours}h.`,
      proposedAction: "UPDATE_TIMELINE",
      previewDiff: {
        beforeSummary: `~${prevProj.approximateWeeksRemaining} weeks remaining (${prevProj.weeklyHoursBudget}h/wk).`,
        afterSummary: `~${nextProj.approximateWeeksRemaining} weeks remaining (${nextProj.weeklyHoursBudget}h/wk).`,
        preservesCompletedTasks: true,
        preservesUserNotes: true,
      },
    });
  }

  // 3. New verified evidence for an unstarted skill -> suggest review instead of full study
  const evidencedSet = new Set(params.evidencedSkillSlugs);
  for (const t of params.tasks) {
    if (
      t.skillSlug &&
      evidencedSet.has(t.skillSlug) &&
      t.status === "NOT_STARTED" &&
      !t.title.startsWith("[Fast-Track Review]")
    ) {
      proposals.push({
        id: `evidenced-${t.id}`,
        triggerType: "NEW_SKILL_EVIDENCE",
        title: `Optional fast-track check for ${t.skillSlug}`,
        reason: `You already demonstrated ${t.skillSlug} in recent assessments or verified projects.`,
        skillSlug: t.skillSlug,
        proposedAction: "MARK_OPTIONAL_REVIEW",
        previewDiff: {
          beforeSummary: `Task "${t.title}" estimated at ${t.estimatedHours}h.`,
          afterSummary: `Marks "${t.title}" as fast-track verification check (1h) — only if you approve.`,
          preservesCompletedTasks: true,
          preservesUserNotes: true,
        },
      });
      if (proposals.length >= 6) break;
    }
  }

  return proposals;
}
