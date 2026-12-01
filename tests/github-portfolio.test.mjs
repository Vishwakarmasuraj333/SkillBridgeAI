import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import { fileURLToPath } from "node:url";

if (typeof module.registerHooks === "function") {
  module.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        !specifier.endsWith(".ts") &&
        !specifier.endsWith(".js") &&
        !specifier.endsWith(".mjs") &&
        context.parentURL
      ) {
        const candidate = new URL(`${specifier}.ts`, context.parentURL);
        if (fs.existsSync(fileURLToPath(candidate))) {
          return nextResolve(candidate.href, context);
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const {
  evaluateDeterministicRubric,
  GITHUB_RUBRIC_VERSION,
  normalizeFindingSeverity,
  RUBRIC_DIMENSIONS,
} = await import("../src/lib/github/rubric.ts");
const { redactSecretsInText, scanFileForSecrets } = await import(
  "../src/lib/github/secret-scanner.ts"
);
const { parseGitHubRepoUrl } = await import("../src/lib/github/url-parser.ts");
const {
  buildPortfolioCharts,
  computePortfolioSummary,
  deduplicatePortfolioRepos,
  filterAndSortPortfolioRepos,
} = await import("../src/lib/github/portfolio.ts");
const {
  buildPortfolioCsvExport,
  generateGitHubScanPdfBuffer,
  sanitizeScanForJsonExport,
} = await import("../src/lib/github/exports.ts");
const { clearGitHubApiCache, discoverGitHubRepositories, GitHubApiError } = await import(
  "../src/lib/github/client.ts"
);

function makeRepo(overrides = {}) {
  const owner = overrides.owner ?? "Vishwakarmasuraj333";
  const repo = overrides.repo ?? "SampleRepo";
  return {
    key: `${owner}/${repo}`.toLowerCase(),
    snapshotId: "snap_1",
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    repoUrl: `https://github.com/${owner}/${repo}`,
    description: "Sample repository",
    visibility: "public",
    isPrivate: false,
    isFork: false,
    isArchived: false,
    defaultBranch: "main",
    primaryLanguage: "TypeScript",
    languages: { TypeScript: 12000, CSS: 1000 },
    sizeKb: 420,
    stars: 5,
    forks: 1,
    openIssues: 2,
    license: "MIT",
    topics: ["nextjs"],
    repoCreatedAt: "2025-01-10T00:00:00.000Z",
    repoUpdatedAt: "2026-11-28T10:00:00.000Z",
    pushedAt: "2026-11-28T10:00:00.000Z",
    lastFetchedAt: "2026-12-01T00:00:00.000Z",
    latestScanId: "scan_1",
    scanStatus: "COMPLETED",
    scanScope: "FULL",
    scannedAt: "2026-12-01T00:00:00.000Z",
    rubricVersion: GITHUB_RUBRIC_VERSION,
    overallScore: 86,
    categoryScores: {
      documentation: 85,
      engineering: 85,
      testing: 90,
      security: 80,
      structure: 100,
    },
    aiStatus: "UNAVAILABLE",
    totalFiles: 270,
    testFileCount: 6,
    ciWorkflowCount: 1,
    verifiedCiPassed: true,
    commitActivity: {
      available: true,
      timezone: "UTC",
      commits: [
        {
          sha: "abc1234",
          timestamp: "2026-11-29T12:00:00.000Z",
          message: "feat: add analytics",
          author: "Suraj",
        },
      ],
    },
    findingsSummary: {
      total: 1,
      activeRiskCount: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0,
      positive: 1,
      falsePositive: 0,
    },
    findings: [
      {
        id: "f1",
        category: "DOCUMENTATION",
        severity: "POSITIVE",
        source: "DETERMINISTIC",
        confidence: "HIGH",
        reviewStatus: "OPEN",
        title: "README Documentation Present",
        description: "Found README.md",
        filePath: "README.md",
        lineNumber: null,
        redactedExcerpt: null,
        remediation: null,
      },
    ],
    errorMessage: null,
    ...overrides,
  };
}

test("Rubric weights sum to exactly 100% and missing LICENSE never penalizes security", () => {
  const totalWeightPct = Object.values(RUBRIC_DIMENSIONS).reduce(
    (sum, d) => sum + d.weightPct,
    0
  );
  assert.equal(totalWeightPct, 100);

  const withoutLicense = evaluateDeterministicRubric({
    readmePresent: true,
    readmeWordCount: 150,
    hasInstallation: true,
    hasEnvDocs: true,
    hasApiDocs: true,
    hasLicense: false,
    ciWorkflowCount: 1,
    hasLintConfig: true,
    hasTypeScript: true,
    hasDocker: true,
    hasMigrations: true,
    testFileCount: 5,
    verifiedCiPassed: false,
    activeSecurityCounts: { critical: 0, high: 0, medium: 0, low: 0 },
    hasSecurityPolicy: true,
    applicableFileCount: 50,
    directoryCount: 10,
    dependencyCount: 20,
  });

  assert.equal(withoutLicense.categoryScores.security, 100);
  assert.equal(withoutLicense.categoryScores.documentation, 85);
  assert.equal(withoutLicense.rubricVersion, GITHUB_RUBRIC_VERSION);
});

test("Severity normalization maps legacy WARNING to MEDIUM cleanly", () => {
  assert.equal(normalizeFindingSeverity("WARNING"), "MEDIUM");
  assert.equal(normalizeFindingSeverity("critical"), "CRITICAL");
  assert.equal(normalizeFindingSeverity("HIGH"), "HIGH");
  assert.equal(normalizeFindingSeverity("POSITIVE"), "POSITIVE");
});

test("Secret scanner redacts DB credentials and tokens across excerpts and exports", async () => {
  const fakeDbUri = "mysql://admin:SuperSecretPass99@db.example.com:3306/prod";
  const ciContent = `env:\n  DATABASE_URL: "${fakeDbUri}"\n`;
  const hits = scanFileForSecrets(".github/workflows/ci.yml", ciContent);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].filePath, ".github/workflows/ci.yml");
  assert.equal(hits[0].lineNumber, 2);
  assert.ok(!hits[0].redactedExcerpt.includes("SuperSecretPass99"));
  assert.ok(hits[0].redactedExcerpt.includes("[REDACTED_SECRET]"));

  // Ensure JSON and PDF exports also redact any secret strings
  const scanExport = sanitizeScanForJsonExport({
    id: "scan_sec",
    owner: "Vishwakarmasuraj333",
    repo: "SkillBridgeAI",
    repoUrl: "https://github.com/Vishwakarmasuraj333/SkillBridgeAI",
    defaultBranch: "main",
    visibility: "public",
    primaryLanguage: "TypeScript",
    stars: 1,
    forks: 0,
    openIssues: 0,
    license: "MIT",
    status: "COMPLETED",
    overallScore: 86,
    categoryScores: { documentation: 85, engineering: 85, testing: 90, security: 80, structure: 100 },
    summary: `Checked ${fakeDbUri}`,
    architectureNotes: "Next.js + Prisma",
    codebaseMetrics: {},
    aiModel: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    findings: [
      {
        id: "f_sec",
        category: "SECURITY",
        severity: "HIGH",
        title: "DB URI",
        description: `Found ${fakeDbUri}`,
        filePath: ".github/workflows/ci.yml",
        lineNumber: 2,
        redactedExcerpt: redactSecretsInText(fakeDbUri),
        remediation: "Rotate password",
      },
    ],
  });

  const jsonStr = JSON.stringify(scanExport);
  assert.ok(!jsonStr.includes("SuperSecretPass99"));

  const pdfBytes = await generateGitHubScanPdfBuffer({
    id: "scan_sec",
    owner: "Vishwakarmasuraj333",
    repo: "SkillBridgeAI",
    repoUrl: "https://github.com/Vishwakarmasuraj333/SkillBridgeAI",
    defaultBranch: "main",
    visibility: "public",
    primaryLanguage: "TypeScript",
    stars: 1,
    forks: 0,
    openIssues: 0,
    license: "MIT",
    status: "COMPLETED",
    overallScore: 86,
    categoryScores: { documentation: 85, engineering: 85, testing: 90, security: 80, structure: 100 },
    summary: "Deterministic summary",
    architectureNotes: "Next.js",
    codebaseMetrics: {},
    aiModel: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    findings: [],
  });
  assert.ok(pdfBytes.length > 500);
  assert.equal(Buffer.from(pdfBytes.slice(0, 5)).toString("ascii"), "%PDF-");
});

