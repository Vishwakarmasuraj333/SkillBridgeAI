import { generateGitHubReviewAI } from "@/lib/ai";
import { parseGitHubRepoUrl } from "./url-parser";
import { redactSecretsInText, scanFileForSecrets } from "./secret-scanner";

const GITHUB_API_BASE = "https://api.github.com";
const REQUEST_TIMEOUT_MS = 10000;
const MAX_INSPECTED_FILES = 20;
const MAX_FILE_BYTES = 80 * 1024;

export interface GitHubFindingInput {
  category: "SECURITY" | "ENGINEERING" | "DOCUMENTATION" | "DEPENDENCIES" | "TESTING";
  severity: "CRITICAL" | "WARNING" | "INFO" | "POSITIVE";
  title: string;
  description: string;
  filePath?: string;
  lineNumber?: number;
  remediation?: string;
}

export interface GitHubScanResult {
  owner: string;
  repo: string;
  repoUrl: string;
  defaultBranch: string;
  visibility: string;
  primaryLanguage: string | null;
  languages: Record<string, number>;
  stars: number;
  forks: number;
  openIssues: number;
  license: string | null;
  overallScore: number;
  categoryScores: {
    documentation: number;
    engineering: number;
    testing: number;
    security: number;
    structure: number;
  };
  codebaseMetrics: {
    totalFiles: number;
    totalDirectories: number;
    testFileCount: number;
    ciWorkflowCount: number;
    todoCount: number;
    fileExtensions: Record<string, number>;
    dependencies: string[];
    frameworksDetected: string[];
    hasReadme: boolean;
    hasLicense: boolean;
    hasDocker: boolean;
    hasLintConfig: boolean;
    hasTypeScript: boolean;
    hasMigrations: boolean;
    scoreMethodology: string;
  };
  readmeReview: {
    present: boolean;
    wordCount: number;
    hasInstallation: boolean;
    hasEnvDocs: boolean;
    hasApiDocs: boolean;
    hasScreenshotsOrDemo: boolean;
    hasContributing: boolean;
    hasSecurityPolicy: boolean;
  };
  skillEvidence: Array<{
    skill: string;
    evidenceFiles: string[];
  }>;
  summary: string;
  architectureNotes: string;
  interviewQuestions: string[];
  aiModel: string | null;
  findings: GitHubFindingInput[];
}

function getGitHubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillBridge-AI-Repo-Analyzer/2.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchGitHubJson<T>(apiPath: string): Promise<T> {
  const res = await fetch(`${GITHUB_API_BASE}${apiPath}`, {
    headers: getGitHubHeaders(),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });

  if (res.status === 404) {
    throw new Error("Repository or resource not found (or it is private and requires GitHub authorization).");
  }
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get("x-ratelimit-remaining");
    if (remaining === "0") {
      throw new Error(
        "GitHub API rate limit exceeded. Configure GITHUB_TOKEN in .env to increase hourly rate limits."
      );
    }
    throw new Error(`GitHub API access denied (${res.status}).`);
  }
  if (!res.ok) {
    throw new Error(`GitHub API request failed with status ${res.status}.`);
  }
  return (await res.json()) as T;
}

