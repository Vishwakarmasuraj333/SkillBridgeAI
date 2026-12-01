import {
  GITHUB_RUBRIC_VERSION,
  normalizeFindingSeverity,
  RUBRIC_DIMENSIONS,
  type CanonicalFindingSeverity,
} from "./rubric";

export type RepoScanStatus =
  | "UNSCANNED"
  | "QUEUED"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "SKIPPED"
  | "UNAVAILABLE"
  | "CANCELLED";

export interface NormalizedPortfolioRepo {
  key: string; // canonical lowercase "owner/repo"
  snapshotId: string | null;
  owner: string;
  repo: string;
  fullName: string;
  repoUrl: string;
  description: string | null;
  visibility: "public" | "private";
  isPrivate: boolean;
  isFork: boolean;
  isArchived: boolean;
  defaultBranch: string;
  primaryLanguage: string | null;
  languages: Record<string, number>;
  sizeKb: number | null;
  stars: number;
  forks: number;
  openIssues: number | null;
  license: string | null;
  topics: string[];
  repoCreatedAt: string | null;
  repoUpdatedAt: string | null;
  pushedAt: string | null;
  lastFetchedAt: string | null;
  // Latest scan info
  latestScanId: string | null;
  scanStatus: RepoScanStatus;
  scanScope: string | null;
  scannedAt: string | null;
  rubricVersion: string | null;
  overallScore: number | null;
  categoryScores: {
    documentation: number | null;
    engineering: number | null;
    testing: number | null;
    security: number | null;
    structure: number | null;
  } | null;
  aiStatus: string | null;
  totalFiles: number | null;
  testFileCount: number | null;
  ciWorkflowCount: number | null;
  verifiedCiPassed: boolean | null;
  commitActivity: {
    available: boolean;
    reason?: string;
    timezone: string;
    commits: Array<{ sha: string; timestamp: string; message: string; author: string }>;
  } | null;
  findingsSummary: {
    total: number;
    activeRiskCount: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
    positive: number;
    falsePositive: number;
  };
  findings: Array<{
    id: string;
    category: string;
    severity: CanonicalFindingSeverity;
    source: string;
    confidence: string;
    reviewStatus: string;
    title: string;
    description: string;
    filePath: string | null;
    lineNumber: number | null;
    redactedExcerpt: string | null;
    remediation: string | null;
  }>;
  errorMessage: string | null;
}

export interface PortfolioFilterOptions {
  search?: string;
  language?: string;
  visibility?: "ALL" | "public" | "private";
  archived?: "ALL" | "active" | "archived";
  fork?: "ALL" | "original" | "fork";
  scanStatus?: "ALL" | RepoScanStatus;
  severity?: "ALL" | CanonicalFindingSeverity;
  minScore?: number | null;
  maxScore?: number | null;
  dateRangeDays?: 7 | 30 | 90 | 365 | "ALL";
  sortBy?: "updated" | "stars" | "forks" | "name" | "created" | "score";
  sortDir?: "asc" | "desc";
}

export const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#06b6d4",
  JavaScript: "#f59e0b",
  Python: "#10b981",
  HTML: "#f97316",
  CSS: "#8b5cf6",
  Java: "#ef4444",
  Go: "#14b8a6",
  Rust: "#fb7185",
  "C++": "#ec4899",
  C: "#64748b",
  Shell: "#22c55e",
  "Unclassified / None": "#64748b",
};

export function getLanguageColor(language: string, index = 0): string {
  if (LANGUAGE_COLORS[language]) return LANGUAGE_COLORS[language];
  const fallbackPalette = ["#10b981", "#06b6d4", "#f97316", "#f43f5e", "#f59e0b", "#22c55e", "#8b5cf6"];
  return fallbackPalette[index % fallbackPalette.length];
}

export const SEVERITY_COLORS: Record<CanonicalFindingSeverity, string> = {
  CRITICAL: "#ef4444",
  HIGH: "#f97316",
  MEDIUM: "#f59e0b",
  LOW: "#06b6d4",
  INFO: "#64748b",
  POSITIVE: "#10b981",
};

