export const GITHUB_RUBRIC_VERSION = "2.0.0";

export type CanonicalFindingSeverity =
  | "CRITICAL"
  | "HIGH"
  | "MEDIUM"
  | "LOW"
  | "INFO"
  | "POSITIVE";

export type LegacyOrCanonicalSeverity = CanonicalFindingSeverity | "WARNING";

export type FindingSource =
  | "DETERMINISTIC"
  | "GITHUB_API"
  | "TEST_EXECUTION"
  | "AI_SUMMARY"
  | "HUMAN_REVIEW";

export type FindingConfidence = "HIGH" | "MEDIUM" | "LOW";

export type FindingReviewStatus =
  | "OPEN"
  | "CONFIRMED"
  | "FALSE_POSITIVE"
  | "RESOLVED";

export type RubricDimensionKey =
  | "documentation"
  | "engineering"
  | "testing"
  | "security"
  | "structure";

export interface RubricDimensionDefinition {
  key: RubricDimensionKey;
  label: string;
  weight: number;
  weightPct: number;
  description: string;
  evidenceCriteria: string[];
  limitations: string;
}

export const RUBRIC_DIMENSIONS: Record<RubricDimensionKey, RubricDimensionDefinition> = {
  documentation: {
    key: "documentation",
    label: "Documentation",
    weight: 0.22,
    weightPct: 22,
    description:
      "Evaluates presence and depth of README, installation instructions, environment variable docs, API docs, and open-source license.",
    evidenceCriteria: [
      "README file present (+35 pts)",
      "README substance >= 120 words (+20 pts) or >= 40 words (+10 pts)",
      "Installation / setup instructions detected (+15 pts)",
      "Environment variable documentation detected (+15 pts)",
      "LICENSE file present (+15 pts; missing LICENSE is informational, never a security vulnerability)",
    ],
    limitations:
      "A README file presence or word count does not guarantee documentation accuracy or completeness.",
  },
  engineering: {
    key: "engineering",
    label: "Engineering & CI",
    weight: 0.25,
    weightPct: 25,
    description:
      "Evaluates CI/CD workflow definitions, linting/formatting config, static typing, containerization, and schema migrations.",
    evidenceCriteria: [
      "GitHub Actions workflows detected (+35 pts)",
      "Linting/formatting configuration detected (+25 pts)",
      "TypeScript configuration or typed codebase baseline (+15 pts, +10 pts non-TS baseline)",
      "Docker / container configuration detected (+15 pts)",
      "Database migrations / Alembic detected (+10 pts)",
    ],
    limitations:
      "A CI workflow file indicates automation configuration only; it does not prove builds pass unless verified via Actions run status.",
  },
  testing: {
    key: "testing",
    label: "Testing Presence",
    weight: 0.2,
    weightPct: 20,
    description:
      "Measures presence of automated test files matching standard framework conventions.",
    evidenceCriteria: [
      "5 or more test files detected (90 pts)",
      "2–4 test files detected (70 pts)",
      "1 test file detected (45 pts)",
      "0 test files detected (10 pts baseline)",
      "Verified CI test execution bonus (+10 pts when latest verified Actions run succeeded)",
    ],
    limitations:
      "Detected test files indicate test presence only, not execution pass rate or code coverage unless measured by CI reports.",
  },
  security: {
    key: "security",
    label: "Security Hygiene",
    weight: 0.23,
    weightPct: 23,
    description:
      "Deterministic static inspection for potential secrets, committed .env files, and security policy presence.",
    evidenceCriteria: [
      "Starts at 100 pts; -35 pts per CRITICAL secret/env finding",
      "-20 pts per HIGH finding; -15 pts per MEDIUM/WARNING finding; -5 pts per LOW finding",
      "-5 pts if SECURITY.md is absent",
      "False-positive findings reviewed by a human are excluded from active penalties",
    ],
    limitations:
      "Inspects bounded priority files statically without executing code; absence of findings is not a formal security audit.",
  },
  structure: {
    key: "structure",
    label: "Structure",
    weight: 0.1,
    weightPct: 10,
    description:
      "Evaluates modular directory organization, source file count, and dependency manifest hygiene.",
    evidenceCriteria: [
      ">= 5 source files (+40 pts) or < 5 (+20 pts)",
      ">= 2 directories (+30 pts) or < 2 (+15 pts)",
      "Parsed dependency manifests (+30 pts) or none (+15 pts)",
    ],
    limitations:
      "Generated and ignored folders (node_modules, .next, dist, build, .venv) are excluded from applicable source counts.",
  },
};

