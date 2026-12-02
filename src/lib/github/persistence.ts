import { prisma } from "@/lib/db";
import type { GitHubRepoApiRecord } from "./client";
import type { GitHubScanResult } from "./analyzer";
import { normalizeFindingSeverity } from "./rubric";
import {
  deduplicatePortfolioRepos,
  type NormalizedPortfolioRepo,
  type RepoScanStatus,
} from "./portfolio";

const SCAN_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours valid cache unless forceRescan

export async function upsertGitHubSnapshots(
  userId: string,
  repos: GitHubRepoApiRecord[],
  fetchedAtIso: string,
  options?: { forceUpdate?: boolean }
) {
  if (repos.length === 0) return [];

  const fetchedAt = new Date(fetchedAtIso);
  const existingRows = await prisma.gitHubRepositorySnapshot.findMany({
    where: { userId },
    select: {
      id: true,
      owner: true,
      repo: true,
      githubId: true,
      description: true,
      defaultBranch: true,
      visibility: true,
      isPrivate: true,
      isFork: true,
      isArchived: true,
      primaryLanguage: true,
      sizeKb: true,
      stars: true,
      forks: true,
      openIssues: true,
      license: true,
      repoUpdatedAt: true,
      pushedAt: true,
      lastFetchedAt: true,
    },
  });
  const existingMap = new Map(
    existingRows.map((row) => [`${row.owner.toLowerCase()}/${row.repo.toLowerCase()}`, row])
  );

  const toCreate: Array<{
    userId: string;
    githubId: number;
    owner: string;
    repo: string;
    fullName: string;
    repoUrl: string;
    description: string | null;
    defaultBranch: string;
    visibility: string;
    isPrivate: boolean;
    isFork: boolean;
    isArchived: boolean;
    primaryLanguage: string | null;
    sizeKb: number;
    stars: number;
    forks: number;
    openIssues: number;
    license: string | null;
    topics: string[];
    repoCreatedAt: Date | null;
    repoUpdatedAt: Date | null;
    pushedAt: Date | null;
    lastFetchedAt: Date;
  }> = [];

  const toUpdate: Array<{
    id: string;
    data: {
      githubId: number;
      fullName: string;
      repoUrl: string;
      description: string | null;
      defaultBranch: string;
      visibility: string;
      isPrivate: boolean;
      isFork: boolean;
      isArchived: boolean;
      primaryLanguage: string | null;
      sizeKb: number;
      stars: number;
      forks: number;
      openIssues: number;
      license: string | null;
      topics: string[];
      repoCreatedAt: Date | null;
      repoUpdatedAt: Date | null;
      pushedAt: Date | null;
      lastFetchedAt: Date;
    };
  }> = [];

  const staleThresholdMs = 15 * 60 * 1000;

  for (const r of repos) {
    const owner = r.owner?.login || r.full_name.split("/")[0] || "";
    const repo = r.name;
    const nextUpdatedAt = r.updated_at ? new Date(r.updated_at) : null;
    const nextPushedAt = r.pushed_at ? new Date(r.pushed_at) : null;
    const nextLicense = r.license?.spdx_id || r.license?.name || null;
    const baseFields = {
      githubId: r.id,
      fullName: r.full_name,
      repoUrl: r.html_url,
      description: r.description,
      defaultBranch: r.default_branch || "main",
      visibility: r.private ? "private" : "public",
      isPrivate: r.private,
      isFork: r.fork,
      isArchived: r.archived,
      primaryLanguage: r.language,
      sizeKb: r.size,
      stars: r.stargazers_count,
      forks: r.forks_count,
      openIssues: r.open_issues_count,
      license: nextLicense,
      topics: r.topics || [],
      repoCreatedAt: r.created_at ? new Date(r.created_at) : null,
      repoUpdatedAt: nextUpdatedAt,
      pushedAt: nextPushedAt,
      lastFetchedAt: fetchedAt,
    };

    const existing = existingMap.get(`${owner.toLowerCase()}/${repo.toLowerCase()}`);
    if (existing) {
      const metadataChanged =
        existing.githubId !== baseFields.githubId ||
        existing.description !== baseFields.description ||
        existing.defaultBranch !== baseFields.defaultBranch ||
        existing.visibility !== baseFields.visibility ||
        existing.isPrivate !== baseFields.isPrivate ||
        existing.isFork !== baseFields.isFork ||
        existing.isArchived !== baseFields.isArchived ||
        existing.primaryLanguage !== baseFields.primaryLanguage ||
        existing.sizeKb !== baseFields.sizeKb ||
        existing.stars !== baseFields.stars ||
        existing.forks !== baseFields.forks ||
        existing.openIssues !== baseFields.openIssues ||
        existing.license !== baseFields.license ||
        (existing.repoUpdatedAt?.getTime() ?? null) !== (nextUpdatedAt?.getTime() ?? null) ||
        (existing.pushedAt?.getTime() ?? null) !== (nextPushedAt?.getTime() ?? null);

      const isStale =
        !existing.lastFetchedAt ||
        fetchedAt.getTime() - existing.lastFetchedAt.getTime() > staleThresholdMs;

      if (options?.forceUpdate || metadataChanged || isStale) {
        toUpdate.push({ id: existing.id, data: baseFields });
      }
    } else {
      toCreate.push({ userId, owner, repo, ...baseFields });
    }
  }

  if (toCreate.length > 0) {
    await prisma.gitHubRepositorySnapshot.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
  }

  // Run independent row updates concurrently in bounded batches instead of sequential transactions
  for (let i = 0; i < toUpdate.length; i += 20) {
    const batch = toUpdate.slice(i, i + 20);
    await Promise.all(
      batch.map((item) =>
        prisma.gitHubRepositorySnapshot.update({
          where: { id: item.id },
          data: item.data,
        })
      )
    );
  }

  return existingRows;
}