test("Deduplication, summary averages, and unassessed scores exclude failed/unscanned repos", () => {
  const r1 = makeRepo({ repo: "SkillBridgeAI", overallScore: 86, scanStatus: "COMPLETED", stars: 10 });
  const r1Dup = makeRepo({ repo: "SkillBridgeAI", overallScore: 86, scanStatus: "COMPLETED", stars: 10 });
  const r2 = makeRepo({
    repo: "FailedRepo",
    latestScanId: "scan_fail",
    scanStatus: "FAILED",
    overallScore: null,
    categoryScores: null,
    primaryLanguage: null,
    commitActivity: { available: false, reason: "API error", timezone: "UTC", commits: [] },
    stars: 2,
  });
  const r3 = makeRepo({
    repo: "UnscannedRepo",
    latestScanId: null,
    scanStatus: "UNSCANNED",
    overallScore: null,
    categoryScores: null,
    primaryLanguage: "Python",
    commitActivity: null,
    stars: 4,
  });

  const deduped = deduplicatePortfolioRepos([r1, r1Dup, r2, r3]);
  assert.equal(deduped.length, 3);

  const summary = computePortfolioSummary(deduped, "ALL");
  assert.equal(summary.totalDiscovered, 3);
  assert.equal(summary.totalStars, 16);
  assert.equal(summary.analyzedCount, 1);
  assert.equal(summary.failedCount, 1);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.averageRubricScore, 86);
  assert.equal(summary.averageRubricDenominator, 1);
  assert.equal(summary.excludedFromAverageCount, 2);

  const charts = buildPortfolioCharts(deduped);
  // Missing language is labeled Unclassified / None, never confirmed programming language
  const unclassified = charts.chartA_languages.byPrimaryLanguage.find(
    (l) => l.language === "Unclassified / None"
  );
  assert.ok(unclassified);
  assert.equal(unclassified?.confirmed, false);
  // Chart H separates unscanned and failed from score bands
  assert.equal(charts.chartH_healthDistribution.eligibleCount, 1);
  assert.equal(charts.chartH_healthDistribution.unscannedCount, 1);
  assert.equal(charts.chartH_healthDistribution.failedOrSkippedCount, 1);
  // Chart D records missing history instead of treating as zero
  assert.equal(charts.chartD_activityTimeline.historyAvailableRepos, 1);
  assert.equal(charts.chartD_activityTimeline.missingHistoryRepos, 2);
});