export interface RubricInput {
  readmePresent: boolean;
  readmeWordCount: number;
  hasInstallation: boolean;
  hasEnvDocs: boolean;
  hasApiDocs: boolean;
  hasLicense: boolean;
  ciWorkflowCount: number;
  hasLintConfig: boolean;
  hasTypeScript: boolean;
  hasDocker: boolean;
  hasMigrations: boolean;
  testFileCount: number;
  verifiedCiPassed: boolean;
  activeSecurityCounts: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  hasSecurityPolicy: boolean;
  applicableFileCount: number;
  directoryCount: number;
  dependencyCount: number;
}

export interface RubricDimensionScore {
  dimension: RubricDimensionKey;
  label: string;
  score: number;
  weightPct: number;
  assessed: boolean;
  evidence: string[];
  limitations: string;
}

export interface RubricEvaluation {
  rubricVersion: string;
  overallScore: number;
  categoryScores: Record<RubricDimensionKey, number>;
  dimensions: RubricDimensionScore[];
  methodologySummary: string;
}

export function normalizeFindingSeverity(raw: string | null | undefined): CanonicalFindingSeverity {
  const upper = (raw || "INFO").toUpperCase();
  if (upper === "CRITICAL") return "CRITICAL";
  if (upper === "HIGH") return "HIGH";
  if (upper === "WARNING" || upper === "MEDIUM") return "MEDIUM";
  if (upper === "LOW") return "LOW";
  if (upper === "POSITIVE") return "POSITIVE";
  return "INFO";
}

