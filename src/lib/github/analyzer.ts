import { generateGitHubReviewAI } from "@/lib/ai";
import { parseGitHubRepoUrl } from "./url-parser";
import { redactSecretsInText, scanFileForSecrets } from "./secret-scanner";
import {
  fetchGitHubJson,
  fetchRepositoryCommits,
  fetchRepositoryLatestWorkflowRun,
  GitHubApiError,
  type GitHubRepoApiRecord,
} from "./client";
import {
  evaluateDeterministicRubric,
  GITHUB_RUBRIC_VERSION,
  type CanonicalFindingSeverity,
  type FindingConfidence,
  type FindingSource,
  type RubricEvaluation,
} from "./rubric";

const MAX_INSPECTED_FILES = 24;
const MAX_FILE_BYTES = 90 * 1024;

const IGNORED_PATH_SEGMENTS = [
  "node_modules/",
  ".next/",
  "dist/",
  "build/",
  ".git/",
  "__pycache__/",
  ".venv/",
  "venv/",
  "coverage/",
  ".turbo/",
  "out/",
];

export interface GitHubFindingInput {
  category: "SECURITY" | "ENGINEERING" | "DOCUMENTATION" | "DEPENDENCIES" | "TESTING";
  severity: CanonicalFindingSeverity;
  source: FindingSource;
  confidence: FindingConfidence;
  title: string;
  description: string;
  filePath?: string;
  lineNumber?: number;
  redactedExcerpt?: string;
  remediation?: string;
}

export interface GitHubScanResult {
  owner: string;
  repo: string;
  repoUrl: string;
  description: string | null;
  defaultBranch: string;
  visibility: string;
  isPrivate: boolean;
  isFork: boolean;
  isArchived: boolean;
  sizeKb: number;
  topics: string[];
  pushedAt: string | null;
  repoCreatedAt: string | null;
  repoUpdatedAt: string | null;
  primaryLanguage: string | null;
  languages: Record<string, number>;
  stars: number;
  forks: number;
  openIssues: number;
  license: string | null;
  rubricVersion: string;
  scanScope: "FULL" | "METADATA_ONLY";
  overallScore: number;
  categoryScores: {
    documentation: number;
    engineering: number;
    testing: number;
    security: number;
    structure: number;
  };
  methodology: RubricEvaluation;
  codebaseMetrics: {
    totalFiles: number;
    applicableFilesCount: number;
    excludedFilesCount: number;
    totalDirectories: number;
    treeTruncated: boolean;
    testFileCount: number;
    ciWorkflowCount: number;
    docFileCount: number;
    todoCount: number;
    fileExtensions: Record<string, number>;
    languageFileCounts: Record<string, number>;
    directoryDistribution: Array<{ directory: string; count: number }>;
    testFiles: string[];
    docFiles: string[];
    ciWorkflows: string[];
    manifestsDetected: string[];
    dependencies: string[];
    frameworksDetected: string[];
    databasesDetected: string[];
    apiBoundariesDetected: string[];
    frontendBoundariesDetected: string[];
    architectureDiagramMermaid: string | null;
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
  commitActivity: {
    available: boolean;
    reason?: string;
    timezone: string;
    commits: Array<{ sha: string; timestamp: string; message: string; author: string }>;
  };
  testExecution: {
    available: boolean;
    verifiedCiPassed: boolean;
    latestRun: {
      name: string;
      status: string;
      conclusion: string | null;
      htmlUrl: string;
      updatedAt: string;
      headBranch: string | null;
    } | null;
    passed: number | null;
    failed: number | null;
    skipped: number | null;
    notRun: number | null;
    coveragePct: number | null;
    coverageMeasured: boolean;
    note: string;
  };
  skillEvidence: Array<{
    skill: string;
    evidenceFiles: string[];
  }>;
  summary: string;
  architectureNotes: string;
  interviewQuestions: string[];
  aiModel: string | null;
  aiStatus: "COMPLETED" | "UNAVAILABLE" | "FAILED";
  findings: GitHubFindingInput[];
  durationMs: number;
}

function isIgnoredGeneratedPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  return IGNORED_PATH_SEGMENTS.some(
    (seg) => normalized.startsWith(seg) || normalized.includes(`/${seg}`)
  );
}

