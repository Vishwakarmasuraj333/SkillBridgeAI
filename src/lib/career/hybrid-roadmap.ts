import { z } from "zod";
import { generateJSONWithAI } from "@/lib/ai";
import { parseJSONSafely } from "@/lib/json-repair";
import {
  getCanonicalSkillBySlug,
  type VerifiedResourceLink,
} from "./skill-catalog";
import type { EvaluatedSkillGapRecord, SkillGapAnalysisReport } from "./scoring-engine";
import { calculateRoadmapTimeline, type RoadmapPhaseKey } from "./roadmap-math";

export interface GeneratedTaskPlan {
  phaseKey: RoadmapPhaseKey;
  title: string;
  description: string;
  skillSlug: string | null;
  taskType: "STUDY" | "EXERCISE" | "PROJECT" | "QUIZ" | "INTERVIEW_PREP";
  estimatedHours: number;
  completionCriteria: string;
  deliverable: string;
  resources: VerifiedResourceLink[];
}

export interface GeneratedPhasePlan {
  phaseOrder: number;
  phaseKey: RoadmapPhaseKey;
  title: string;
  description: string;
  tasks: GeneratedTaskPlan[];
}

export interface GeneratedProjectSpec {
  title: string;
  objective: string;
  skillsPracticed: string[];
  requiredFeatures: string[];
  testingRequirements: string[];
  deploymentAndDocs: string[];
  competenceEvidence: string;
  outcome: string;
}

export interface GeneratedWeeklyPlanItem {
  weekNumber: number;
  title: string;
  description: string;
  category: string;
  objectives: string[];
  estimatedHours: number;
  deliverable: string;
  reviewCriteria: string;
}

export interface HybridRoadmapOutput {
  title: string;
  targetRole: string;
  skillGapSummary: string;
  missingSkills: string[];
  phases: GeneratedPhasePlan[];
  weeklyPlan: GeneratedWeeklyPlanItem[];
  projectSuggestions: GeneratedProjectSpec[];
  interviewPrepPlan: {
    focusTopics: Array<{ topic: string; reason: string; samplePrompts: string[] }>;
    practiceExercises: string[];
    mockInterviewAdvice: string;
  };
  timelineProjection: ReturnType<typeof calculateRoadmapTimeline>;
  aiUsed: boolean;
  aiModel: string | null;
  aiProvider: string | null;
}

const clampStr = (max: number) =>
  z.string().transform((v) => v.trim().slice(0, max));

const aiRoadmapEnrichmentSchema = z.object({
  executiveSummary: z.string().min(5).transform((v) => v.trim().slice(0, 1600)),
  studyNotesBySkill: z
    .array(
      z.object({
        skillSlug: z.string().min(1),
        learningObjective: clampStr(400),
        handsOnExercise: clampStr(500),
      })
    )
    .default([])
    .transform((arr) => arr.slice(0, 20)),
  portfolioProjects: z
    .array(
      z.object({
        title: z.string().min(2).transform((v) => v.trim().slice(0, 160)),
        objective: clampStr(500),
        skillsPracticed: z.array(z.string()).default([]).transform((arr) => arr.slice(0, 10)),
        requiredFeatures: z.array(z.string()).default([]).transform((arr) => arr.slice(0, 8)),
        testingRequirements: z.array(z.string()).default([]).transform((arr) => arr.slice(0, 6)),
        deploymentAndDocs: z.array(z.string()).default([]).transform((arr) => arr.slice(0, 5)),
        competenceEvidence: clampStr(300),
      })
    )
    .default([])
    .transform((arr) => arr.slice(0, 3)),
  interviewFocusTopics: z
    .array(
      z.object({
        topic: z.string().min(2).transform((v) => v.trim().slice(0, 120)),
        reason: clampStr(300),
        samplePrompts: z.array(z.string()).default([]).transform((arr) => arr.slice(0, 4)),
      })
    )
    .default([])
    .transform((arr) => arr.slice(0, 6)),
  practiceExercises: z
    .array(z.string())
    .default([])
    .transform((arr) => arr.slice(0, 6)),
});

function pickVerifiedResourcesForSkill(skillSlug: string | null): VerifiedResourceLink[] {
  if (!skillSlug) return [];
  return getCanonicalSkillBySlug(skillSlug)?.resources ?? [];
}