export function evaluateDeterministicRubric(input: RubricInput): RubricEvaluation {
  const docEvidence: string[] = [];
  if (input.readmePresent) {
    docEvidence.push(`README detected (${input.readmeWordCount} words).`);
  } else {
    docEvidence.push("No README detected at repository root.");
  }
  if (input.hasInstallation) docEvidence.push("Installation/setup instructions found in README.");
  if (input.hasEnvDocs) docEvidence.push("Environment variable guidance found in README.");
  if (input.hasApiDocs) docEvidence.push("API or endpoint documentation references found.");
  if (input.hasLicense) {
    docEvidence.push("License file detected.");
  } else {
    docEvidence.push("No LICENSE file detected (informational only; not a security vulnerability).");
  }

  const documentationScore = Math.min(
    100,
    (input.readmePresent ? 35 : 0) +
      (input.readmeWordCount >= 120 ? 20 : input.readmeWordCount >= 40 ? 10 : 0) +
      (input.hasInstallation ? 15 : 0) +
      (input.hasEnvDocs ? 15 : 0) +
      (input.hasLicense ? 15 : 0)
  );

  const engEvidence: string[] = [];
  if (input.ciWorkflowCount > 0) {
    engEvidence.push(`${input.ciWorkflowCount} CI workflow file(s) found.`);
  } else {
    engEvidence.push("No GitHub Actions workflow files detected.");
  }
  if (input.hasLintConfig) engEvidence.push("Lint/formatter configuration detected.");
  engEvidence.push(
    input.hasTypeScript
      ? "TypeScript configuration (tsconfig.json) detected."
      : "Standard non-TypeScript baseline applied."
  );
  if (input.hasDocker) engEvidence.push("Containerization files (Dockerfile/compose) detected.");
  if (input.hasMigrations) engEvidence.push("Database migrations directory detected.");

  const engineeringScore = Math.min(
    100,
    (input.ciWorkflowCount > 0 ? 35 : 0) +
      (input.hasLintConfig ? 25 : 0) +
      (input.hasTypeScript ? 15 : 10) +
      (input.hasDocker ? 15 : 0) +
      (input.hasMigrations ? 10 : 0)
  );

  const testEvidence: string[] = [];
  if (input.testFileCount > 0) {
    testEvidence.push(`${input.testFileCount} test file(s) matched naming conventions.`);
  } else {
    testEvidence.push("No automated test files detected.");
  }
  if (input.verifiedCiPassed) {
    testEvidence.push("Latest GitHub Actions workflow run concluded with success.");
  } else {
    testEvidence.push("Test execution not verified from GitHub Actions artifacts/runs.");
  }

  const baseTestScore =
    input.testFileCount >= 5
      ? 90
      : input.testFileCount >= 2
      ? 70
      : input.testFileCount === 1
      ? 45
      : 10;
  const testingScore = Math.min(100, baseTestScore + (input.verifiedCiPassed && input.testFileCount > 0 ? 10 : 0));

  const secEvidence: string[] = [];
  const { critical, high, medium, low } = input.activeSecurityCounts;
  if (critical + high + medium + low === 0) {
    secEvidence.push("No active credential or committed .env findings in inspected files.");
  } else {
    secEvidence.push(
      `Active security findings: ${critical} Critical, ${high} High, ${medium} Medium, ${low} Low.`
    );
  }
  secEvidence.push(
    input.hasSecurityPolicy
      ? "SECURITY.md policy present."
      : "SECURITY.md policy absent (-5 pts)."
  );

  const securityScore = Math.max(
    0,
    100 -
      critical * 35 -
      high * 20 -
      medium * 15 -
      low * 5 -
      (input.hasSecurityPolicy ? 0 : 5)
  );

  const structEvidence: string[] = [
    `${input.applicableFileCount} applicable source/config files indexed.`,
    `${input.directoryCount} directory entries indexed.`,
    `${input.dependencyCount} declared dependencies parsed from manifests.`,
  ];

  const structureScore = Math.min(
    100,
    (input.applicableFileCount >= 5 ? 40 : 20) +
      (input.directoryCount >= 2 ? 30 : 15) +
      (input.dependencyCount > 0 ? 30 : 15)
  );

  const overallScore = Math.round(
    documentationScore * RUBRIC_DIMENSIONS.documentation.weight +
      engineeringScore * RUBRIC_DIMENSIONS.engineering.weight +
      testingScore * RUBRIC_DIMENSIONS.testing.weight +
      securityScore * RUBRIC_DIMENSIONS.security.weight +
      structureScore * RUBRIC_DIMENSIONS.structure.weight
  );

  const categoryScores: Record<RubricDimensionKey, number> = {
    documentation: documentationScore,
    engineering: engineeringScore,
    testing: testingScore,
    security: securityScore,
    structure: structureScore,
  };

  const dimensions: RubricDimensionScore[] = [
    {
      dimension: "documentation",
      label: RUBRIC_DIMENSIONS.documentation.label,
      score: documentationScore,
      weightPct: RUBRIC_DIMENSIONS.documentation.weightPct,
      assessed: true,
      evidence: docEvidence,
      limitations: RUBRIC_DIMENSIONS.documentation.limitations,
    },
    {
      dimension: "engineering",
      label: RUBRIC_DIMENSIONS.engineering.label,
      score: engineeringScore,
      weightPct: RUBRIC_DIMENSIONS.engineering.weightPct,
      assessed: true,
      evidence: engEvidence,
      limitations: RUBRIC_DIMENSIONS.engineering.limitations,
    },
    {
      dimension: "testing",
      label: RUBRIC_DIMENSIONS.testing.label,
      score: testingScore,
      weightPct: RUBRIC_DIMENSIONS.testing.weightPct,
      assessed: true,
      evidence: testEvidence,
      limitations: RUBRIC_DIMENSIONS.testing.limitations,
    },
    {
      dimension: "security",
      label: RUBRIC_DIMENSIONS.security.label,
      score: securityScore,
      weightPct: RUBRIC_DIMENSIONS.security.weightPct,
      assessed: true,
      evidence: secEvidence,
      limitations: RUBRIC_DIMENSIONS.security.limitations,
    },
    {
      dimension: "structure",
      label: RUBRIC_DIMENSIONS.structure.label,
      score: structureScore,
      weightPct: RUBRIC_DIMENSIONS.structure.weightPct,
      assessed: true,
      evidence: structEvidence,
      limitations: RUBRIC_DIMENSIONS.structure.limitations,
    },
  ];

  return {
    rubricVersion: GITHUB_RUBRIC_VERSION,
    overallScore,
    categoryScores,
    dimensions,
    methodologySummary: `Weighted deterministic rubric v${GITHUB_RUBRIC_VERSION}: Documentation (22%), Engineering & CI (25%), Testing Presence (20%), Security Hygiene (23%), Structure (10%). Deterministic evidence is never overridden by AI summaries. Not an official GitHub rating.`,
  };
}