function inferLanguageFromPath(filePath: string): string | null {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".ts") || lower.endsWith(".tsx") || lower.endsWith(".mts")) return "TypeScript";
  if (lower.endsWith(".js") || lower.endsWith(".jsx") || lower.endsWith(".mjs") || lower.endsWith(".cjs")) return "JavaScript";
  if (lower.endsWith(".py")) return "Python";
  if (lower.endsWith(".go")) return "Go";
  if (lower.endsWith(".rs")) return "Rust";
  if (lower.endsWith(".java")) return "Java";
  if (lower.endsWith(".cs")) return "C#";
  if (lower.endsWith(".cpp") || lower.endsWith(".cc") || lower.endsWith(".cxx")) return "C++";
  if (lower.endsWith(".c") || lower.endsWith(".h")) return "C";
  if (lower.endsWith(".rb")) return "Ruby";
  if (lower.endsWith(".php")) return "PHP";
  if (lower.endsWith(".sql")) return "SQL";
  if (lower.endsWith(".css") || lower.endsWith(".scss")) return "CSS";
  if (lower.endsWith(".html")) return "HTML";
  if (lower.endsWith(".md") || lower.endsWith(".mdx")) return "Markdown";
  if (lower.endsWith(".json") || lower.endsWith(".yml") || lower.endsWith(".yaml") || lower.endsWith(".toml")) return "Config";
  return null;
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
    const { data } = await fetchGitHubJson<{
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
  const { data: repoMeta } = await fetchGitHubJson<GitHubRepoApiRecord>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  );

  return {
    owner: repoMeta.owner?.login || owner,
    repo: repoMeta.name || repo,
    repoUrl: repoMeta.html_url || canonicalUrl,
    fullName: repoMeta.full_name,
    description: repoMeta.description,
    visibility: repoMeta.private ? "private" : "public",
    isPrivate: repoMeta.private,
    isFork: repoMeta.fork,
    isArchived: repoMeta.archived,
    sizeKb: repoMeta.size ?? 0,
    topics: repoMeta.topics || [],
    defaultBranch: repoMeta.default_branch || "main",
    primaryLanguage: repoMeta.language,
    stars: repoMeta.stargazers_count,
    forks: repoMeta.forks_count,
    openIssues: repoMeta.open_issues_count,
    license: repoMeta.license?.spdx_id || repoMeta.license?.name || null,
    createdAt: repoMeta.created_at,
    updatedAt: repoMeta.updated_at,
    pushedAt: repoMeta.pushed_at,
  };
}

function buildGroundedMermaidDiagram(params: {
  repoName: string;
  frontendBoundaries: string[];
  apiBoundaries: string[];
  databases: string[];
  frameworks: string[];
  ciWorkflows: string[];
  hasDocker: boolean;
}): string | null {
  const nodes: string[] = [];
  const edges: string[] = [];

  const safeRepo = params.repoName.replace(/[^A-Za-z0-9_ -]/g, "");

  if (params.frontendBoundaries.length > 0) {
    const fw = params.frameworks.filter((f) => ["Next.js", "React", "Vue", "Tailwind CSS"].includes(f)).join(", ");
    nodes.push(`  FE["Frontend UI${fw ? ` (${fw})` : ""}"]`);
  }
  if (params.apiBoundaries.length > 0) {
    const backendFw = params.frameworks.filter((f) => ["Next.js", "Express.js", "FastAPI", "Django"].includes(f)).join(", ");
    nodes.push(`  API["API Layer${backendFw ? ` (${backendFw})` : ""}"]`);
  }
  if (params.databases.length > 0) {
    nodes.push(`  DB[("Data Layer (${params.databases.slice(0, 3).join(", ")})")]`);
  }
  if (params.ciWorkflows.length > 0) {
    nodes.push(`  CI["GitHub Actions (${params.ciWorkflows.length} workflow)"]`);
  }
  if (params.hasDocker) {
    nodes.push(`  CTR["Container Runtime (Docker)"]`);
  }

  if (nodes.length < 2) {
    return null;
  }

  if (params.frontendBoundaries.length > 0 && params.apiBoundaries.length > 0) {
    edges.push(`  FE -->|"HTTP / JSON"| API`);
  }
  if (params.apiBoundaries.length > 0 && params.databases.length > 0) {
    edges.push(`  API -->|"Queries / ORM"| DB`);
  } else if (params.frontendBoundaries.length > 0 && params.databases.length > 0) {
    edges.push(`  FE -->|"Data Access"| DB`);
  }
  if (params.ciWorkflows.length > 0) {
    const target = params.apiBoundaries.length > 0 ? "API" : params.frontendBoundaries.length > 0 ? "FE" : "DB";
    edges.push(`  CI -.->|"Static / CI Checks"| ${target}`);
  }
  if (params.hasDocker) {
    const target = params.apiBoundaries.length > 0 ? "API" : "FE";
    if (nodes.some((n) => n.includes(`  ${target}[`))) {
      edges.push(`  CTR -.->|"Packages"| ${target}`);
    }
  }

  if (edges.length === 0) {
    return null;
  }

  return [
    `flowchart LR`,
    `  %% Grounded in scanned paths/manifests for ${safeRepo}`,
    ...nodes,
    ...edges,
  ].join("\n");
}