export async function findFreshCachedScan(
  userId: string,
  owner: string,
  repo: string
) {
  const cutoff = new Date(Date.now() - SCAN_CACHE_TTL_MS);
  return prisma.repositoryScan.findFirst({
    where: {
      userId,
      owner,
      repo,
      status: "COMPLETED",
      createdAt: { gte: cutoff },
    },
    include: { findings: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function persistCompletedScan(params: {
  userId: string;
  result: GitHubScanResult;
  jobId?: string | null;
}) {
  const { userId, result, jobId } = params;

  const snapshot = await prisma.gitHubRepositorySnapshot.upsert({
    where: {
      userId_owner_repo: {
        userId,
        owner: result.owner,
        repo: result.repo,
      },
    },
    update: {
      fullName: `${result.owner}/${result.repo}`,
      repoUrl: result.repoUrl,
      description: result.description,
      defaultBranch: result.defaultBranch,
      visibility: result.visibility,
      isPrivate: result.isPrivate,
      isFork: result.isFork,
      isArchived: result.isArchived,
      primaryLanguage: result.primaryLanguage,
      languages: result.languages,
      sizeKb: result.sizeKb,
      stars: result.stars,
      forks: result.forks,
      openIssues: result.openIssues,
      license: result.license,
      topics: result.topics,
      repoCreatedAt: result.repoCreatedAt ? new Date(result.repoCreatedAt) : null,
      repoUpdatedAt: result.repoUpdatedAt ? new Date(result.repoUpdatedAt) : null,
      pushedAt: result.pushedAt ? new Date(result.pushedAt) : null,
      lastFetchedAt: new Date(),
    },
    create: {
      userId,
      owner: result.owner,
      repo: result.repo,
      fullName: `${result.owner}/${result.repo}`,
      repoUrl: result.repoUrl,
      description: result.description,
      defaultBranch: result.defaultBranch,
      visibility: result.visibility,
      isPrivate: result.isPrivate,
      isFork: result.isFork,
      isArchived: result.isArchived,
      primaryLanguage: result.primaryLanguage,
      languages: result.languages,
      sizeKb: result.sizeKb,
      stars: result.stars,
      forks: result.forks,
      openIssues: result.openIssues,
      license: result.license,
      topics: result.topics,
      repoCreatedAt: result.repoCreatedAt ? new Date(result.repoCreatedAt) : null,
      repoUpdatedAt: result.repoUpdatedAt ? new Date(result.repoUpdatedAt) : null,
      pushedAt: result.pushedAt ? new Date(result.pushedAt) : null,
    },
  });

  const savedScan = await prisma.repositoryScan.create({
    data: {
      userId,
      repositoryId: snapshot.id,
      jobId: jobId ?? null,
      owner: result.owner,
      repo: result.repo,
      repoUrl: result.repoUrl,
      defaultBranch: result.defaultBranch,
      visibility: result.visibility,
      primaryLanguage: result.primaryLanguage,
      languages: result.languages,
      stars: result.stars,
      forks: result.forks,
      openIssues: result.openIssues,
      license: result.license,
      status: "COMPLETED",
      rubricVersion: result.rubricVersion,
      scanScope: result.scanScope,
      overallScore: result.overallScore,
      categoryScores: result.categoryScores,
      methodology: result.methodology as unknown as object,
      commitActivity: result.commitActivity as unknown as object,
      testExecution: result.testExecution as unknown as object,
      summary: result.summary,
      architectureNotes: result.architectureNotes,
      skillEvidence: result.skillEvidence,
      interviewQuestions: result.interviewQuestions,
      readmeReview: result.readmeReview,
      codebaseMetrics: result.codebaseMetrics,
      aiModel: result.aiModel,
      aiStatus: result.aiStatus,
      durationMs: result.durationMs,
      scannedAt: new Date(),
      findings: {
        create: result.findings.map((f) => ({
          category: f.category,
          severity: f.severity,
          source: f.source,
          confidence: f.confidence,
          reviewStatus: "OPEN",
          title: f.title,
          description: f.description,
          filePath: f.filePath ?? null,
          lineNumber: f.lineNumber ?? null,
          redactedExcerpt: f.redactedExcerpt ?? null,
          remediation: f.remediation ?? null,
        })),
      },
    },
    include: {
      findings: true,
    },
  });

  return savedScan;
}

export async function persistFailedScan(params: {
  userId: string;
  owner: string;
  repo: string;
  repoUrl: string;
  errorMessage: string;
  status?: "FAILED" | "SKIPPED" | "UNAVAILABLE" | "CANCELLED";
  jobId?: string | null;
}) {
  const snapshot = await prisma.gitHubRepositorySnapshot.findUnique({
    where: {
      userId_owner_repo: {
        userId: params.userId,
        owner: params.owner,
        repo: params.repo,
      },
    },
  });

  return prisma.repositoryScan.create({
    data: {
      userId: params.userId,
      repositoryId: snapshot?.id ?? null,
      jobId: params.jobId ?? null,
      owner: params.owner,
      repo: params.repo,
      repoUrl: params.repoUrl,
      defaultBranch: snapshot?.defaultBranch || "main",
      visibility: snapshot?.visibility || "public",
      primaryLanguage: snapshot?.primaryLanguage ?? null,
      status: params.status || "FAILED",
      overallScore: 0,
      errorMessage: params.errorMessage.slice(0, 1000),
      aiStatus: "UNAVAILABLE",
      scannedAt: new Date(),
    },
    include: { findings: true },
  });
}

export async function buildNormalizedPortfolioForUser(params: {
  userId: string;
  ownerFilter?: string | null;
  includePrivate?: boolean;
}): Promise<NormalizedPortfolioRepo[]> {
  const [snapshots, scans] = await Promise.all([
    prisma.gitHubRepositorySnapshot.findMany({
      where: {
        userId: params.userId,
        ...(params.ownerFilter ? { owner: params.ownerFilter } : {}),
        ...(params.includePrivate ? {} : { isPrivate: false }),
      },
      orderBy: { repoUpdatedAt: "desc" },
    }),
    prisma.repositoryScan.findMany({
      where: {
        userId: params.userId,
        ...(params.ownerFilter ? { owner: params.ownerFilter } : {}),
      },
      include: {
        findings: true,
      },
      orderBy: { createdAt: "desc" },
      take: 400,
    }),
  ]);

  // Index latest scan per owner/repo
  const latestScanByKey = new Map<string, (typeof scans)[number]>();
  for (const s of scans) {
    const key = `${s.owner}/${s.repo}`.toLowerCase();
    if (!latestScanByKey.has(key)) {
      latestScanByKey.set(key, s);
    }
  }

  const normalized: NormalizedPortfolioRepo[] = [];

  for (const snap of snapshots) {
    const key = `${snap.owner}/${snap.repo}`.toLowerCase();
    const scan = latestScanByKey.get(key) || null;
    normalized.push(combineSnapshotAndScan(snap, scan));
  }

  // Also include standalone scans that do not yet have a snapshot row (e.g. manually scanned URLs)
  const seenKeys = new Set(normalized.map((n) => n.key));
  for (const [key, scan] of latestScanByKey.entries()) {
    if (seenKeys.has(key)) continue;
    if (!params.includePrivate && scan.visibility === "private") continue;
    normalized.push(combineSnapshotAndScan(null, scan));
  }

  return deduplicatePortfolioRepos(normalized);
}

type SnapshotRow = Awaited<ReturnType<typeof prisma.gitHubRepositorySnapshot.findMany>>[number];
type ScanWithFindings = Awaited<
  ReturnType<typeof prisma.repositoryScan.findMany<{ include: { findings: true } }>>
>[number];

function combineSnapshotAndScan(
  snap: SnapshotRow | null,
  scan: ScanWithFindings | null
): NormalizedPortfolioRepo {
  const owner = snap?.owner || scan?.owner || "";
  const repo = snap?.repo || scan?.repo || "";
  const key = `${owner}/${repo}`.toLowerCase();

  const scanStatus = (scan?.status as RepoScanStatus) || "UNSCANNED";
  const isCompleted = scanStatus === "COMPLETED";
  const rawCats = (scan?.categoryScores || null) as Record<string, number> | null;
  const rawMetrics = (scan?.codebaseMetrics || null) as Record<string, unknown> | null;
  const rawCommitActivity = (scan?.commitActivity || null) as NormalizedPortfolioRepo["commitActivity"];
  const rawTestExec = (scan?.testExecution || null) as {
    verifiedCiPassed?: boolean;
  } | null;

  const findingsList = (scan?.findings || []).map((f) => ({
    id: f.id,
    category: f.category,
    severity: normalizeFindingSeverity(f.severity),
    source: f.source || "DETERMINISTIC",
    confidence: f.confidence || "HIGH",
    reviewStatus: f.reviewStatus || "OPEN",
    title: f.title,
    description: f.description,
    filePath: f.filePath,
    lineNumber: f.lineNumber,
    redactedExcerpt: f.redactedExcerpt ?? null,
    remediation: f.remediation,
  }));

  const findingsSummary = {
    total: findingsList.length,
    activeRiskCount: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    positive: 0,
    falsePositive: 0,
  };

  for (const f of findingsList) {
    if (f.reviewStatus === "FALSE_POSITIVE") {
      findingsSummary.falsePositive++;
      continue;
    }
    if (f.severity === "CRITICAL") {
      findingsSummary.critical++;
      findingsSummary.activeRiskCount++;
    } else if (f.severity === "HIGH") {
      findingsSummary.high++;
      findingsSummary.activeRiskCount++;
    } else if (f.severity === "MEDIUM") {
      findingsSummary.medium++;
      findingsSummary.activeRiskCount++;
    } else if (f.severity === "LOW") {
      findingsSummary.low++;
      findingsSummary.activeRiskCount++;
    } else if (f.severity === "POSITIVE") {
      findingsSummary.positive++;
    } else {
      findingsSummary.info++;
    }
  }

  return {
    key,
    snapshotId: snap?.id ?? null,
    owner,
    repo,
    fullName: snap?.fullName || `${owner}/${repo}`,
    repoUrl: snap?.repoUrl || scan?.repoUrl || `https://github.com/${owner}/${repo}`,
    description: snap?.description ?? null,
    visibility: (snap?.visibility || scan?.visibility) === "private" ? "private" : "public",
    isPrivate: snap?.isPrivate ?? scan?.visibility === "private",
    isFork: snap?.isFork ?? false,
    isArchived: snap?.isArchived ?? false,
    defaultBranch: snap?.defaultBranch || scan?.defaultBranch || "main",
    primaryLanguage: snap?.primaryLanguage ?? scan?.primaryLanguage ?? null,
    languages:
      ((scan?.languages || snap?.languages || {}) as Record<string, number>) || {},
    sizeKb: snap?.sizeKb ?? null,
    stars: snap?.stars ?? scan?.stars ?? 0,
    forks: snap?.forks ?? scan?.forks ?? 0,
    openIssues: snap?.openIssues ?? scan?.openIssues ?? null,
    license: snap?.license ?? scan?.license ?? null,
    topics: Array.isArray(snap?.topics) ? (snap!.topics as string[]) : [],
    repoCreatedAt: snap?.repoCreatedAt ? snap.repoCreatedAt.toISOString() : null,
    repoUpdatedAt: snap?.repoUpdatedAt ? snap.repoUpdatedAt.toISOString() : null,
    pushedAt: snap?.pushedAt ? snap.pushedAt.toISOString() : null,
    lastFetchedAt: snap?.lastFetchedAt ? snap.lastFetchedAt.toISOString() : null,
    latestScanId: scan?.id ?? null,
    scanStatus,
    scanScope: scan?.scanScope ?? null,
    scannedAt: scan ? (scan.scannedAt || scan.createdAt).toISOString() : null,
    rubricVersion: scan?.rubricVersion ?? null,
    overallScore: isCompleted ? (scan?.overallScore ?? null) : null,
    categoryScores:
      isCompleted && rawCats
        ? {
            documentation: rawCats.documentation ?? null,
            engineering: rawCats.engineering ?? null,
            testing: rawCats.testing ?? null,
            security: rawCats.security ?? null,
            structure: rawCats.structure ?? null,
          }
        : null,
    aiStatus: scan?.aiStatus ?? null,
    totalFiles:
      isCompleted && typeof rawMetrics?.totalFiles === "number"
        ? (rawMetrics.totalFiles as number)
        : null,
    testFileCount:
      isCompleted && typeof rawMetrics?.testFileCount === "number"
        ? (rawMetrics.testFileCount as number)
        : null,
    ciWorkflowCount:
      isCompleted && typeof rawMetrics?.ciWorkflowCount === "number"
        ? (rawMetrics.ciWorkflowCount as number)
        : null,
    verifiedCiPassed: isCompleted ? (rawTestExec?.verifiedCiPassed ?? null) : null,
    commitActivity: rawCommitActivity,
    findingsSummary,
    findings: findingsList,
    errorMessage: scan?.errorMessage ?? null,
  };
}