async function fetchGitHubFileText(
  owner: string,
  repo: string,
  filePath: string
): Promise<string | null> {
  try {
    const encodedPath = filePath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const data = await fetchGitHubJson<{
      size?: number;
      encoding?: string;
      content?: string;
    }>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`);

    if (!data.content || (data.size && data.size > MAX_FILE_BYTES)) {
      return null;
    }
    if (data.encoding === "base64") {
      return Buffer.from(data.content, "base64").toString("utf-8");
    }
    return data.content;
  } catch {
    return null;
  }
}

export async function validateGitHubRepository(rawUrl: string) {
  const { owner, repo, canonicalUrl } = parseGitHubRepoUrl(rawUrl);
  const repoMeta = await fetchGitHubJson<{
    full_name: string;
    description: string | null;
    private: boolean;
    default_branch: string;
    language: string | null;
    stargazers_count: number;
    forks_count: number;
    open_issues_count: number;
    license: { spdx_id?: string; name?: string } | null;
    updated_at: string;
  }>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);

  return {
    owner,
    repo,
    repoUrl: canonicalUrl,
    fullName: repoMeta.full_name,
    description: repoMeta.description,
    visibility: repoMeta.private ? "private" : "public",
    defaultBranch: repoMeta.default_branch || "main",
    primaryLanguage: repoMeta.language,
    stars: repoMeta.stargazers_count,
    forks: repoMeta.forks_count,
    openIssues: repoMeta.open_issues_count,
    license: repoMeta.license?.spdx_id || repoMeta.license?.name || null,
    updatedAt: repoMeta.updated_at,
  };
}

export async function analyzeGitHubRepository(rawUrl: string): Promise<GitHubScanResult> {
  const meta = await validateGitHubRepository(rawUrl);
  const { owner, repo, defaultBranch } = meta;

  const [languages, treeData] = await Promise.all([
    fetchGitHubJson<Record<string, number>>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`
    ).catch(() => ({} as Record<string, number>)),
    fetchGitHubJson<{
      truncated?: boolean;
      tree: Array<{ path: string; type: string; size?: number }>;
    }>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(
        defaultBranch
      )}?recursive=1`
    ),
  ]);

  const entries = treeData.tree || [];
  const files = entries.filter((e) => e.type === "blob");
  const directories = entries.filter((e) => e.type === "tree");

  const filePaths = files.map((f) => f.path);
  const fileExtCounts: Record<string, number> = {};
  for (const p of filePaths) {
    const base = p.split("/").pop() || "";
    const idx = base.lastIndexOf(".");
    const ext = idx > 0 ? base.slice(idx).toLowerCase() : "(no-ext)";
    fileExtCounts[ext] = (fileExtCounts[ext] || 0) + 1;
  }

  // Discover key artifacts
  const readmePath = filePaths.find((p) => /^readme(\.md|\.txt)?$/i.test(p)) || null;
  const packageJsonPaths = filePaths.filter((p) => p.endsWith("package.json")).slice(0, 2);
  const requirementsPaths = filePaths.filter((p) => /(^|\/)requirements.*\.txt$/i.test(p)).slice(0, 2);
  const ciWorkflows = filePaths.filter((p) => /^\.github\/workflows\/.+\.(ya?ml)$/i.test(p));
  const testFiles = filePaths.filter((p) =>
    /(\.(test|spec)\.[jt]sx?$)|(^|\/)tests?\/|test_.*\.py$/i.test(p)
  );
  const committedEnvFiles = filePaths.filter((p) =>
    /(^|\/)\.env(\.(local|production|development))?$/i.test(p)
  );
  const hasLicense = filePaths.some((p) => /^license(\.md|\.txt)?$/i.test(p));
  const hasContributing = filePaths.some((p) => /^contributing\.md$/i.test(p));
  const hasSecurityPolicy = filePaths.some((p) => /^(security\.md|\.github\/security\.md)$/i.test(p));
  const hasDocker = filePaths.some((p) => /(^|\/)(dockerfile|docker-compose\.ya?ml)$/i.test(p));
  const hasLintConfig = filePaths.some((p) =>
    /(eslint|prettier|ruff\.toml|flake8|\.pylintrc|biome\.json)/i.test(p)
  );
  const hasTypeScript = filePaths.some((p) => /(^|\/)tsconfig\.json$/i.test(p));
  const hasMigrations = filePaths.some((p) => /(migrations|alembic)/i.test(p));

  // Select bounded priority files for content inspection & secret scanning
  const priorityPaths = Array.from(
    new Set([
      ...(readmePath ? [readmePath] : []),
      ...packageJsonPaths,
      ...requirementsPaths,
      ...ciWorkflows.slice(0, 3),
      ...committedEnvFiles.slice(0, 3),
      ...filePaths
        .filter((p) =>
          /\.(ts|tsx|js|jsx|py|yml|yaml|json)$/i.test(p) &&
          !p.includes("node_modules/") &&
          !p.endsWith("package-lock.json")
        )
        .slice(0, 12),
    ])
  ).slice(0, MAX_INSPECTED_FILES);

  const fileContents = new Map<string, string>();
  await Promise.all(
    priorityPaths.map(async (p) => {
      const text = await fetchGitHubFileText(owner, repo, p);
      if (text !== null) {
        fileContents.set(p, text);
      }
    })
  );

  // Scan inspected files for secrets (with immediate redaction) & TODOs
  const findings: GitHubFindingInput[] = [];
  let todoCount = 0;
  for (const [p, content] of fileContents.entries()) {
    const secretHits = scanFileForSecrets(p, content);
    for (const hit of secretHits) {
      findings.push({
        category: "SECURITY",
        severity: hit.severity,
        title: hit.title,
        description: `${hit.title} detected in ${hit.filePath} (redacted excerpt: ${hit.redactedExcerpt}).`,
        filePath: hit.filePath,
        lineNumber: hit.lineNumber,
        remediation: hit.remediation,
      });
    }

    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (/\b(TODO|FIXME)\b/.test(lines[i])) {
        todoCount++;
      }
    }
  }

  if (committedEnvFiles.length > 0) {
    for (const envFile of committedEnvFiles) {
      findings.push({
        category: "SECURITY",
        severity: "CRITICAL",
        title: "Committed Environment File Detected",
        description: `File "${envFile}" is tracked in the repository. Environment files often contain credentials or session secrets.`,
        filePath: envFile,
        remediation: "Remove the file from Git tracking, add .env* to .gitignore, and rotate any exposed secrets.",
      });
    }
  }

  // Parse dependencies & detect frameworks
  const dependencies: string[] = [];
  const frameworksDetected = new Set<string>();
  const skillEvidenceMap = new Map<string, Set<string>>();

  const addSkillEvidence = (skill: string, filePath: string) => {
    if (!skillEvidenceMap.has(skill)) {
      skillEvidenceMap.set(skill, new Set());
    }
    skillEvidenceMap.get(skill)!.add(filePath);
  };

  for (const pkgPath of packageJsonPaths) {
    const raw = fileContents.get(pkgPath);
    if (!raw) continue;
    try {
      const pkg = JSON.parse(raw) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      for (const dep of Object.keys(allDeps)) {
        if (!dependencies.includes(dep)) dependencies.push(dep);
        if (dep === "next") {
          frameworksDetected.add("Next.js");
          addSkillEvidence("Next.js", pkgPath);
        }
        if (dep === "react") {
          frameworksDetected.add("React");
          addSkillEvidence("React", pkgPath);
        }
        if (dep === "prisma" || dep === "@prisma/client") {
          frameworksDetected.add("Prisma ORM");
          addSkillEvidence("Prisma ORM", pkgPath);
        }
        if (dep === "tailwindcss") {
          frameworksDetected.add("Tailwind CSS");
          addSkillEvidence("Tailwind CSS", pkgPath);
        }
        if (dep === "express") {
          frameworksDetected.add("Express.js");
          addSkillEvidence("Express.js", pkgPath);
        }
      }
    } catch {
      // Ignore invalid JSON
    }
  }

  for (const reqPath of requirementsPaths) {
    const raw = fileContents.get(reqPath);
    if (!raw) continue;
    for (const line of raw.split(/\r?\n/)) {
      const pkgName = line.trim().split(/[=<>!~]/)[0]?.trim();
      if (pkgName && !pkgName.startsWith("#")) {
        if (!dependencies.includes(pkgName)) dependencies.push(pkgName);
        if (pkgName.toLowerCase() === "fastapi") {
          frameworksDetected.add("FastAPI");
          addSkillEvidence("FastAPI", reqPath);
        }
        if (pkgName.toLowerCase() === "scikit-learn") {
          frameworksDetected.add("Scikit-learn");
          addSkillEvidence("Scikit-learn", reqPath);
        }
        if (pkgName.toLowerCase() === "django") {
          frameworksDetected.add("Django");
          addSkillEvidence("Django", reqPath);
        }
      }
    }
  }

  for (const lang of Object.keys(languages)) {
    const exampleFile =
      filePaths.find((p) =>
        lang === "TypeScript"
          ? /\.tsx?$/.test(p)
          : lang === "Python"
          ? /\.py$/.test(p)
          : lang === "JavaScript"
          ? /\.jsx?$/.test(p)
          : true
      ) || meta.repoUrl;
    addSkillEvidence(lang, exampleFile);
  }
  if (hasDocker) {
    const df = filePaths.find((p) => /dockerfile|docker-compose/i.test(p)) || "Dockerfile";
    addSkillEvidence("Docker", df);
  }
  if (ciWorkflows.length > 0) {
    addSkillEvidence("GitHub Actions CI/CD", ciWorkflows[0]);
  }
  if (testFiles.length > 0) {
    addSkillEvidence("Automated Testing", testFiles[0]);
  }

  // README review
  const readmeText = readmePath ? fileContents.get(readmePath) || "" : "";
  const readmeLower = readmeText.toLowerCase();
  const readmeReview = {
    present: !!readmePath,
    wordCount: readmeText ? readmeText.trim().split(/\s+/).length : 0,
    hasInstallation: /(install|setup|getting started|npm install|pip install)/i.test(readmeLower),
    hasEnvDocs: /(\.env|environment variable|api_key|database_url)/i.test(readmeLower),
    hasApiDocs: /(api route|endpoint|swagger|openapi|\/api\/)/i.test(readmeLower),
    hasScreenshotsOrDemo: /(!\[|<img|demo|live url|vercel|netlify)/i.test(readmeLower),
    hasContributing,
    hasSecurityPolicy,
  };

  if (!readmeReview.present) {
    findings.push({
      category: "DOCUMENTATION",
      severity: "WARNING",
      title: "Missing README File",
      description: "No README.md file was detected in the repository root.",
      remediation: "Add a comprehensive README.md covering overview, installation, environment setup, and usage.",
    });
  } else {
    findings.push({
      category: "DOCUMENTATION",
      severity: "POSITIVE",
      title: "README Documentation Present",
      description: `Found ${readmePath} (${readmeReview.wordCount} words).`,
      filePath: readmePath || undefined,
    });
  }

  if (testFiles.length === 0) {
    findings.push({
      category: "TESTING",
      severity: "WARNING",
      title: "No Automated Test Files Detected",
      description: "No files matching common test conventions (*.test.*, *.spec.*, tests/, test_*.py) were found.",
      remediation: "Add unit and integration tests to verify core business logic and prevent regressions.",
    });
  } else {
    findings.push({
      category: "TESTING",
      severity: "POSITIVE",
      title: "Automated Test Suite Files Found",
      description: `Detected ${testFiles.length} test file(s), e.g., ${testFiles[0]}.`,
      filePath: testFiles[0],
    });
  }

  if (ciWorkflows.length === 0) {
    findings.push({
      category: "ENGINEERING",
      severity: "INFO",
      title: "No GitHub Actions Workflows Found",
      description: "Automated CI/CD checks (.github/workflows/*.yml) were not detected.",
      remediation: "Add a CI workflow to run linting, type checks, and tests on pull requests.",
    });
  } else {
    findings.push({
      category: "ENGINEERING",
      severity: "POSITIVE",
      title: "CI/CD Workflows Configured",
      description: `Detected ${ciWorkflows.length} GitHub Actions workflow file(s).`,
      filePath: ciWorkflows[0],
    });
  }

  if (!hasLicense) {
    findings.push({
      category: "DOCUMENTATION",
      severity: "INFO",
      title: "No License File Detected",
      description: "Adding an open-source license clarifies reuse rights for reviewers and contributors.",
      remediation: "Add a LICENSE file (e.g., MIT or Apache-2.0) if intended for public collaboration.",
    });
  }

  // Deterministic Rubric Category Scores (each out of 100)
  const docScore = Math.min(
    100,
    (readmeReview.present ? 35 : 0) +
      (readmeReview.wordCount >= 120 ? 20 : readmeReview.wordCount >= 40 ? 10 : 0) +
      (readmeReview.hasInstallation ? 15 : 0) +
      (readmeReview.hasEnvDocs ? 15 : 0) +
      (hasLicense ? 15 : 0)
  );
  const engineeringScore = Math.min(
    100,
    (ciWorkflows.length > 0 ? 35 : 0) +
      (hasLintConfig ? 25 : 0) +
      (hasTypeScript ? 15 : 10) +
      (hasDocker ? 15 : 0) +
      (hasMigrations ? 10 : 0)
  );
  const testingScore = Math.min(
    100,
    testFiles.length >= 5 ? 90 : testFiles.length >= 2 ? 70 : testFiles.length === 1 ? 45 : 10
  );
  const criticalSecurityHits = findings.filter(
    (f) => f.category === "SECURITY" && f.severity === "CRITICAL"
  ).length;
  const warningSecurityHits = findings.filter(
    (f) => f.category === "SECURITY" && f.severity === "WARNING"
  ).length;
  const securityScore = Math.max(
    0,
    100 - criticalSecurityHits * 35 - warningSecurityHits * 15 - (hasSecurityPolicy ? 0 : 5)
  );
  const structureScore = Math.min(
    100,
    (files.length >= 5 ? 40 : 20) +
      (directories.length >= 2 ? 30 : 15) +
      (dependencies.length > 0 ? 30 : 15)
  );

  const overallScore = Math.round(
    docScore * 0.22 +
      engineeringScore * 0.25 +
      testingScore * 0.2 +
      securityScore * 0.23 +
      structureScore * 0.1
  );

  // Build bounded, redacted evidence summary for optional Gemini review
  const evidencePrompt = redactSecretsInText(
    [
      `Repository: ${meta.fullName}`,
      `Description: ${meta.description || "None"}`,
      `Languages: ${Object.keys(languages).join(", ") || "Unknown"}`,
      `Files count: ${files.length}, Test files: ${testFiles.length}, CI workflows: ${ciWorkflows.length}`,
      `Sample paths: ${filePaths.slice(0, 40).join(", ")}`,
      `Dependencies sample: ${dependencies.slice(0, 25).join(", ")}`,
      `README excerpt:\n${readmeText.slice(0, 2500)}`,
    ].join("\n")
  );

  let summary = `Deterministic codebase scan completed for ${meta.fullName}. Inspected ${filePaths.length} file paths across ${Object.keys(languages).length} language(s).`;
  let architectureNotes = `Primary language: ${meta.primaryLanguage || "Unknown"}. Frameworks/tools detected: ${Array.from(frameworksDetected).join(", ") || "None auto-detected from manifests"}.`;
  let interviewQuestions: string[] = [
    `Walk through the module boundaries and folder structure of ${meta.repo}.`,
    `How do you validate external inputs, manage configuration secrets, and test changes in ${meta.repo}?`,
  ];
  let aiModel: string | null = null;

  try {
    const aiReview = await generateGitHubReviewAI(evidencePrompt);
    aiModel = aiReview.model;
    summary = aiReview.summary;
    architectureNotes = aiReview.architectureNotes;
    if (aiReview.interviewQuestions.length > 0) {
      interviewQuestions = aiReview.interviewQuestions;
    }
    for (const s of aiReview.strengths.slice(0, 3)) {
      findings.push({
        category: "ENGINEERING",
        severity: "POSITIVE",
        title: "AI Evidence Highlight",
        description: s,
      });
    }
    for (const risk of aiReview.maintainabilityRisks.slice(0, 3)) {
      findings.push({
        category: "ENGINEERING",
        severity: "WARNING",
        title: "Maintainability Recommendation",
        description: risk,
      });
    }
  } catch {
    // AI key missing or timed out: keep deterministic findings and note unconfigured AI transparently
    summary += " Semantic AI summary was skipped because an AI provider key is not configured or unavailable.";
  }

  return {
    owner,
    repo,
    repoUrl: meta.repoUrl,
    defaultBranch,
    visibility: meta.visibility,
    primaryLanguage: meta.primaryLanguage,
    languages,
    stars: meta.stars,
    forks: meta.forks,
    openIssues: meta.openIssues,
    license: meta.license,
    overallScore,
    categoryScores: {
      documentation: docScore,
      engineering: engineeringScore,
      testing: testingScore,
      security: securityScore,
      structure: structureScore,
    },
    codebaseMetrics: {
      totalFiles: files.length,
      totalDirectories: directories.length,
      testFileCount: testFiles.length,
      ciWorkflowCount: ciWorkflows.length,
      todoCount,
      fileExtensions: fileExtCounts,
      dependencies: dependencies.slice(0, 60),
      frameworksDetected: Array.from(frameworksDetected),
      hasReadme: readmeReview.present,
      hasLicense,
      hasDocker,
      hasLintConfig,
      hasTypeScript,
      hasMigrations,
      scoreMethodology:
        "Weighted deterministic rubric: Documentation (22%), Engineering & CI (25%), Testing Presence (20%), Security Hygiene (23%), Structure (10%). Not an official GitHub rating.",
    },
    readmeReview,
    skillEvidence: Array.from(skillEvidenceMap.entries()).map(([skill, filesSet]) => ({
      skill,
      evidenceFiles: Array.from(filesSet).slice(0, 5),
    })),
    summary,
    architectureNotes,
    interviewQuestions,
    aiModel,
    findings,
  };
}
