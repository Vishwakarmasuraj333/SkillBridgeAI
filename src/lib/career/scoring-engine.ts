import type {
  RoleRequirementSpec,
  SkillCategory,
  VerifiedResourceLink,
} from "./skill-catalog";

export const PROFICIENCY_SCALE = [
  { level: 0, label: "No evidence available", description: "Unknown — skill has not been reported or assessed yet." },
  { level: 1, label: "Beginner", description: "Basic familiarity with core syntax or concepts." },
  { level: 2, label: "Developing", description: "Can build small guided tasks with documentation reference." },
  { level: 3, label: "Intermediate", description: "Can implement production features independently and debug issues." },
  { level: 4, label: "Advanced", description: "Designs resilient architectures, optimizes bottlenecks, and mentors others." },
  { level: 5, label: "Expert", description: "Deep systems authority across edge cases, scale, and security trade-offs." },
] as const;

export const SCORING_FORMULA_DOCUMENTATION = {
  version: "1.0.0",
  disclaimer:
    "Deterministic heuristic prioritization to order study plans. It is NOT a hiring probability or validated psychometric benchmark.",
  gapFormula: "gap = evidenceState === 'MISSING' ? null : max(0, requiredProficiency - effectiveProficiency)",
  weights: {
    importance: 0.35,
    proficiencyGap: 0.3,
    prerequisiteUnblock: 0.2,
    evidenceConfidenceNeed: 0.1,
    goalAlignment: 0.05,
  },
  confidenceByEvidenceState: {
    MISSING: 0,
    OUTDATED: 0.35,
    SELF_REPORTED: 0.5,
    RESUME_APPROVED: 0.6,
    DOCUMENT_APPROVED: 0.65,
    ASSESSED: 0.88,
    PROJECT_VERIFIED: 0.92,
  },
} as const;

export type SkillEvidenceState =
  | "MISSING"
  | "SELF_REPORTED"
  | "RESUME_APPROVED"
  | "DOCUMENT_APPROVED"
  | "ASSESSED"
  | "PROJECT_VERIFIED"
  | "OUTDATED";

export interface SkillEvidenceInput {
  skillSlug: string;
  canonicalName: string;
  category?: SkillCategory;
  evidenceType:
    | "SELF_REPORTED"
    | "ASSESSED"
    | "PROJECT_VERIFIED"
    | "RESUME_APPROVED"
    | "DOCUMENT_APPROVED"
    | "GITHUB_VERIFIED";
  proficiencyLevel: number; // 1..5
  confidence?: number;
  sourceLabel: string;
  sourceId?: string;
  verifiedAt: Date | string;
  staleAfterDays?: number;
}

export interface EvaluatedSkillGapRecord {
  skillSlug: string;
  canonicalName: string;
  category: SkillCategory;
  importance: "REQUIRED" | "PREFERRED";
  requiredProficiency: number;
  currentProficiency: number; // 0 = unknown / no evidence
  currentProficiencyLabel: string;
  evidenceState: SkillEvidenceState;
  evidenceSources: string[];
  evidenceFreshness: "FRESH" | "STALE" | "NONE";
  lastVerifiedAt: string | null;
  gapLevel: number | null; // null when state is MISSING ("Needs assessment")
  matchClassification: "MATCHED" | "PARTIAL" | "NEEDS_ASSESSMENT" | "MISSING";
  statusDisplay: string;
  prerequisiteSlugs: string[];
  unmetPrerequisites: string[];
  priorityScore: number; // 0..100 heuristic priority
  priorityBand: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "MET";
  priorityExplanation: string;
  recommendedLearningOutcome: string;
  validationMethod: string;
  rationale: string;
  resources: VerifiedResourceLink[];
}

export interface SkillGapAnalysisReport {
  schemaVersion: string;
  targetRole: string;
  formulaDocumentation: typeof SCORING_FORMULA_DOCUMENTATION;
  assessedOrEvidencedCount: number;
  missingCount: number;
  outdatedCount: number;
  matchedRequiredCount: number;
  totalRequiredCount: number;
  overallReadinessNote: string;
  requiredSkills: EvaluatedSkillGapRecord[];
  preferredSkills: EvaluatedSkillGapRecord[];
  learningSequence: Array<{
    step: number;
    skillSlug: string;
    canonicalName: string;
    priorityScore: number;
    prerequisiteSlugs: string[];
  }>;
  transferableSkills: Array<{
    skillSlug: string;
    canonicalName: string;
    currentProficiency: number;
    source: string;
  }>;
}