function buildDeterministicSkeleton(params: {
  report: SkillGapAnalysisReport;
  weeklyHoursBudget: number;
  learningGoals?: string | null;
  explanationLevel?: string;
}): {
  prioritySkills: EvaluatedSkillGapRecord[];
  phases: GeneratedPhasePlan[];
} {
  const { report } = params;
  const seqRecords = report.learningSequence
    .map((s) =>
      [...report.requiredSkills, ...report.preferredSkills].find((r) => r.skillSlug === s.skillSlug)
    )
    .filter((x): x is EvaluatedSkillGapRecord => Boolean(x));

  const prioritySkills =
    seqRecords.length > 0
      ? seqRecords
      : [...report.requiredSkills, ...report.preferredSkills].slice(0, 8);

  const foundationSkills = prioritySkills.filter(
    (s) => s.category === "FOUNDATIONS" || s.prerequisiteSlugs.length === 0
  );
  const coreSkills = prioritySkills.filter(
    (s) => !foundationSkills.includes(s) && s.importance === "REQUIRED"
  );
  const intermediateSkills = prioritySkills.filter(
    (s) => !foundationSkills.includes(s) && !coreSkills.includes(s) && s.requiredProficiency <= 3
  );
  const advancedSkills = prioritySkills.filter(
    (s) => !foundationSkills.includes(s) && !coreSkills.includes(s) && s.requiredProficiency >= 4
  );

  const buildSkillTasks = (
    skills: EvaluatedSkillGapRecord[],
    phaseKey: RoadmapPhaseKey,
    defaultHours: number
  ): GeneratedTaskPlan[] => {
    const tasks: GeneratedTaskPlan[] = [];
    for (const sk of skills.slice(0, 5)) {
      tasks.push({
        phaseKey,
        title: `Master ${sk.canonicalName} Core Concepts`,
        description: `${sk.recommendedLearningOutcome} Rationale: ${sk.rationale}`,
        skillSlug: sk.skillSlug,
        taskType: "STUDY",
        estimatedHours: defaultHours,
        completionCriteria: `Explain core concepts and complete official documentation walkthrough for ${sk.canonicalName}.`,
        deliverable: `Concise study notes + verified Quiz / Assessment in ${sk.canonicalName}`,
        resources: pickVerifiedResourcesForSkill(sk.skillSlug),
      });
      tasks.push({
        phaseKey,
        title: `Hands-On Verification: ${sk.canonicalName}`,
        description: `Apply ${sk.canonicalName} in a small tested exercise and pass a SkillBridge competency check.`,
        skillSlug: sk.skillSlug,
        taskType: sk.evidenceState === "MISSING" ? "QUIZ" : "EXERCISE",
        estimatedHours: Math.max(2, defaultHours - 1),
        completionCriteria: `Achieve >= 70% on ${sk.canonicalName} skill assessment or link tested repository evidence.`,
        deliverable: `Assessment attempt or repository commit demonstrating ${sk.canonicalName}`,
        resources: pickVerifiedResourcesForSkill(sk.skillSlug),
      });
    }
    return tasks;
  };

  const phases: GeneratedPhasePlan[] = [
    {
      phaseOrder: 1,
      phaseKey: "FOUNDATION",
      title: "Phase 1 — Foundations & Prerequisite Alignment",
      description: "Close prerequisite gaps and verify baseline knowledge before advanced modules.",
      tasks:
        foundationSkills.length > 0
          ? buildSkillTasks(foundationSkills, "FOUNDATION", 4)
          : [
              {
                phaseKey: "FOUNDATION",
                title: `Baseline Assessment for ${report.targetRole}`,
                description: "Take baseline skill assessments to replace unassessed gaps with objective levels.",
                skillSlug: prioritySkills[0]?.skillSlug ?? null,
                taskType: "QUIZ",
                estimatedHours: 2,
                completionCriteria: "Complete at least 2 baseline assessments in core skills.",
                deliverable: "Assessed baseline score report",
                resources: pickVerifiedResourcesForSkill(prioritySkills[0]?.skillSlug ?? null),
              },
            ],
    },
    {
      phaseOrder: 2,
      phaseKey: "CORE_SKILLS",
      title: "Phase 2 — Core Role Competencies",
      description: `Build required skills directly demanded for ${report.targetRole}.`,
      tasks: buildSkillTasks(coreSkills.length > 0 ? coreSkills : prioritySkills.slice(0, 3), "CORE_SKILLS", 5),
    },
    {
      phaseOrder: 3,
      phaseKey: "INTERMEDIATE",
      title: "Phase 3 — Applied Integration & Edge Cases",
      description: "Combine core tools into integrated workflows with validation and error handling.",
      tasks:
        intermediateSkills.length > 0
          ? buildSkillTasks(intermediateSkills, "INTERMEDIATE", 4)
          : [
              {
                phaseKey: "INTERMEDIATE",
                title: "Cross-Layer Integration & Error Handling Drill",
                description: "Practice connecting APIs, schema validation, and regression tests across two core skills.",
                skillSlug: coreSkills[0]?.skillSlug ?? null,
                taskType: "EXERCISE",
                estimatedHours: 4,
                completionCriteria: "Integration tests pass cleanly for edge/error cases.",
                deliverable: "Working tested module",
                resources: pickVerifiedResourcesForSkill(coreSkills[0]?.skillSlug ?? null),
              },
            ],
    },
    {
      phaseOrder: 4,
      phaseKey: "ADVANCED",
      title: "Phase 4 — Performance, Security & Production Patterns",
      description: "Deepen architecture trade-offs, security hygiene, and scale reliability.",
      tasks:
        advancedSkills.length > 0
          ? buildSkillTasks(advancedSkills, "ADVANCED", 5)
          : [
              {
                phaseKey: "ADVANCED",
                title: "Production Hardening & Security Review",
                description: "Audit error boundaries, auth checks, latency, and observability on prior exercises.",
                skillSlug: "authentication-security",
                taskType: "EXERCISE",
                estimatedHours: 4,
                completionCriteria: "Security & test checklist verified with zero critical gaps.",
                deliverable: "Hardening checklist & passing test log",
                resources: pickVerifiedResourcesForSkill("authentication-security"),
              },
            ],
    },
    {
      phaseOrder: 5,
      phaseKey: "PORTFOLIO",
      title: "Phase 5 — Portfolio Project & Public Evidence",
      description: "Build and document a verifiable project proving competencies to reviewers.",
      tasks: [
        {
          phaseKey: "PORTFOLIO",
          title: `Build Verified ${report.targetRole} Capstone Project`,
          description: "Implement an end-to-end capstone showcasing target stack, tests, and clear README.",
          skillSlug: prioritySkills[0]?.skillSlug ?? null,
          taskType: "PROJECT",
          estimatedHours: 12,
          completionCriteria: "Automated test suite passes cleanly and repo runs reproducibly.",
          deliverable: "GitHub repository + GitHub Analyzer scan score",
          resources: pickVerifiedResourcesForSkill("git"),
        },
        {
          phaseKey: "PORTFOLIO",
          title: "Run GitHub Repository & Resume Evidence Alignment",
          description: "Scan capstone repo via SkillBridge GitHub Analyzer and align resume bullet points truthfully.",
          skillSlug: "automated-testing",
          taskType: "EXERCISE",
          estimatedHours: 3,
          completionCriteria: "Repository scan recorded with zero leaked secrets.",
          deliverable: "Saved GitHub Analyzer scan report",
          resources: pickVerifiedResourcesForSkill("automated-testing"),
        },
      ],
    },
    {
      phaseOrder: 6,
      phaseKey: "INTERVIEW_PREP",
      title: "Phase 6 — Technical Interview Preparation",
      description: "Drill high-priority gap topics and practice structured architecture explanations.",
      tasks: [
        {
          phaseKey: "INTERVIEW_PREP",
          title: `Topic Drills & Mock Interviews (${report.targetRole})`,
          description: "Complete targeted AI Interview Coach rounds focusing on your lowest-evidenced skills.",
          skillSlug: prioritySkills[0]?.skillSlug ?? null,
          taskType: "INTERVIEW_PREP",
          estimatedHours: 5,
          completionCriteria: "Complete at least 2 mock interview sets and review weak explanations.",
          deliverable: "Evaluated Interview Coach answer transcripts",
          resources: [],
        },
      ],
    },
    {
      phaseOrder: 7,
      phaseKey: "JOB_READINESS",
      title: "Phase 7 — Job Readiness & Tailored Applications",
      description: "Validate target role skill coverage and run JD matches before submitting manual applications.",
      tasks: [
        {
          phaseKey: "JOB_READINESS",
          title: "Final Skill Gap Re-Assessment & JD Match Review",
          description: "Retake assessments on improved skills and verify resume-to-JD alignment without overclaiming.",
          skillSlug: null,
          taskType: "QUIZ",
          estimatedHours: 3,
          completionCriteria: "Updated skill assessments recorded and 1+ JD match reviewed.",
          deliverable: "Updated Skill Gap report & reviewed application drafts",
          resources: [],
        },
      ],
    },
  ];

  return { prioritySkills, phases };
}

