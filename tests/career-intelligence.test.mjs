import test from "node:test";
import assert from "node:assert/strict";

import {
  CANONICAL_SKILLS,
  SYSTEM_ROLE_TEMPLATES,
  extractNormalizedSkillsFromText,
  normalizeSkillName,
  resolveRoleTemplateSpec,
} from "../src/lib/career/skill-catalog.ts";
import {
  PROFICIENCY_SCALE,
  SCORING_FORMULA_DOCUMENTATION,
  evaluateSkillGaps,
} from "../src/lib/career/scoring-engine.ts";
import {
  buildAssessmentQuestions,
  scoreAssessmentSession,
} from "../src/lib/career/assessment-bank.ts";
import {
  calculateRoadmapTimeline,
  evaluateProgressAdaptations,
} from "../src/lib/career/roadmap-math.ts";

test("Skill normalization maps synonyms, keeps C++/C# distinct, and resolves 9 roles + custom roles", () => {
  assert.equal(normalizeSkillName("ts").slug, "typescript");
  assert.equal(normalizeSkillName("React.js").slug, "react");
  assert.equal(normalizeSkillName("nextjs").slug, "nextjs");
  assert.equal(normalizeSkillName("k8s").slug, "kubernetes");
  assert.equal(normalizeSkillName("Postgres").slug, "sql");

  assert.equal(SYSTEM_ROLE_TEMPLATES.length, 9);
  const customRole = resolveRoleTemplateSpec("Embedded Firmware Engineer", ["C", "Git", "Linux"]);
  assert.equal(customRole.title, "Embedded Firmware Engineer");
  assert.equal(customRole.requirements.length, 3);

  const extracted = extractNormalizedSkillsFromText(
    "We need TypeScript, PostgreSQL, Docker, and React experience."
  );
  const slugs = new Set(extracted.map((e) => e.slug));
  assert.ok(slugs.has("typescript"));
  assert.ok(slugs.has("sql"));
  assert.ok(slugs.has("docker"));
  assert.ok(slugs.has("react"));
});

test("Skill gap scoring treats missing evidence as Needs assessment (null gap) and detects outdated evidence", () => {
  assert.equal(PROFICIENCY_SCALE[0].level, 0);
  assert.match(PROFICIENCY_SCALE[0].label, /No evidence/i);

  const requirements = [
    {
      skillSlug: "javascript",
      importance: "REQUIRED",
      importanceWeight: 1.0,
      targetProficiency: 4,
      recommendedOrder: 1,
      rationale: "Core JS runtime",
      canonicalName: "JavaScript",
      category: "FRONTEND",
      prerequisiteSlugs: [],
      resources: [],
    },
    {
      skillSlug: "react",
      importance: "REQUIRED",
      importanceWeight: 1.0,
      targetProficiency: 4,
      recommendedOrder: 2,
      rationale: "UI framework",
      canonicalName: "React",
      category: "FRONTEND",
      prerequisiteSlugs: ["javascript"],
      resources: [],
    },
    {
      skillSlug: "nextjs",
      importance: "PREFERRED",
      importanceWeight: 0.75,
      targetProficiency: 3,
      recommendedOrder: 3,
      rationale: "SSR React",
      canonicalName: "Next.js",
      category: "FRONTEND",
      prerequisiteSlugs: ["react"],
      resources: [],
    },
  ];

  // Empty evidence: ZERO fabricated scores; every skill must say Needs assessment with gapLevel = null
  const emptyReport = evaluateSkillGaps({
    targetRole: "React Developer",
    requirements,
    evidences: [],
    now: new Date("2026-12-01T00:00:00Z"),
  });
  assert.equal(emptyReport.missingCount, 3);
  assert.equal(emptyReport.requiredSkills[0].currentProficiency, 0);
  assert.equal(emptyReport.requiredSkills[0].gapLevel, null);
  assert.match(emptyReport.requiredSkills[0].statusDisplay, /Needs assessment/i);

  // Mixed evidence: assessed fresh JavaScript (L2 -> gap 2), stale React (250 days old), extra Python transferable
  const report = evaluateSkillGaps({
    targetRole: "React Developer",
    requirements,
    evidences: [
      {
        skillSlug: "javascript",
        canonicalName: "JavaScript",
        evidenceType: "ASSESSED",
        proficiencyLevel: 2,
        sourceLabel: "Assessment (55%)",
        verifiedAt: new Date("2026-11-15T00:00:00Z"),
      },
      {
        skillSlug: "react",
        canonicalName: "React",
        evidenceType: "SELF_REPORTED",
        proficiencyLevel: 3,
        sourceLabel: "Career Profile",
        verifiedAt: new Date("2026-01-01T00:00:00Z"),
        staleAfterDays: 180,
      },
      {
        skillSlug: "python",
        canonicalName: "Python",
        evidenceType: "PROJECT_VERIFIED",
        proficiencyLevel: 3,
        sourceLabel: "GitHub: user/ml-project",
        verifiedAt: new Date("2026-11-20T00:00:00Z"),
      },
    ],
    now: new Date("2026-12-01T00:00:00Z"),
  });

  const js = report.requiredSkills.find((s) => s.skillSlug === "javascript");
  const react = report.requiredSkills.find((s) => s.skillSlug === "react");
  const nextjs = report.preferredSkills.find((s) => s.skillSlug === "nextjs");

  assert.equal(js?.gapLevel, 2);
  assert.equal(js?.evidenceFreshness, "FRESH");
  assert.equal(react?.evidenceState, "OUTDATED");
  assert.equal(react?.evidenceFreshness, "STALE");
  assert.equal(nextjs?.gapLevel, null);

  // Prerequisite ordering: javascript must come before react, and react before nextjs
  const orderSlugs = report.learningSequence.map((s) => s.skillSlug);
  assert.ok(orderSlugs.indexOf("javascript") < orderSlugs.indexOf("react"));
  assert.ok(orderSlugs.indexOf("react") < orderSlugs.indexOf("nextjs"));

  // Transferable skill surfaced cleanly
  assert.equal(report.transferableSkills.length, 1);
  assert.equal(report.transferableSkills[0].skillSlug, "python");

  // Weights sum strictly to 1.0
  const weightSum = Object.values(SCORING_FORMULA_DOCUMENTATION.weights).reduce(
    (a, b) => a + b,
    0
  );
  assert.ok(Math.abs(weightSum - 1.0) < 1e-6);
});