function getProficiencyLabel(level: number): string {
  return PROFICIENCY_SCALE.find((s) => s.level === level)?.label ?? "No evidence available";
}

function isEvidenceStale(verifiedAt: Date | string, staleAfterDays: number, now: Date): boolean {
  const dt = verifiedAt instanceof Date ? verifiedAt : new Date(verifiedAt);
  if (Number.isNaN(dt.getTime())) return false;
  const ageDays = (now.getTime() - dt.getTime()) / (1000 * 60 * 60 * 24);
  return ageDays > staleAfterDays;
}

const EVIDENCE_RANK: Record<SkillEvidenceInput["evidenceType"], number> = {
  PROJECT_VERIFIED: 6,
  GITHUB_VERIFIED: 6,
  ASSESSED: 5,
  DOCUMENT_APPROVED: 4,
  RESUME_APPROVED: 3,
  SELF_REPORTED: 2,
};

function mapEvidenceTypeToState(type: SkillEvidenceInput["evidenceType"]): SkillEvidenceState {
  if (type === "GITHUB_VERIFIED" || type === "PROJECT_VERIFIED") return "PROJECT_VERIFIED";
  return type;
}

/**
 * Deterministic Skill Gap Comparison & Priority Engine.
 * Never fabricates missing abilities and separates priority heuristics from proficiency.
 */