/**
 * Hybrid Career Roadmap Generator:
 * 1) Deterministic prerequisite ordering + hour estimates + verified official docs
 * 2) Gemini semantic enrichment & project/interview personalization validated via Zod
 * Never falls back silently on AI failure unless explicit deterministicOnly=true is requested.
 */
export async function generateHybridCareerRoadmap(params: {
  report: SkillGapAnalysisReport;
  weeklyHoursBudget: number;
  learningGoals?: string | null;
  constraints?: string | null;
  explanationLevel?: string;
  deterministicOnly?: boolean;
  phasesFilter?: RoadmapPhaseKey[];
}): Promise<HybridRoadmapOutput> {
  const { report, weeklyHoursBudget } = params;
  const { prioritySkills, phases } = buildDeterministicSkeleton({
    report,
    weeklyHoursBudget,
    learningGoals: params.learningGoals,
    explanationLevel: params.explanationLevel,
  });

  let aiUsed = false;
  let aiModel: string | null = null;
  let aiProvider: string | null = null;
  let aiData: z.infer<typeof aiRoadmapEnrichmentSchema> | null = null;

  if (!params.deterministicOnly) {
    // Strip any PII: send ONLY abstract role/gap/hours/learning-style metadata
    const prompt = JSON.stringify(
      {
        targetRole: report.targetRole,
        weeklyHoursBudget,
        explanationLevel: params.explanationLevel || "INTERMEDIATE",
        learningGoals: params.learningGoals?.slice(0, 400) || null,
        constraints: params.constraints?.slice(0, 250) || null,
        topGaps: prioritySkills.slice(0, 8).map((g) => ({
          skillSlug: g.skillSlug,
          canonicalName: g.canonicalName,
          importance: g.importance,
          evidenceState: g.evidenceState,
          currentProficiency: g.currentProficiency,
          requiredProficiency: g.requiredProficiency,
          priorityScore: g.priorityScore,
        })),
      },
      null,
      2
    );

    const systemInstruction = `You are a Principal Career Curriculum Architect for SkillBridgeAI.
Given the structured deterministic skill-gap JSON below, return ONLY valid RFC 8259 JSON matching this exact shape:
{
  "executiveSummary": "concise honest roadmap summary without promising guaranteed employment or salaries",
  "studyNotesBySkill": [{"skillSlug": "...", "learningObjective": "...", "handsOnExercise": "..."}],
  "portfolioProjects": [{"title": "...", "objective": "...", "skillsPracticed": ["..."], "requiredFeatures": ["..."], "testingRequirements": ["..."], "deploymentAndDocs": ["..."], "competenceEvidence": "..."}],
  "interviewFocusTopics": [{"topic": "...", "reason": "...", "samplePrompts": ["..."]}],
  "practiceExercises": ["..."]
}
Rules:
- Never promise a job offer, guaranteed salary, or fixed placement date.
- Never invent fake course titles, certifications, or URLs.
- Tailor explanations strictly to the provided gaps and constraints.`;

    const aiDeadlineAt = Date.now() + 14000;
    for (let attempt = 0; attempt < 2; attempt++) {
      const remainingMs = aiDeadlineAt - Date.now();
      if (remainingMs < 2500) break;
      try {
        const activeInstruction =
          attempt === 0
            ? systemInstruction
            : `${systemInstruction}\nCRITICAL: Previous output was not valid JSON. Return strictly valid RFC 8259 JSON with no markdown fences.`;
        const aiRes = await Promise.race([
          generateJSONWithAI(prompt, activeInstruction),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Roadmap AI enrichment timeout")), remainingMs)
          ),
        ]);
        aiModel = aiRes.model;
        aiProvider = aiRes.provider;

        if (!aiRes.isMock) {
          aiData = aiRoadmapEnrichmentSchema.parse(parseJSONSafely(aiRes.text));
          aiUsed = true;
        }
        break;
      } catch (aiErr) {
        const msg = aiErr instanceof Error ? aiErr.message : String(aiErr);
        const timedOut = msg.toLowerCase().includes("timeout");
        if (attempt === 1 || timedOut) {
          console.warn(
            "[CareerRoadmap] Gemini enrichment fallback to deterministic skeleton:",
            msg
          );
          aiData = null;
          aiUsed = false;
          if (timedOut) break;
        }
      }
    }
  }

  // Merge AI enrichment cleanly onto verified deterministic tasks (respecting phasesFilter if selective)
  const studyMap = new Map(
    (aiData?.studyNotesBySkill ?? []).map((n) => [n.skillSlug, n])
  );

  const enrichedPhases = phases
    .filter((p) => !params.phasesFilter || params.phasesFilter.includes(p.phaseKey))
    .map((phase) => ({
      ...phase,
      tasks: phase.tasks.map((task) => {
        const note = task.skillSlug ? studyMap.get(task.skillSlug) : undefined;
        if (!note) return task;
        return {
          ...task,
          description:
            task.taskType === "STUDY"
              ? `${note.learningObjective} — ${task.description}`
              : `${note.handsOnExercise} (${task.description})`,
        };
      }),
    }));

  // Build week-by-week schedule directly from task estimatedHours / weeklyHoursBudget
  const weeklyPlan: GeneratedWeeklyPlanItem[] = [];
  let weekNumber = 1;
  let hoursUsedThisWeek = 0;

  for (const phase of enrichedPhases) {
    for (const task of phase.tasks) {
      if (hoursUsedThisWeek > 0 && hoursUsedThisWeek + task.estimatedHours > weeklyHoursBudget * 1.25) {
        weekNumber++;
        hoursUsedThisWeek = 0;
      }
      hoursUsedThisWeek += task.estimatedHours;
      weeklyPlan.push({
        weekNumber,
        title: task.title,
        description: task.description,
        category: phase.phaseKey,
        objectives: [task.completionCriteria],
        estimatedHours: task.estimatedHours,
        deliverable: task.deliverable,
        reviewCriteria: task.completionCriteria,
      });
    }
  }

  const projectSuggestions: GeneratedProjectSpec[] =
    aiData?.portfolioProjects && aiData.portfolioProjects.length > 0
      ? aiData.portfolioProjects.map((p) => ({
          ...p,
          outcome: p.competenceEvidence,
        }))
      : [
      {
        title: `Verified ${report.targetRole} Capstone`,
        objective: `Demonstrate ${prioritySkills
          .slice(0, 4)
          .map((s) => s.canonicalName)
          .join(", ")} in a tested, documented repository.`,
        skillsPracticed: prioritySkills.slice(0, 5).map((s) => s.canonicalName),
        requiredFeatures: [
          "Core domain workflow with input validation",
          "Authenticated user data isolation",
          "Persistent relational storage",
        ],
        testingRequirements: [
          "Automated unit tests for core business logic",
          "API integration tests covering valid & unauthorized requests",
        ],
        deploymentAndDocs: [
          "Architecture & setup README",
          ".env.example template without secrets",
        ],
        competenceEvidence: "Passing CI/test output plus live SkillBridge GitHub scan.",
        outcome: "Verifiable portfolio repository ready for technical review.",
      },
    ];

  const interviewPrepPlan = {
    focusTopics:
      aiData?.interviewFocusTopics && aiData.interviewFocusTopics.length > 0
        ? aiData.interviewFocusTopics
        : prioritySkills.slice(0, 4).map((s) => ({
            topic: s.canonicalName,
            reason: s.priorityExplanation,
            samplePrompts: [
              `Explain key trade-offs and common failure modes when using ${s.canonicalName} in production.`,
            ],
          })),
    practiceExercises:
      aiData?.practiceExercises && aiData.practiceExercises.length > 0
        ? aiData.practiceExercises
        : [
            "Walk through your capstone architecture and defend database indexing & auth decisions.",
            "Debug an intentionally broken edge-case test live and explain your root-cause process.",
          ],
    mockInterviewAdvice:
      "Use SkillBridge Interview Coach for topic-specific practice targeting skills marked 'Needs assessment' or scoring < 70%.",
  };

  const flatTasks = enrichedPhases.flatMap((p, pIdx) =>
    p.tasks.map((t, tIdx) => ({
      id: `draft-${pIdx}-${tIdx}`,
      status: "NOT_STARTED",
      estimatedHours: t.estimatedHours,
    }))
  );

  const timelineProjection = calculateRoadmapTimeline({
    tasks: flatTasks,
    weeklyHoursBudget,
  });

  return {
    title: `${report.targetRole} Career Roadmap`,
    targetRole: report.targetRole,
    skillGapSummary:
      aiData?.executiveSummary ??
      `Approximate ${timelineProjection.approximateWeeksRemaining}-week roadmap covering ${prioritySkills.length} prioritized skills at ${weeklyHoursBudget} hrs/week. ${report.overallReadinessNote}`,
    missingSkills: prioritySkills.map((s) => s.canonicalName),
    phases: enrichedPhases,
    weeklyPlan,
    projectSuggestions,
    interviewPrepPlan,
    timelineProjection,
    aiUsed,
    aiModel,
    aiProvider,
  };
}