export async function analyzeGitHubRepository(rawUrl: string): Promise<GitHubScanResult> {
  const startedAt = Date.now();
  const meta = await validateGitHubRepository(rawUrl);
  const { owner, repo, defaultBranch } = meta;

  let languages: Record<string, number> = {};
  let entries: Array<{ path: string; type: string; size?: number }> = [];
  let treeTruncated = false;
  let scanScope: "FULL" | "METADATA_ONLY" = "FULL";

  const [langRes, treeRes, commitActivity, workflowStatus] = await Promise.all([
    fetchGitHubJson<Record<string, number>>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`
    )
      .then((r) => r.data)
      .catch(() => ({} as Record<string, number>)),
    fetchGitHubJson<{
      truncated?: boolean;
      tree: Array<{ path: string; type: string; size?: number }>;
    }>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(
        defaultBranch
      )}?recursive=1`
    )
      .then((r) => ({ ok: true as const, data: r.data }))
      .catch((err) => ({ ok: false as const, err })),
    fetchRepositoryCommits(owner, repo),
    fetchRepositoryLatestWorkflowRun(owner, repo),
  ]);

  languages = langRes;

  if (treeRes.ok) {
    entries = treeRes.data.tree || [];
    treeTruncated = !!treeRes.data.truncated;
  } else {
    if (treeRes.err instanceof GitHubApiError && (treeRes.err.status === 409 || treeRes.err.status === 404)) {
      // Empty repo or no default branch tree yet
      scanScope = "METADATA_ONLY";
    } else {
      throw treeRes.err;
    }
  }

  const allBlobs = entries.filter((e) => e.type === "blob");
  const allTrees = entries.filter((e) => e.type === "tree");
  const excludedBlobs = allBlobs.filter((f) => isIgnoredGeneratedPath(f.path));
  const applicableBlobs = allBlobs.filter((f) => !isIgnoredGeneratedPath(f.path));

  const filePaths = applicableBlobs.map((f) => f.path);
  const fileExtCounts: Record<string, number> = {};
  const languageFileCounts: Record<string, number> = {};
  const dirCountsMap = new Map<string, number>();

  for (const p of filePaths) {
    const base = p.split("/").pop() || "";
    const idx = base.lastIndexOf(".");
    const ext = idx > 0 ? base.slice(idx).toLowerCase() : "(no-ext)";
    fileExtCounts[ext] = (fileExtCounts[ext] || 0) + 1;

    const lang = inferLanguageFromPath(p);
    if (lang) {
      languageFileCounts[lang] = (languageFileCounts[lang] || 0) + 1;
    }

    const topDir = p.includes("/") ? p.split("/")[0] : "(root)";
    dirCountsMap.set(topDir, (dirCountsMap.get(topDir) || 0) + 1);
  }

  const directoryDistribution = Array.from(dirCountsMap.entries())
    .map(([directory, count]) => ({ directory, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 16);

  // Discover key artifacts
  const readmePath = filePaths.find((p) => /^readme(\.md|\.txt)?$/i.test(p)) || null;
  const docFiles = filePaths.filter((p) => /\.(md|mdx|rst|txt)$/i.test(p) || /^docs\//i.test(p));
  const packageJsonPaths = filePaths.filter((p) => p.endsWith("package.json")).slice(0, 3);
  const requirementsPaths = filePaths.filter((p) => /(^|\/)(requirements.*\.txt|pyproject\.toml)$/i.test(p)).slice(0, 3);
  const prismaSchemaPaths = filePaths.filter((p) => p.endsWith("schema.prisma")).slice(0, 2);
  const otherManifests = filePaths.filter((p) =>
    /(^|\/)(Cargo\.toml|go\.mod|pom\.xml|build\.gradle|Gemfile|composer\.json)$/i.test(p)
  );
  const manifestsDetected = Array.from(
    new Set([...packageJsonPaths, ...requirementsPaths, ...prismaSchemaPaths, ...otherManifests])
  );

  const ciWorkflows = filePaths.filter((p) => /^\.github\/workflows\/.+\.(ya?ml)$/i.test(p));
  const testFiles = filePaths.filter((p) =>
    /(\.(test|spec)\.[jt]sx?$)|(^|\/)tests?\/|(^|\/)__tests__\/|test_.*\.py$/i.test(p)
  );
  const committedEnvFiles = filePaths.filter((p) =>
    /(^|\/)\.env(\.(local|production|development))?$/i.test(p)
  );
  const hasLicense = filePaths.some((p) => /^license(\.md|\.txt)?$/i.test(p)) || !!meta.license;
  const hasContributing = filePaths.some((p) => /^contributing\.md$/i.test(p));
  const hasSecurityPolicy = filePaths.some((p) => /^(security\.md|\.github\/security\.md)$/i.test(p));
  const hasDocker = filePaths.some((p) => /(^|\/)(dockerfile|docker-compose\.ya?ml)$/i.test(p));
  const hasLintConfig = filePaths.some((p) =>
    /(eslint|prettier|ruff\.toml|flake8|\.pylintrc|biome\.json)/i.test(p)
  );
  const hasTypeScript = filePaths.some((p) => /(^|\/)tsconfig\.json$/i.test(p));
  const hasMigrations = filePaths.some((p) => /(migrations|alembic)/i.test(p));

  const apiBoundariesDetected = filePaths
    .filter((p) => /(^|\/)(api|routes|controllers|routers|endpoints)\//i.test(p))
    .slice(0, 8);
  const frontendBoundariesDetected = filePaths
    .filter((p) => /(^|\/)(components|pages|app|views|ui)\//i.test(p) && /\.(tsx|jsx|vue|svelte|html)$/i.test(p))
    .slice(0, 8);

  const priorityPaths = Array.from(
    new Set([
      ...(readmePath ? [readmePath] : []),
      ...packageJsonPaths,
      ...requirementsPaths,
      ...prismaSchemaPaths,
      ...ciWorkflows.slice(0, 4),
      ...committedEnvFiles.slice(0, 3),
      ...filePaths
        .filter(
          (p) =>
            /\.(ts|tsx|js|jsx|py|yml|yaml|json)$/i.test(p) &&
            !p.endsWith("package-lock.json") &&
            !p.endsWith("yarn.lock") &&
            !p.endsWith("pnpm-lock.yaml")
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

  const findings: GitHubFindingInput[] = [];
  let todoCount = 0;

  for (const [p, content] of fileContents.entries()) {
    const secretHits = scanFileForSecrets(p, content);
    for (const hit of secretHits) {
      findings.push({
        category: "SECURITY",
        severity: hit.severity,
        source: "DETERMINISTIC",
        confidence: hit.confidence,
        title: hit.title,
        description: `${hit.title} detected in ${hit.filePath} line ${hit.lineNumber} (redacted excerpt: ${hit.redactedExcerpt}).`,
        filePath: hit.filePath,
        lineNumber: hit.lineNumber,
        redactedExcerpt: hit.redactedExcerpt,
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

  for (const envFile of committedEnvFiles) {
    findings.push({
      category: "SECURITY",
      severity: "CRITICAL",
      source: "DETERMINISTIC",
      confidence: "HIGH",
      title: "Committed Environment File Detected",
      description: `File "${envFile}" is tracked in the repository. Environment files commonly hold runtime credentials or session secrets.`,
      filePath: envFile,
      redactedExcerpt: `[TRACKED_ENV_FILE: ${envFile}]`,
      remediation:
        "Remove the file from Git tracking (git rm --cached), add .env* to .gitignore, and revoke/rotate any exposed credentials.",
    });
  }

  // Parse dependencies, frameworks, and databases
  const dependencies: string[] = [];
  const frameworksDetected = new Set<string>();
  const databasesDetected = new Set<string>();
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
          databasesDetected.add("Prisma ORM");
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
        if (dep === "mysql2" || dep === "mysql") databasesDetected.add("MySQL");
        if (dep === "pg" || dep === "postgres") databasesDetected.add("PostgreSQL");
        if (dep === "mongoose" || dep === "mongodb") databasesDetected.add("MongoDB");
        if (dep === "redis" || dep === "ioredis") databasesDetected.add("Redis");
      }
    } catch {
      // Ignore malformed package.json
    }
  }

  for (const reqPath of requirementsPaths) {
    const raw = fileContents.get(reqPath);
    if (!raw) continue;
    for (const line of raw.split(/\r?\n/)) {
      const pkgName = line.trim().split(/[=<>!~]/)[0]?.trim();
      if (pkgName && !pkgName.startsWith("#") && !pkgName.startsWith("[")) {
        if (!dependencies.includes(pkgName)) dependencies.push(pkgName);
        const lower = pkgName.toLowerCase();
        if (lower === "fastapi") {
          frameworksDetected.add("FastAPI");
          addSkillEvidence("FastAPI", reqPath);
        }
        if (lower === "scikit-learn") {
          frameworksDetected.add("Scikit-learn");
          addSkillEvidence("Scikit-learn", reqPath);
        }
        if (lower === "django") {
          frameworksDetected.add("Django");
          addSkillEvidence("Django", reqPath);
        }
        if (lower === "sqlalchemy") databasesDetected.add("SQLAlchemy");
        if (lower === "psycopg2" || lower === "psycopg2-binary") databasesDetected.add("PostgreSQL");
      }
    }
  }

  for (const prismaPath of prismaSchemaPaths) {
    const raw = fileContents.get(prismaPath);
    if (!raw) continue;
    const providerMatch = raw.match(/provider\s*=\s*"(mysql|postgresql|sqlite|mongodb|sqlserver)"/i);
    if (providerMatch?.[1]) {
      const label = providerMatch[1].toLowerCase() === "mysql"
        ? "MySQL"
        : providerMatch[1].toLowerCase() === "postgresql"
        ? "PostgreSQL"
        : providerMatch[1];
      databasesDetected.add(label);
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
      severity: "MEDIUM",
      source: "DETERMINISTIC",
      confidence: "HIGH",
      title: "Missing README File",
      description: "No README.md file was detected in the repository root.",
      remediation:
        "Add a comprehensive README.md covering overview, installation, environment setup, and usage.",
    });
  } else {
    findings.push({
      category: "DOCUMENTATION",
      severity: "POSITIVE",
      source: "DETERMINISTIC",
      confidence: "HIGH",
      title: "README Documentation Present",
      description: `Found ${readmePath} (${readmeReview.wordCount} words). Presence alone does not verify completeness.`,
      filePath: readmePath || undefined,
    });
  }

  if (testFiles.length === 0) {
    findings.push({
      category: "TESTING",
      severity: "MEDIUM",
      source: "DETERMINISTIC",
      confidence: "HIGH",
      title: "No Automated Test Files Detected",
      description:
        "No files matching common test conventions (*.test.*, *.spec.*, tests/, test_*.py) were found.",
      remediation:
        "Add unit and integration tests to verify core business logic and prevent regressions.",
    });
  } else {
    findings.push({
      category: "TESTING",
      severity: "POSITIVE",
      source: "DETERMINISTIC",
      confidence: "HIGH",
      title: "Automated Test Suite Files Found",
      description: `Detected ${testFiles.length} test file(s), e.g., ${testFiles[0]}. File presence does not prove execution passes.`,
      filePath: testFiles[0],
    });
  }

  if (ciWorkflows.length === 0) {
    findings.push({
      category: "ENGINEERING",
      severity: "INFO",
      source: "DETERMINISTIC",
      confidence: "HIGH",
      title: "No GitHub Actions Workflows Found",
      description: "Automated CI/CD checks (.github/workflows/*.yml) were not detected.",
      remediation: "Add a CI workflow to run linting, type checks, and tests on pull requests.",
    });
  } else {
    findings.push({
      category: "ENGINEERING",
      severity: "POSITIVE",
      source: "DETERMINISTIC",
      confidence: "HIGH",
      title: "CI/CD Workflows Configured",
      description: `Detected ${ciWorkflows.length} GitHub Actions workflow file(s). Workflow presence alone does not guarantee CI health.`,
      filePath: ciWorkflows[0],
    });
  }

  if (!hasLicense) {
    findings.push({
      category: "DOCUMENTATION",
      severity: "INFO",
      source: "DETERMINISTIC",
      confidence: "HIGH",
      title: "No License File Detected",
      description:
        "No LICENSE file detected. This is a documentation/licensing notice and is not a security vulnerability.",
      remediation: "Add a LICENSE file (e.g., MIT or Apache-2.0) if intended for public reuse.",
    });
  }

  const verifiedCiPassed = workflowStatus.latestRun?.conclusion === "success";
  if (workflowStatus.latestRun) {
    findings.push({
      category: "TESTING",
      severity: verifiedCiPassed ? "POSITIVE" : "INFO",
      source: "GITHUB_API",
      confidence: "HIGH",
      title: `Latest GitHub Actions Run: ${workflowStatus.latestRun.conclusion || workflowStatus.latestRun.status}`,
      description: `Workflow "${workflowStatus.latestRun.name}" on branch ${
        workflowStatus.latestRun.headBranch || defaultBranch
      } finished with status=${workflowStatus.latestRun.status}, conclusion=${
        workflowStatus.latestRun.conclusion || "pending"
      }.`,
    });
  }

  const activeSecurityHits = findings.filter((f) => f.category === "SECURITY");
  const methodology = evaluateDeterministicRubric({
    readmePresent: readmeReview.present,
    readmeWordCount: readmeReview.wordCount,
    hasInstallation: readmeReview.hasInstallation,
    hasEnvDocs: readmeReview.hasEnvDocs,
    hasApiDocs: readmeReview.hasApiDocs,
    hasLicense,
    ciWorkflowCount: ciWorkflows.length,
    hasLintConfig,
    hasTypeScript,
    hasDocker,
    hasMigrations,
    testFileCount: testFiles.length,
    verifiedCiPassed,
    activeSecurityCounts: {
      critical: activeSecurityHits.filter((f) => f.severity === "CRITICAL").length,
      high: activeSecurityHits.filter((f) => f.severity === "HIGH").length,
      medium: activeSecurityHits.filter((f) => f.severity === "MEDIUM").length,
      low: activeSecurityHits.filter((f) => f.severity === "LOW").length,
    },
    hasSecurityPolicy,
    applicableFileCount: applicableBlobs.length,
    directoryCount: allTrees.length,
    dependencyCount: dependencies.length,
  });

  const architectureDiagramMermaid = buildGroundedMermaidDiagram({
    repoName: meta.fullName,
    frontendBoundaries: frontendBoundariesDetected,
    apiBoundaries: apiBoundariesDetected,
    databases: Array.from(databasesDetected),
    frameworks: Array.from(frameworksDetected),
    ciWorkflows,
    hasDocker,
  });

  const evidencePrompt = redactSecretsInText(
    [
      `Repository: ${meta.fullName}`,
      `Description: ${meta.description || "None"}`,
      `Languages: ${Object.keys(languages).join(", ") || "Unknown"}`,
      `Total discovered files: ${allBlobs.length}, Applicable files: ${applicableBlobs.length}, Test files: ${testFiles.length}, CI workflows: ${ciWorkflows.length}`,
      `Sample paths: ${filePaths.slice(0, 40).join(", ")}`,
      `Dependencies sample: ${dependencies.slice(0, 25).join(", ")}`,
      `README excerpt:\n${readmeText.slice(0, 2500)}`,
    ].join("\n")
  );

  let summary = `Deterministic codebase scan completed for ${meta.fullName}. Discovered ${allBlobs.length} file paths (${applicableBlobs.length} applicable, ${excludedBlobs.length} ignored/generated) across ${Object.keys(languages).length} detected language(s).`;
  let architectureNotes = `Primary language: ${meta.primaryLanguage || "Not specified"}. Frameworks/tools detected: ${
    Array.from(frameworksDetected).join(", ") || "None auto-detected from manifests"
  }. Databases: ${Array.from(databasesDetected).join(", ") || "None auto-detected"}.`;
  let interviewQuestions: string[] = [
    `Walk through the module boundaries and folder structure of ${meta.repo}.`,
    `How do you validate external inputs, manage configuration secrets, and test changes in ${meta.repo}?`,
  ];
  let aiModel: string | null = null;
  let aiStatus: "COMPLETED" | "UNAVAILABLE" | "FAILED" = "UNAVAILABLE";

  try {
    const aiReview = await generateGitHubReviewAI(evidencePrompt);
    aiModel = aiReview.model;
    aiStatus = "COMPLETED";
    summary = aiReview.summary;
    architectureNotes = aiReview.architectureNotes;
    if (aiReview.interviewQuestions.length > 0) {
      interviewQuestions = aiReview.interviewQuestions;
    }
    for (const s of aiReview.strengths.slice(0, 3)) {
      findings.push({
        category: "ENGINEERING",
        severity: "POSITIVE",
        source: "AI_SUMMARY",
        confidence: "MEDIUM",
        title: "AI Evidence Highlight",
        description: s,
      });
    }
    for (const risk of aiReview.maintainabilityRisks.slice(0, 3)) {
      findings.push({
        category: "ENGINEERING",
        severity: "LOW",
        source: "AI_SUMMARY",
        confidence: "MEDIUM",
        title: "AI Maintainability Note",
        description: risk,
      });
    }
  } catch {
    aiStatus = "UNAVAILABLE";
    summary +=
      " AI enrichment is unavailable (provider key not configured or timed out); deterministic evidence and scores are preserved.";
  }

  return {
    owner: meta.owner,
    repo: meta.repo,
    repoUrl: meta.repoUrl,
    description: meta.description,
    defaultBranch,
    visibility: meta.visibility,
    isPrivate: meta.isPrivate,
    isFork: meta.isFork,
    isArchived: meta.isArchived,
    sizeKb: meta.sizeKb,
    topics: meta.topics,
    pushedAt: meta.pushedAt,
    repoCreatedAt: meta.createdAt,
    repoUpdatedAt: meta.updatedAt,
    primaryLanguage: meta.primaryLanguage,
    languages,
    stars: meta.stars,
    forks: meta.forks,
    openIssues: meta.openIssues,
    license: meta.license,
    rubricVersion: GITHUB_RUBRIC_VERSION,
    scanScope,
    overallScore: methodology.overallScore,
    categoryScores: methodology.categoryScores,
    methodology,
    codebaseMetrics: {
      totalFiles: allBlobs.length,
      applicableFilesCount: applicableBlobs.length,
      excludedFilesCount: excludedBlobs.length,
      totalDirectories: allTrees.length,
      treeTruncated,
      testFileCount: testFiles.length,
      ciWorkflowCount: ciWorkflows.length,
      docFileCount: docFiles.length,
      todoCount,
      fileExtensions: fileExtCounts,
      languageFileCounts,
      directoryDistribution,
      testFiles: testFiles.slice(0, 30),
      docFiles: docFiles.slice(0, 30),
      ciWorkflows,
      manifestsDetected,
      dependencies: dependencies.slice(0, 60),
      frameworksDetected: Array.from(frameworksDetected),
      databasesDetected: Array.from(databasesDetected),
      apiBoundariesDetected,
      frontendBoundariesDetected,
      architectureDiagramMermaid,
      hasReadme: readmeReview.present,
      hasLicense,
      hasDocker,
      hasLintConfig,
      hasTypeScript,
      hasMigrations,
      scoreMethodology: methodology.methodologySummary,
    },
    readmeReview,
    commitActivity: {
      available: commitActivity.available,
      reason: commitActivity.reason,
      timezone: "UTC",
      commits: commitActivity.commits,
    },
    testExecution: {
      available: workflowStatus.available,
      verifiedCiPassed,
      latestRun: workflowStatus.latestRun,
      passed: null,
      failed: null,
      skipped: null,
      notRun: null,
      coveragePct: null,
      coverageMeasured: false,
      note: workflowStatus.latestRun
        ? "Latest GitHub Actions run status was fetched via REST API. Per-test counts and line coverage require an uploaded test/coverage artifact."
        : "No verified CI test execution report found; detected test files reflect presence only, not execution pass rate or coverage.",
    },
    skillEvidence: Array.from(skillEvidenceMap.entries()).map(([skill, filesSet]) => ({
      skill,
      evidenceFiles: Array.from(filesSet).slice(0, 5),
    })),
    summary,
    architectureNotes,
    interviewQuestions,
    aiModel,
    aiStatus,
    findings,
    durationMs: Date.now() - startedAt,
  };
}