export function evaluateSkillGaps(params: {
  targetRole: string;
  requirements: Array<
    RoleRequirementSpec & {
      canonicalName: string;
      category: SkillCategory;
      prerequisiteSlugs: string[];
      resources: VerifiedResourceLink[];
    }
  >;
  evidences: SkillEvidenceInput[];
  careerGoalsText?: string | null;
  defaultStaleDays?: number;
  now?: Date;
}): SkillGapAnalysisReport {
  const now = params.now ?? new Date();
  const staleDaysDefault = params.defaultStaleDays ?? 180;
  const goalLower = (params.careerGoalsText || "").toLowerCase();

  // Group user evidence by canonical skill slug
  const evidenceBySlug = new Map<string, SkillEvidenceInput[]>();
  for (const ev of params.evidences) {
    const list = evidenceBySlug.get(ev.skillSlug) ?? [];
    list.push(ev);
    evidenceBySlug.set(ev.skillSlug, list);
  }

  // Count how many required/preferred skills list each skill as a prerequisite
  const downstreamDependentCount = new Map<string, number>();
  const targetSlugSet = new Set(params.requirements.map((r) => r.skillSlug));
  for (const req of params.requirements) {
    for (const prereq of req.prerequisiteSlugs) {
      downstreamDependentCount.set(prereq, (downstreamDependentCount.get(prereq) ?? 0) + 1);
    }
  }
  const maxDownstream = Math.max(1, ...Array.from(downstreamDependentCount.values(), (v) => v));

  // Preliminary evaluation for prerequisite readiness lookup
  const currentProfBySlug = new Map<string, number>();
  const evaluatedRecords: EvaluatedSkillGapRecord[] = [];

  for (const req of params.requirements) {
    const evList = evidenceBySlug.get(req.skillSlug) ?? [];
    let bestEvidence: SkillEvidenceInput | null = null;
    let allStale = evList.length > 0;

    for (const ev of evList) {
      const stale = isEvidenceStale(ev.verifiedAt, ev.staleAfterDays ?? staleDaysDefault, now);
      if (!stale) allStale = false;
      if (
        !bestEvidence ||
        EVIDENCE_RANK[ev.evidenceType] > EVIDENCE_RANK[bestEvidence.evidenceType] ||
        (EVIDENCE_RANK[ev.evidenceType] === EVIDENCE_RANK[bestEvidence.evidenceType] &&
          ev.proficiencyLevel > bestEvidence.proficiencyLevel)
      ) {
        bestEvidence = ev;
      }
    }

    let evidenceState: SkillEvidenceState = "MISSING";
    let currentProficiency = 0;
    let evidenceFreshness: "FRESH" | "STALE" | "NONE" = "NONE";
    let lastVerifiedAt: string | null = null;
    let confidence = 0;

    if (bestEvidence) {
      currentProficiency = Math.max(1, Math.min(5, Math.round(bestEvidence.proficiencyLevel)));
      lastVerifiedAt = new Date(bestEvidence.verifiedAt).toISOString();
      if (allStale) {
        evidenceState = "OUTDATED";
        evidenceFreshness = "STALE";
        confidence = SCORING_FORMULA_DOCUMENTATION.confidenceByEvidenceState.OUTDATED;
      } else {
        evidenceState = mapEvidenceTypeToState(bestEvidence.evidenceType);
        evidenceFreshness = "FRESH";
        confidence =
          bestEvidence.confidence ??
          SCORING_FORMULA_DOCUMENTATION.confidenceByEvidenceState[evidenceState];
      }
    }

    currentProfBySlug.set(req.skillSlug, currentProficiency);

    const gapLevel =
      evidenceState === "MISSING"
        ? null
        : Math.max(0, req.targetProficiency - currentProficiency);

    const matchClassification: EvaluatedSkillGapRecord["matchClassification"] =
      evidenceState === "MISSING"
        ? "NEEDS_ASSESSMENT"
        : gapLevel === 0
        ? "MATCHED"
        : "PARTIAL";

    const statusDisplay =
      evidenceState === "MISSING"
        ? "Needs assessment (no evidence yet)"
        : evidenceState === "OUTDATED"
        ? "Outdated evidence — reassess"
        : gapLevel === 0
        ? "Target proficiency evidenced"
        : `Gap of ${gapLevel} level(s)`;

    const downstreamHits = downstreamDependentCount.get(req.skillSlug) ?? 0;
    const w = SCORING_FORMULA_DOCUMENTATION.weights;
    const impFactor = req.importance === "REQUIRED" ? 1.0 : 0.55;
    const gapFactor =
      gapLevel === null ? req.targetProficiency / 5 : gapLevel / 5;
    const prereqFactor = downstreamHits / maxDownstream;
    const confNeedFactor = 1 - confidence;
    const goalMatched =
      goalLower.includes(req.canonicalName.toLowerCase()) ||
      goalLower.includes(req.skillSlug.replace(/-/g, " "));
    const goalFactor = goalMatched ? 1.0 : 0.0;

    const rawPriority =
      impFactor * w.importance +
      gapFactor * w.proficiencyGap +
      prereqFactor * w.prerequisiteUnblock +
      confNeedFactor * w.evidenceConfidenceNeed +
      goalFactor * w.goalAlignment;

    const priorityScore =
      gapLevel === 0 && (evidenceState === "ASSESSED" || evidenceState === "PROJECT_VERIFIED")
        ? Math.round((rawPriority * 0.25) * 100)
        : Math.min(100, Math.max(0, Math.round(rawPriority * 100)));

    const priorityBand: EvaluatedSkillGapRecord["priorityBand"] =
      gapLevel === 0 && (evidenceState === "ASSESSED" || evidenceState === "PROJECT_VERIFIED")
        ? "MET"
        : priorityScore >= 75
        ? "CRITICAL"
        : priorityScore >= 55
        ? "HIGH"
        : priorityScore >= 35
        ? "MEDIUM"
        : "LOW";

    const explanationParts = [
      `${req.importance.toLowerCase()} for ${params.targetRole}`,
      gapLevel === null
        ? "no verified evidence yet (Needs assessment)"
        : gapLevel > 0
        ? `proficiency gap ${gapLevel} (${currentProficiency}/${req.targetProficiency})`
        : "proficiency meets target",
    ];
    if (downstreamHits > 0) {
      explanationParts.push(`unlocks ${downstreamHits} downstream skill(s)`);
    }
    if (evidenceState === "OUTDATED") {
      explanationParts.push("prior evidence is stale");
    }

    evaluatedRecords.push({
      skillSlug: req.skillSlug,
      canonicalName: req.canonicalName,
      category: req.category,
      importance: req.importance,
      requiredProficiency: req.targetProficiency,
      currentProficiency,
      currentProficiencyLabel: getProficiencyLabel(currentProficiency),
      evidenceState,
      evidenceSources: Array.from(new Set(evList.map((e) => e.sourceLabel))),
      evidenceFreshness,
      lastVerifiedAt,
      gapLevel,
      matchClassification,
      statusDisplay,
      prerequisiteSlugs: req.prerequisiteSlugs,
      unmetPrerequisites: [],
      priorityScore,
      priorityBand,
      priorityExplanation: explanationParts.join("; "),
      recommendedLearningOutcome: `Demonstrate level ${req.targetProficiency}/5 (${getProficiencyLabel(req.targetProficiency)}) in ${req.canonicalName}.`,
      validationMethod:
        req.category === "SECURITY" || req.category === "DEVOPS"
          ? "Scenario assessment + reproducible repository configuration review"
          : "Skill assessment quiz + tested project artifact",
      rationale: req.rationale,
      resources: req.resources,
    });
  }

  // Resolve unmet prerequisites from evaluated current proficiencies
  for (const record of evaluatedRecords) {
    record.unmetPrerequisites = record.prerequisiteSlugs.filter((prereq) => {
      const lvl = currentProfBySlug.get(prereq) ?? 0;
      return lvl < 2;
    });
  }

  // Deterministic topological sort (Kahn's algorithm) ordering prerequisites before dependents
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const bySlug = new Map(evaluatedRecords.map((r) => [r.skillSlug, r]));

  for (const rec of evaluatedRecords) {
    inDegree.set(rec.skillSlug, 0);
    adj.set(rec.skillSlug, []);
  }

  for (const rec of evaluatedRecords) {
    for (const prereq of rec.prerequisiteSlugs) {
      if (bySlug.has(prereq) && prereq !== rec.skillSlug) {
        adj.get(prereq)!.push(rec.skillSlug);
        inDegree.set(rec.skillSlug, (inDegree.get(rec.skillSlug) ?? 0) + 1);
      }
    }
  }

  const queue: EvaluatedSkillGapRecord[] = evaluatedRecords
    .filter((r) => (inDegree.get(r.skillSlug) ?? 0) === 0)
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const orderedSlugs: string[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current.skillSlug)) continue;
    visited.add(current.skillSlug);
    orderedSlugs.push(current.skillSlug);

    for (const neighbor of adj.get(current.skillSlug) ?? []) {
      const nextDeg = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, nextDeg);
      if (nextDeg <= 0 && !visited.has(neighbor)) {
        const node = bySlug.get(neighbor);
        if (node) {
          queue.push(node);
          queue.sort((a, b) => b.priorityScore - a.priorityScore);
        }
      }
    }
  }

  // Fallback if a custom role declared cyclic dependencies
  for (const rec of evaluatedRecords) {
    if (!visited.has(rec.skillSlug)) {
      orderedSlugs.push(rec.skillSlug);
    }
  }

  const learningSequence = orderedSlugs
    .map((slug) => bySlug.get(slug)!)
    .filter((r) => r.priorityBand !== "MET")
    .map((r, idx) => ({
      step: idx + 1,
      skillSlug: r.skillSlug,
      canonicalName: r.canonicalName,
      priorityScore: r.priorityScore,
      prerequisiteSlugs: r.prerequisiteSlugs,
    }));

  // Identify transferable skills evidenced outside the role requirements
  const transferableSkills: SkillGapAnalysisReport["transferableSkills"] = [];
  for (const ev of params.evidences) {
    if (!targetSlugSet.has(ev.skillSlug) && ev.proficiencyLevel >= 2) {
      if (!transferableSkills.some((t) => t.skillSlug === ev.skillSlug)) {
        transferableSkills.push({
          skillSlug: ev.skillSlug,
          canonicalName: ev.canonicalName,
          currentProficiency: ev.proficiencyLevel,
          source: ev.sourceLabel,
        });
      }
    }
  }

  const requiredSkills = evaluatedRecords
    .filter((r) => r.importance === "REQUIRED")
    .sort((a, b) => b.priorityScore - a.priorityScore);
  const preferredSkills = evaluatedRecords
    .filter((r) => r.importance === "PREFERRED")
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const missingCount = evaluatedRecords.filter((r) => r.evidenceState === "MISSING").length;
  const outdatedCount = evaluatedRecords.filter((r) => r.evidenceState === "OUTDATED").length;
  const matchedRequiredCount = requiredSkills.filter((r) => r.gapLevel === 0).length;

  const overallReadinessNote =
    evaluatedRecords.length === 0
      ? "No role skill requirements selected."
      : missingCount === evaluatedRecords.length
      ? "No skill evidence recorded yet. Add self-reported skills, complete a baseline assessment, or opt-in an approved resume/document."
      : `${matchedRequiredCount} of ${requiredSkills.length} required skills meet target proficiency; ${missingCount} skill(s) need assessment before scoring exact gaps.`;

  return {
    schemaVersion: "1.0.0",
    targetRole: params.targetRole,
    formulaDocumentation: SCORING_FORMULA_DOCUMENTATION,
    assessedOrEvidencedCount: evaluatedRecords.length - missingCount,
    missingCount,
    outdatedCount,
    matchedRequiredCount,
    totalRequiredCount: requiredSkills.length,
    overallReadinessNote,
    requiredSkills,
    preferredSkills,
    learningSequence,
    transferableSkills,
  };
}