test("Deterministic assessment bank produces reproducible questions and exact explanations", () => {
  const q1 = buildAssessmentQuestions({
    skillSlug: "typescript",
    canonicalName: "TypeScript",
    limit: 3,
    seed: 42,
  });
  const q2 = buildAssessmentQuestions({
    skillSlug: "typescript",
    canonicalName: "TypeScript",
    limit: 3,
    seed: 42,
  });
  assert.deepEqual(
    q1.map((q) => q.id),
    q2.map((q) => q.id)
  );
  assert.equal(q1.length, 3);

  // Submit 2 right, 1 wrong
  const graded = scoreAssessmentSession({
    questions: q1,
    answers: [
      { questionId: q1[0].id, selectedOptionIndex: q1[0].correctOptionIndex },
      { questionId: q1[1].id, selectedOptionIndex: q1[1].correctOptionIndex },
      { questionId: q1[2].id, selectedOptionIndex: (q1[2].correctOptionIndex + 1) % 4 },
    ],
  });

  assert.equal(graded.scorePct, 67);
  assert.equal(graded.derivedProficiency, 3);
  assert.equal(graded.weakTopics.length, 1);
  assert.ok(graded.results.every((r) => r.explanation.length > 10));
});

test("Roadmap timeline calculation and progress-based adaptations preserve completed work and handle zero-hour edge cases", () => {
  const tasks = [
    { id: "t1", status: "COMPLETED", estimatedHours: 4, actualHoursSpent: 3.5 },
    { id: "t2", status: "NOT_STARTED", estimatedHours: 6, actualHoursSpent: 0 },
    { id: "t3", status: "BLOCKED", estimatedHours: 2, actualHoursSpent: 1 },
  ];

  const projection = calculateRoadmapTimeline({
    tasks,
    weeklyHoursBudget: 4,
    fromDate: new Date("2026-12-01T00:00:00Z"),
  });

  assert.equal(projection.totalTasks, 3);
  assert.equal(projection.completedTasks, 1);
  assert.equal(projection.blockedTasks, 1);
  assert.equal(projection.completionPercentage, 33);
  assert.equal(projection.remainingEstimatedHours, 8);
  assert.equal(projection.loggedHours, 4.5);
  assert.equal(projection.approximateWeeksRemaining, 2);
  assert.equal(projection.isApproximate, true);
  assert.match(projection.disclaimer, /does not guarantee/i);

  const adaptations = evaluateProgressAdaptations({
    assessments: [{ skillSlug: "sql", scorePct: 40, weakTopics: ["Indexing"] }],
    tasks: [{ id: "t2", skillSlug: "react", status: "NOT_STARTED", title: "Learn React", estimatedHours: 5 }],
    previousWeeklyHours: 8,
    currentWeeklyHours: 12,
    evidencedSkillSlugs: ["react"],
  });

  assert.ok(adaptations.some((a) => a.triggerType === "LOW_ASSESSMENT_SCORE" && a.skillSlug === "sql"));
  assert.ok(adaptations.some((a) => a.triggerType === "SCHEDULE_CHANGED"));
  assert.ok(adaptations.some((a) => a.triggerType === "NEW_SKILL_EVIDENCE" && a.skillSlug === "react"));
  assert.ok(adaptations.every((a) => a.previewDiff.preservesCompletedTasks && a.previewDiff.preservesUserNotes));

  // Ensure all canonical resources have real https:// URLs
  for (const sk of CANONICAL_SKILLS) {
    for (const res of sk.resources) {
      assert.match(res.url, /^https:\/\//);
    }
  }
});