export function deduplicatePortfolioRepos(
  repos: NormalizedPortfolioRepo[]
): NormalizedPortfolioRepo[] {
  const map = new Map<string, NormalizedPortfolioRepo>();
  for (const r of repos) {
    const key = `${r.owner}/${r.repo}`.toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...r, key });
      continue;
    }
    // Prefer entry with latest scan or fresher snapshot
    const existingScoreRank = existing.latestScanId ? 1 : 0;
    const nextScoreRank = r.latestScanId ? 1 : 0;
    if (nextScoreRank > existingScoreRank) {
      map.set(key, { ...r, key });
    }
  }
  return Array.from(map.values());
}

export function filterAndSortPortfolioRepos(
  repos: NormalizedPortfolioRepo[],
  opts: PortfolioFilterOptions
): NormalizedPortfolioRepo[] {
  const q = (opts.search || "").trim().toLowerCase();
  const langFilter = opts.language && opts.language !== "ALL" ? opts.language : null;
  const visFilter = opts.visibility && opts.visibility !== "ALL" ? opts.visibility : null;
  const archFilter = opts.archived && opts.archived !== "ALL" ? opts.archived : null;
  const forkFilter = opts.fork && opts.fork !== "ALL" ? opts.fork : null;
  const statusFilter = opts.scanStatus && opts.scanStatus !== "ALL" ? opts.scanStatus : null;
  const sevFilter = opts.severity && opts.severity !== "ALL" ? opts.severity : null;

  let cutoffMs: number | null = null;
  if (opts.dateRangeDays && opts.dateRangeDays !== "ALL") {
    cutoffMs = Date.now() - opts.dateRangeDays * 24 * 60 * 60 * 1000;
  }

  const filtered = repos.filter((r) => {
    if (q) {
      const hay = `${r.fullName} ${r.description || ""} ${r.primaryLanguage || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (langFilter) {
      const repoLang = r.primaryLanguage || "Unclassified / None";
      if (repoLang !== langFilter) return false;
    }
    if (visFilter && r.visibility !== visFilter) return false;
    if (archFilter === "active" && r.isArchived) return false;
    if (archFilter === "archived" && !r.isArchived) return false;
    if (forkFilter === "original" && r.isFork) return false;
    if (forkFilter === "fork" && !r.isFork) return false;
    if (statusFilter && r.scanStatus !== statusFilter) return false;

    if (sevFilter) {
      const hasSev = r.findings.some(
        (f) => f.severity === sevFilter && f.reviewStatus !== "FALSE_POSITIVE"
      );
      if (!hasSev) return false;
    }

    if (opts.minScore !== null && opts.minScore !== undefined) {
      if (r.overallScore === null || r.overallScore < opts.minScore) return false;
    }
    if (opts.maxScore !== null && opts.maxScore !== undefined) {
      if (r.overallScore === null || r.overallScore > opts.maxScore) return false;
    }

    if (cutoffMs !== null) {
      const ts = r.repoUpdatedAt || r.pushedAt || r.scannedAt;
      if (!ts || new Date(ts).getTime() < cutoffMs) return false;
    }

    return true;
  });

  const sortBy = opts.sortBy || "updated";
  const dir = opts.sortDir === "asc" ? 1 : -1;

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case "stars":
        return (a.stars - b.stars) * dir;
      case "forks":
        return (a.forks - b.forks) * dir;
      case "name":
        return a.repo.localeCompare(b.repo) * dir;
      case "created":
        return (
          ((a.repoCreatedAt ? Date.parse(a.repoCreatedAt) : 0) -
            (b.repoCreatedAt ? Date.parse(b.repoCreatedAt) : 0)) *
          dir
        );
      case "score": {
        const sa = a.overallScore ?? -1;
        const sb = b.overallScore ?? -1;
        return (sa - sb) * dir;
      }
      case "updated":
      default:
        return (
          ((a.repoUpdatedAt ? Date.parse(a.repoUpdatedAt) : 0) -
            (b.repoUpdatedAt ? Date.parse(b.repoUpdatedAt) : 0)) *
          dir
        );
    }
  });
}

export interface PortfolioAnalyticsSummary {
  scopeNote: string;
  totalDiscovered: number;
  publicCount: number;
  privateCount: number;
  forkCount: number;
  originalCount: number;
  archivedCount: number;
  totalStars: number;
  totalForks: number;
  totalOpenIssues: number | null;
  openIssuesAvailableCount: number;
  uniqueLanguages: string[];
  uniqueLanguageCount: number;
  analyzedCount: number;
  pendingCount: number;
  succeededCount: number;
  failedCount: number;
  skippedOrUnavailableCount: number;
  averageRubricScore: number | null;
  averageRubricDenominator: number;
  excludedFromAverageCount: number;
  reposWithHighPriorityFindings: number;
  recentCommitsCount: number;
  recentCommitsReposAvailable: number;
}

export function computePortfolioSummary(
  allRepos: NormalizedPortfolioRepo[],
  dateRangeDays: 7 | 30 | 90 | 365 | "ALL" = 30
): PortfolioAnalyticsSummary {
  const uniqueRepos = deduplicatePortfolioRepos(allRepos);
  const totalDiscovered = uniqueRepos.length;

  let publicCount = 0;
  let privateCount = 0;
  let forkCount = 0;
  let originalCount = 0;
  let archivedCount = 0;
  let totalStars = 0;
  let totalForks = 0;
  let openIssuesSum = 0;
  let openIssuesAvailableCount = 0;

  const langSet = new Set<string>();
  let succeededCount = 0;
  let failedCount = 0;
  let skippedOrUnavailableCount = 0;
  let pendingCount = 0;

  const eligibleScores: number[] = [];
  let reposWithHighPriorityFindings = 0;
  let recentCommitsCount = 0;
  let recentCommitsReposAvailable = 0;

  const cutoffMs =
    dateRangeDays === "ALL" ? null : Date.now() - dateRangeDays * 24 * 60 * 60 * 1000;

  for (const r of uniqueRepos) {
    if (r.isPrivate) privateCount++;
    else publicCount++;

    if (r.isFork) forkCount++;
    else originalCount++;

    if (r.isArchived) archivedCount++;

    totalStars += r.stars;
    totalForks += r.forks;

    if (r.openIssues !== null && r.openIssues !== undefined) {
      openIssuesSum += r.openIssues;
      openIssuesAvailableCount++;
    }

    if (r.primaryLanguage) {
      langSet.add(r.primaryLanguage);
    }

    if (r.scanStatus === "COMPLETED") {
      succeededCount++;
      if (r.overallScore !== null && r.overallScore !== undefined) {
        eligibleScores.push(r.overallScore);
      }
    } else if (r.scanStatus === "FAILED") {
      failedCount++;
    } else if (
      r.scanStatus === "SKIPPED" ||
      r.scanStatus === "UNAVAILABLE" ||
      r.scanStatus === "CANCELLED"
    ) {
      skippedOrUnavailableCount++;
    } else {
      pendingCount++;
    }

    if (r.findingsSummary.critical > 0 || r.findingsSummary.high > 0) {
      reposWithHighPriorityFindings++;
    }

    if (r.commitActivity?.available) {
      recentCommitsReposAvailable++;
      for (const c of r.commitActivity.commits) {
        const ts = Date.parse(c.timestamp);
        if (!Number.isNaN(ts) && (cutoffMs === null || ts >= cutoffMs)) {
          recentCommitsCount++;
        }
      }
    }
  }

  const averageRubricDenominator = eligibleScores.length;
  const averageRubricScore =
    averageRubricDenominator > 0
      ? Math.round(
          eligibleScores.reduce((acc, s) => acc + s, 0) / averageRubricDenominator
        )
      : null;

  return {
    scopeNote:
      "Aggregates deduplicated across discovered GitHub repositories. Average rubric score includes COMPLETED scans only; failed, pending, and unscanned repositories are excluded.",
    totalDiscovered,
    publicCount,
    privateCount,
    forkCount,
    originalCount,
    archivedCount,
    totalStars,
    totalForks,
    totalOpenIssues: openIssuesAvailableCount > 0 ? openIssuesSum : null,
    openIssuesAvailableCount,
    uniqueLanguages: Array.from(langSet).sort(),
    uniqueLanguageCount: langSet.size,
    analyzedCount: succeededCount,
    pendingCount,
    succeededCount,
    failedCount,
    skippedOrUnavailableCount,
    averageRubricScore,
    averageRubricDenominator,
    excludedFromAverageCount: totalDiscovered - averageRubricDenominator,
    reposWithHighPriorityFindings,
    recentCommitsCount,
    recentCommitsReposAvailable,
  };
}

export interface PortfolioChartsPayload {
  chartA_languages: {
    byPrimaryLanguage: Array<{
      language: string;
      count: number;
      percentage: number;
      color: string;
      confirmed: boolean;
    }>;
    byCodeBytes: Array<{
      language: string;
      bytes: number;
      percentage: number;
      color: string;
    }>;
    scannedReposWithBytes: number;
    note: string;
  };
  chartB_qualityComparison: {
    rubricVersion: string;
    repositories: Array<{
      key: string;
      repo: string;
      scanId: string | null;
      scanStatus: RepoScanStatus;
      rubricVersion: string | null;
      scannedAt: string | null;
      assessed: boolean;
      documentation: number | null;
      engineering: number | null;
      testing: number | null;
      security: number | null;
      structure: number | null;
      overallScore: number | null;
    }>;
  };
  chartC_engineeringProfile: {
    definitions: Array<{
      dimension: string;
      label: string;
      weightPct: number;
      description: string;
    }>;
  };
  chartD_activityTimeline: {
    timezone: "UTC";
    granularity: "daily" | "weekly";
    periodLabel: string;
    historyAvailableRepos: number;
    missingHistoryRepos: number;
    totalCommitsInWindow: number;
    series: Array<{ date: string; commits: number }>;
    note: string;
  };
  chartE_footprint: {
    bySizeKb: Array<{
      name: string;
      fullName: string;
      sizeKb: number;
      language: string;
      color: string;
      scanId: string | null;
    }>;
    byLanguageCount: Array<{
      name: string;
      count: number;
      color: string;
    }>;
    sizeUnitNote: string;
  };
  chartF_findingsSeverity: {
    totals: Array<{ severity: CanonicalFindingSeverity; count: number; color: string }>;
    byRepository: Array<{
      key: string;
      repo: string;
      scanId: string | null;
      CRITICAL: number;
      HIGH: number;
      MEDIUM: number;
      LOW: number;
      INFO: number;
      POSITIVE: number;
    }>;
    byCategory: Array<{ category: string; count: number }>;
    falsePositiveCount: number;
    disclaimer: string;
  };
  chartG_testingAndCi: {
    repositories: Array<{
      key: string;
      repo: string;
      scanId: string | null;
      testFilesDetected: number;
      ciWorkflowsDetected: number;
      verifiedPassedRuns: number;
    }>;
    coverageMeasured: boolean;
    disclaimer: string;
  };
  chartH_healthDistribution: {
    bands: Array<{
      bandId: string;
      label: string;
      min: number;
      max: number;
      count: number;
      color: string;
    }>;
    unscannedCount: number;
    failedOrSkippedCount: number;
    eligibleCount: number;
  };
}

function getIsoWeekStartUtc(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
  d.setUTCDate(diff);
  return d.toISOString().slice(0, 10);
}

export function buildPortfolioCharts(
  allRepos: NormalizedPortfolioRepo[],
  options?: {
    activityDays?: 7 | 30 | 90 | 365 | "ALL";
    activityGranularity?: "daily" | "weekly";
    healthBands?: Array<{ bandId: string; label: string; min: number; max: number; color: string }>;
  }
): PortfolioChartsPayload {
  const repos = deduplicatePortfolioRepos(allRepos);
  const total = repos.length;

  // Chart A: Primary language + code bytes
  const primaryCounts = new Map<string, number>();
  const byteTotals = new Map<string, number>();
  let scannedReposWithBytes = 0;

  for (const r of repos) {
    const langLabel = r.primaryLanguage ? r.primaryLanguage : "Unclassified / None";
    primaryCounts.set(langLabel, (primaryCounts.get(langLabel) || 0) + 1);

    const langEntries = Object.entries(r.languages || {});
    if (langEntries.length > 0) {
      scannedReposWithBytes++;
      for (const [lang, bytes] of langEntries) {
        if (typeof bytes === "number" && bytes > 0) {
          byteTotals.set(lang, (byteTotals.get(lang) || 0) + bytes);
        }
      }
    }
  }

  const byPrimaryLanguage = Array.from(primaryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([language, count], idx) => ({
      language,
      count,
      percentage: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
      color: getLanguageColor(language, idx),
      confirmed: language !== "Unclassified / None",
    }));

  const totalBytes = Array.from(byteTotals.values()).reduce((a, b) => a + b, 0);
  const byCodeBytes = Array.from(byteTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([language, bytes], idx) => ({
      language,
      bytes,
      percentage: totalBytes > 0 ? Math.round((bytes / totalBytes) * 1000) / 10 : 0,
      color: getLanguageColor(language, idx),
    }));

  // Chart B: Quality Comparison
  const qualityRepos = repos.map((r) => ({
    key: r.key,
    repo: r.repo,
    scanId: r.latestScanId,
    scanStatus: r.scanStatus,
    rubricVersion: r.rubricVersion,
    scannedAt: r.scannedAt,
    assessed: r.scanStatus === "COMPLETED" && !!r.categoryScores,
    documentation: r.categoryScores?.documentation ?? null,
    engineering: r.categoryScores?.engineering ?? null,
    testing: r.categoryScores?.testing ?? null,
    security: r.categoryScores?.security ?? null,
    structure: r.categoryScores?.structure ?? null,
    overallScore: r.overallScore,
  }));

  // Chart D: Activity Timeline
  const granularity = options?.activityGranularity || "weekly";
  const activityDays = options?.activityDays ?? 90;
  const cutoffMs =
    activityDays === "ALL" ? null : Date.now() - activityDays * 24 * 60 * 60 * 1000;
  const bucketMap = new Map<string, number>();
  let historyAvailableRepos = 0;
  let missingHistoryRepos = 0;
  let totalCommitsInWindow = 0;

  for (const r of repos) {
    if (r.commitActivity?.available) {
      historyAvailableRepos++;
      for (const c of r.commitActivity.commits) {
        const dt = new Date(c.timestamp);
        if (Number.isNaN(dt.getTime())) continue;
        if (cutoffMs !== null && dt.getTime() < cutoffMs) continue;
        totalCommitsInWindow++;
        const key =
          granularity === "daily" ? dt.toISOString().slice(0, 10) : getIsoWeekStartUtc(dt);
        bucketMap.set(key, (bucketMap.get(key) || 0) + 1);
      }
    } else {
      missingHistoryRepos++;
    }
  }

  const activitySeries = Array.from(bucketMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, commits]) => ({ date, commits }));

  // Chart E: Footprint
  const bySizeKb = repos
    .filter((r) => r.sizeKb !== null && r.sizeKb > 0)
    .sort((a, b) => (b.sizeKb || 0) - (a.sizeKb || 0))
    .slice(0, 24)
    .map((r, idx) => ({
      name: r.repo,
      fullName: r.fullName,
      sizeKb: r.sizeKb || 0,
      language: r.primaryLanguage || "Unclassified / None",
      color: getLanguageColor(r.primaryLanguage || "Unclassified / None", idx),
      scanId: r.latestScanId,
    }));

  const byLanguageCount = byPrimaryLanguage.map((item) => ({
    name: item.language,
    count: item.count,
    color: item.color,
  }));

  // Chart F: Findings Severity
  const sevTotals: Record<CanonicalFindingSeverity, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    INFO: 0,
    POSITIVE: 0,
  };
  const catMap = new Map<string, number>();
  let falsePositiveCount = 0;
  const byRepoFindings: PortfolioChartsPayload["chartF_findingsSeverity"]["byRepository"] = [];

  for (const r of repos) {
    if (r.scanStatus !== "COMPLETED") continue;
    const row = {
      key: r.key,
      repo: r.repo,
      scanId: r.latestScanId,
      CRITICAL: 0,
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0,
      INFO: 0,
      POSITIVE: 0,
    };
    for (const f of r.findings) {
      if (f.reviewStatus === "FALSE_POSITIVE") {
        falsePositiveCount++;
        continue;
      }
      const sev = normalizeFindingSeverity(f.severity);
      sevTotals[sev]++;
      row[sev]++;
      catMap.set(f.category, (catMap.get(f.category) || 0) + 1);
    }
    byRepoFindings.push(row);
  }

  // Chart G: Testing & CI
  const testingRepos = repos
    .filter((r) => r.scanStatus === "COMPLETED")
    .map((r) => ({
      key: r.key,
      repo: r.repo,
      scanId: r.latestScanId,
      testFilesDetected: r.testFileCount ?? 0,
      ciWorkflowsDetected: r.ciWorkflowCount ?? 0,
      verifiedPassedRuns: r.verifiedCiPassed ? 1 : 0,
    }));

  // Chart H: Health Distribution
  const defaultBands = options?.healthBands || [
    { bandId: "critical", label: "0–39 (Needs Work)", min: 0, max: 39, color: "#ef4444" },
    { bandId: "developing", label: "40–59 (Developing)", min: 40, max: 59, color: "#f59e0b" },
    { bandId: "solid", label: "60–79 (Solid)", min: 60, max: 79, color: "#06b6d4" },
    { bandId: "strong", label: "80–100 (Strong)", min: 80, max: 100, color: "#10b981" },
  ];

  const bandCounts = defaultBands.map((b) => ({ ...b, count: 0 }));
  let unscannedCount = 0;
  let failedOrSkippedCount = 0;
  let eligibleCount = 0;

  for (const r of repos) {
    if (r.scanStatus === "COMPLETED" && r.overallScore !== null) {
      eligibleCount++;
      const matched = bandCounts.find(
        (b) => r.overallScore! >= b.min && r.overallScore! <= b.max
      );
      if (matched) matched.count++;
    } else if (
      r.scanStatus === "FAILED" ||
      r.scanStatus === "SKIPPED" ||
      r.scanStatus === "UNAVAILABLE" ||
      r.scanStatus === "CANCELLED"
    ) {
      failedOrSkippedCount++;
    } else {
      unscannedCount++;
    }
  }

  return {
    chartA_languages: {
      byPrimaryLanguage,
      byCodeBytes,
      scannedReposWithBytes,
      note: "GitHub's primary language reflects only the largest detected byte share per repository, not a full multi-language breakdown. Unclassified repositories have no language detected by GitHub.",
    },
    chartB_qualityComparison: {
      rubricVersion: GITHUB_RUBRIC_VERSION,
      repositories: qualityRepos,
    },
    chartC_engineeringProfile: {
      definitions: Object.values(RUBRIC_DIMENSIONS).map((d) => ({
        dimension: d.key,
        label: d.label,
        weightPct: d.weightPct,
        description: d.description,
      })),
    },
    chartD_activityTimeline: {
      timezone: "UTC",
      granularity,
      periodLabel: activityDays === "ALL" ? "All fetched commit history" : `Last ${activityDays} days`,
      historyAvailableRepos,
      missingHistoryRepos,
      totalCommitsInWindow,
      series: activitySeries,
      note:
        missingHistoryRepos > 0
          ? `${missingHistoryRepos} repository(s) have not been scanned or lack commit history; missing history is excluded rather than treated as zero commits.`
          : "All plotted points come from actual GitHub commit timestamps in UTC.",
    },
    chartE_footprint: {
      bySizeKb,
      byLanguageCount,
      sizeUnitNote:
        "Size values represent GitHub-reported repository size in KB (including Git object history and assets), not source-code-only byte counts.",
    },
    chartF_findingsSeverity: {
      totals: (Object.keys(sevTotals) as CanonicalFindingSeverity[]).map((sev) => ({
        severity: sev,
        count: sevTotals[sev],
        color: SEVERITY_COLORS[sev],
      })),
      byRepository: byRepoFindings,
      byCategory: Array.from(catMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      falsePositiveCount,
      disclaimer:
        "Missing optional checks (e.g. LICENSE or SECURITY.md) are informational hygiene items, not confirmed vulnerabilities.",
    },
    chartG_testingAndCi: {
      repositories: testingRepos,
      coverageMeasured: false,
      disclaimer:
        "Test files detected and CI workflow files indicate configuration presence only. Coverage percentages are not displayed unless measured by a CI coverage report.",
    },
    chartH_healthDistribution: {
      bands: bandCounts,
      unscannedCount,
      failedOrSkippedCount,
      eligibleCount,
    },
  };
}