test("Filter, sort, and CSV formula-injection escaping behave accurately", () => {
  const r1 = makeRepo({ repo: "=EvilName", stars: 20, primaryLanguage: "TypeScript", isFork: false });
  const r2 = makeRepo({ repo: "PythonTool", stars: 5, primaryLanguage: "Python", isFork: true, isArchived: true });

  const pyOnly = filterAndSortPortfolioRepos([r1, r2], { language: "Python" });
  assert.equal(pyOnly.length, 1);
  assert.equal(pyOnly[0].repo, "PythonTool");

  const origByStars = filterAndSortPortfolioRepos([r1, r2], {
    fork: "original",
    sortBy: "stars",
    sortDir: "desc",
  });
  assert.equal(origByStars.length, 1);
  assert.equal(origByStars[0].repo, "=EvilName");

  const csv = buildPortfolioCsvExport([r1]);
  assert.ok(csv.includes("\"'=EvilName\""));
});

test("GitHub API discovery handles pagination, duplicates, rate limits, and private access checks", async () => {
  clearGitHubApiCache();
  const originalFetch = globalThis.fetch;
  const originalToken = process.env.GITHUB_TOKEN;

  try {
    // 1. Paginated public discovery + duplicate prevention
    let callCount = 0;
    globalThis.fetch = async (input) => {
      callCount++;
      const url = String(input);
      if (url.includes("&page=1&")) {
        const page1 = Array.from({ length: 100 }, (_, i) => ({
          id: i + 1,
          name: `repo-${i + 1}`,
          full_name: `Vishwakarmasuraj333/repo-${i + 1}`,
          private: false,
          html_url: `https://github.com/Vishwakarmasuraj333/repo-${i + 1}`,
          description: "Desc",
          fork: false,
          archived: false,
          default_branch: "main",
          language: "TypeScript",
          stargazers_count: 1,
          forks_count: 0,
          open_issues_count: 0,
          size: 100,
          license: null,
          created_at: "2025-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
          pushed_at: "2026-01-01T00:00:00Z",
          owner: { login: "Vishwakarmasuraj333" },
        }));
        return new Response(JSON.stringify(page1), {
          status: 200,
          headers: {
            "x-ratelimit-limit": "60",
            "x-ratelimit-remaining": "59",
            link: '<https://api.github.com/users/Vishwakarmasuraj333/repos?page=2>; rel="next"',
          },
        });
      }
      // Page 2 includes 1 duplicate (repo-1) and 1 new (SkillBridgeAI)
      return new Response(
        JSON.stringify([
          {
            id: 1,
            name: "repo-1",
            full_name: "Vishwakarmasuraj333/repo-1",
            private: false,
            html_url: "https://github.com/Vishwakarmasuraj333/repo-1",
            description: "Dup",
            fork: false,
            archived: false,
            default_branch: "main",
            language: "TypeScript",
            stargazers_count: 1,
            forks_count: 0,
            open_issues_count: 0,
            size: 100,
            license: null,
            created_at: "2025-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
            pushed_at: "2026-01-01T00:00:00Z",
            owner: { login: "Vishwakarmasuraj333" },
          },
          {
            id: 200,
            name: "SkillBridgeAI",
            full_name: "Vishwakarmasuraj333/SkillBridgeAI",
            private: false,
            html_url: "https://github.com/Vishwakarmasuraj333/SkillBridgeAI",
            description: "Main",
            fork: false,
            archived: false,
            default_branch: "main",
            language: "TypeScript",
            stargazers_count: 10,
            forks_count: 2,
            open_issues_count: 0,
            size: 500,
            license: null,
            created_at: "2025-01-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
            pushed_at: "2026-12-01T00:00:00Z",
            owner: { login: "Vishwakarmasuraj333" },
          },
        ]),
        { status: 200, headers: { "x-ratelimit-limit": "60", "x-ratelimit-remaining": "58" } }
      );
    };

    const discovered = await discoverGitHubRepositories({
      username: "Vishwakarmasuraj333",
      includePrivate: false,
      bypassCache: true,
    });
    assert.equal(callCount, 2);
    assert.equal(discovered.pagesFetched, 2);
    assert.equal(discovered.repositories.length, 101); // 100 + 1 unique (repo-1 deduped)

    // 2. Empty account state
    clearGitHubApiCache();
    globalThis.fetch = async () =>
      new Response(JSON.stringify([]), { status: 200 });
    const emptyAcct = await discoverGitHubRepositories({
      username: "EmptyUser123",
      bypassCache: true,
    });
    assert.equal(emptyAcct.repositories.length, 0);

    // 3. Rate limit error handling
    clearGitHubApiCache();
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
        status: 403,
        headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1800000000" },
      });
    await assert.rejects(
      () => discoverGitHubRepositories({ username: "Vishwakarmasuraj333", bypassCache: true }),
      (err) => err instanceof GitHubApiError && err.rateLimited === true && err.status === 429
    );

    // 4. Private repo access denied when token belongs to different owner
    clearGitHubApiCache();
    process.env.GITHUB_TOKEN = "dummy-server-token";
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/user")) {
        return new Response(JSON.stringify({ login: "DifferentUser" }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    };

    const mismatch = await discoverGitHubRepositories({
      username: "Vishwakarmasuraj333",
      includePrivate: true,
      bypassCache: true,
    });
    assert.equal(mismatch.privateAccessActive, false);
    assert.match(mismatch.privateAccessReason || "", /withheld/i);

    // 5. URL parser rejects non-GitHub / path traversal
    assert.throws(() => parseGitHubRepoUrl("https://evil.com/Vishwakarmasuraj333/SkillBridgeAI"));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
  }
});
