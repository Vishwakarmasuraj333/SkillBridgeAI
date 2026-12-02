import type {
  NormalizedPortfolioRepo,
  PortfolioAnalyticsSummary,
  PortfolioChartsPayload,
  RepoScanStatus,
} from "@/lib/github/portfolio";
import type { CanonicalFindingSeverity } from "@/lib/github/rubric";

export type {
  NormalizedPortfolioRepo,
  PortfolioAnalyticsSummary,
  PortfolioChartsPayload,
  RepoScanStatus,
  CanonicalFindingSeverity,
};

export interface PortfolioApiResponse {
  username: string;
  savedDefaultUsername?: string;
  requiresUsername?: boolean;
  fetchedAt: string | null;
  pagesFetched: number;
  includePrivateRequested: boolean;
  privateAccessActive: boolean;
  privateAccessReason: string | null;
  hasServerToken: boolean;
  rateLimit: {
    limit: number | null;
    remaining: number | null;
    resetAt: string | null;
    authenticated: boolean;
  };
  apiWarning: string | null;
  summary: PortfolioAnalyticsSummary;
  charts: PortfolioChartsPayload;
  allRepoOptions: Array<{
    key: string;
    owner: string;
    repo: string;
    fullName: string;
    scanId: string | null;
    scanStatus: RepoScanStatus;
    overallScore: number | null;
    primaryLanguage: string | null;
  }>;
  repositories: NormalizedPortfolioRepo[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  latestJob: ScanJobRecord | null;
}

export interface ScanJobRecord {
  id: string;
  targetUsername: string;
  status: "QUEUED" | "RUNNING" | "COMPLETED" | "PARTIAL" | "CANCELLED" | "FAILED";
  totalRepos: number;
  queuedCount: number;
  runningCount: number;
  completedCount: number;
  failedCount: number;
  skippedCount: number;
  concurrency: number;
  cancelRequested: boolean;
  items: Array<{
    key: string;
    owner: string;
    repo: string;
    repoUrl: string;
    status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED" | "CANCELLED";
    scanId?: string | null;
    error?: string | null;
    cached?: boolean;
  }> | null;
  startedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
}

export interface RepoDetailFinding {
  id: string;
  category: string;
  severity: string;
  source?: string;
  confidence?: string;
  reviewStatus?: string;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  title: string;
  description: string;
  filePath: string | null;
  lineNumber: number | null;
  redactedExcerpt?: string | null;
  remediation: string | null;
}

export interface RepoDetailScan {
  id: string;
  owner: string;
  repo: string;
  repoUrl: string;
  defaultBranch: string;
  visibility: string;
  primaryLanguage: string | null;
  languages: Record<string, number> | null;
  stars: number;
  forks: number;
  openIssues: number;
  license: string | null;
  status: string;
  rubricVersion?: string;
  scanScope?: string;
  overallScore: number;
  categoryScores: Record<string, number> | null;
  methodology?: {
    rubricVersion: string;
    overallScore: number;
    dimensions: Array<{
      dimension: string;
      label: string;
      score: number;
      weightPct: number;
      assessed: boolean;
      evidence: string[];
      limitations: string;
    }>;
    methodologySummary: string;
  } | null;
  commitActivity?: {
    available: boolean;
    reason?: string;
    timezone: string;
    commits: Array<{ sha: string; timestamp: string; message: string; author: string }>;
  } | null;
  testExecution?: {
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
  } | null;
  summary: string | null;
  architectureNotes: string | null;
  skillEvidence: Array<{ skill: string; evidenceFiles: string[] }> | null;
  interviewQuestions: string[] | null;
  readmeReview: Record<string, unknown> | null;
  codebaseMetrics: Record<string, unknown> | null;
  aiModel: string | null;
  aiStatus?: string;
  durationMs?: number | null;
  errorMessage?: string | null;
  createdAt: string;
  scannedAt?: string;
  findings: RepoDetailFinding[];
}
