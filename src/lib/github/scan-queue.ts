import { prisma } from "@/lib/db";
import { analyzeGitHubRepository } from "./analyzer";
import {
  findFreshCachedScan,
  persistCompletedScan,
  persistFailedScan,
} from "./persistence";
import { GitHubApiError } from "./client";

export interface ScanJobItemState {
  key: string;
  owner: string;
  repo: string;
  repoUrl: string;
  status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED" | "CANCELLED";
  scanId?: string | null;
  error?: string | null;
  cached?: boolean;
}

const globalForJobs = globalThis as unknown as {
  __skillbridgeActiveGitHubJobs?: Set<string>;
};
const activeJobs =
  globalForJobs.__skillbridgeActiveGitHubJobs ?? new Set<string>();
if (!globalForJobs.__skillbridgeActiveGitHubJobs) {
  globalForJobs.__skillbridgeActiveGitHubJobs = activeJobs;
}

function summarizeItemCounts(items: ScanJobItemState[]) {
  let queuedCount = 0;
  let runningCount = 0;
  let completedCount = 0;
  let failedCount = 0;
  let skippedCount = 0;

  for (const item of items) {
    if (item.status === "QUEUED") queuedCount++;
    else if (item.status === "RUNNING") runningCount++;
    else if (item.status === "COMPLETED") completedCount++;
    else if (item.status === "FAILED") failedCount++;
    else if (item.status === "SKIPPED" || item.status === "CANCELLED") skippedCount++;
  }

  return {
    queuedCount,
    runningCount,
    completedCount,
    failedCount,
    skippedCount,
  };
}

export async function createAndStartScanJob(params: {
  userId: string;
  targetUsername: string;
  repositories: Array<{ owner: string; repo: string; repoUrl: string }>;
  forceRescan?: boolean;
  concurrency?: number;
}) {
  const concurrency = Math.min(3, Math.max(1, params.concurrency ?? 2));
  const seen = new Set<string>();
  const items: ScanJobItemState[] = [];

  for (const r of params.repositories) {
    const key = `${r.owner}/${r.repo}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      key,
      owner: r.owner,
      repo: r.repo,
      repoUrl: r.repoUrl,
      status: "QUEUED",
      scanId: null,
      error: null,
      cached: false,
    });
  }

  const job = await prisma.repositoryScanJob.create({
    data: {
      userId: params.userId,
      targetUsername: params.targetUsername,
      status: items.length === 0 ? "COMPLETED" : "RUNNING",
      totalRepos: items.length,
      queuedCount: items.length,
      concurrency,
      items: items as unknown as object,
      startedAt: new Date(),
      ...(items.length === 0 ? { completedAt: new Date() } : {}),
    },
  });

  if (items.length > 0 && !process.env.VERCEL) {
    void executeScanJobInBackground({
      jobId: job.id,
      userId: params.userId,
      forceRescan: !!params.forceRescan,
      concurrency,
    });
  }

  return job;
}

export async function processNextJobBatch(params: {
  jobId: string;
  userId: string;
  forceRescan?: boolean;
  batchSize?: number;
}) {
  const job = await prisma.repositoryScanJob.findFirst({
    where: { id: params.jobId, userId: params.userId },
  });
  if (!job) {
    throw new Error("Scan job not found.");
  }

  // If local background worker is already running this job, return current state without racing
  if (activeJobs.has(job.id) || (job.status !== "RUNNING" && job.status !== "QUEUED")) {
    return job;
  }

  activeJobs.add(job.id);
  try {
    const items: ScanJobItemState[] = Array.isArray(job.items)
      ? (job.items as unknown as ScanJobItemState[])
      : [];

    if (job.cancelRequested) {
      for (const it of items) {
        if (it.status === "QUEUED" || it.status === "RUNNING") {
          it.status = "CANCELLED";
          it.error = "Cancelled by user.";
        }
      }
      const counts = summarizeItemCounts(items);
      return prisma.repositoryScanJob.update({
        where: { id: job.id },
        data: {
          status: "CANCELLED",
          completedAt: new Date(),
          items: items as unknown as object,
          ...counts,
        },
      });
    }

    const batchSize = Math.min(3, Math.max(1, params.batchSize ?? job.concurrency ?? 2));
    const claimedIndices: number[] = [];
    for (let i = 0; i < items.length && claimedIndices.length < batchSize; i++) {
      if (items[i].status === "QUEUED") {
        items[i].status = "RUNNING";
        claimedIndices.push(i);
      }
    }

    if (claimedIndices.length === 0) {
      const counts = summarizeItemCounts(items);
      const doneStatus =
        counts.failedCount > 0 && counts.completedCount === 0
          ? "FAILED"
          : counts.failedCount > 0 || counts.skippedCount > 0
          ? "PARTIAL"
          : "COMPLETED";
      return prisma.repositoryScanJob.update({
        where: { id: job.id },
        data: {
          status: doneStatus,
          completedAt: new Date(),
          items: items as unknown as object,
          ...counts,
        },
      });
    }

    let rateLimited = false;
    await Promise.all(
      claimedIndices.map(async (idx) => {
        const item = items[idx];
        try {
          if (!params.forceRescan) {
            const cached = await findFreshCachedScan(params.userId, item.owner, item.repo);
            if (cached) {
              item.status = "COMPLETED";
              item.scanId = cached.id;
              item.cached = true;
              return;
            }
          }
          const result = await analyzeGitHubRepository(item.repoUrl);
          const saved = await persistCompletedScan({
            userId: params.userId,
            result,
            jobId: job.id,
          });
          item.status = "COMPLETED";
          item.scanId = saved.id;
          item.cached = false;
        } catch (err) {
          const message = err instanceof Error ? err.message : "Repository scan failed.";
          if (err instanceof GitHubApiError && err.rateLimited) {
            rateLimited = true;
          }
          await persistFailedScan({
            userId: params.userId,
            owner: item.owner,
            repo: item.repo,
            repoUrl: item.repoUrl,
            errorMessage: message,
            status: "FAILED",
            jobId: job.id,
          }).catch(() => null);
          item.status = "FAILED";
          item.error = message;
        }
      })
    );

    if (rateLimited) {
      for (const it of items) {
        if (it.status === "QUEUED") {
          it.status = "SKIPPED";
          it.error = "Skipped after GitHub API rate limit was reached.";
        }
      }
    }

    const counts = summarizeItemCounts(items);
    const hasRemaining = counts.queuedCount > 0 || counts.runningCount > 0;
    const finalStatus = hasRemaining
      ? "RUNNING"
      : counts.failedCount > 0 && counts.completedCount === 0
      ? "FAILED"
      : counts.failedCount > 0 || counts.skippedCount > 0
      ? "PARTIAL"
      : "COMPLETED";

    return prisma.repositoryScanJob.update({
      where: { id: job.id },
      data: {
        status: finalStatus,
        ...(hasRemaining ? {} : { completedAt: new Date() }),
        items: items as unknown as object,
        ...counts,
      },
    });
  } finally {
    activeJobs.delete(job.id);
  }
}

export async function retryScanJob(params: {
  jobId: string;
  userId: string;
  forceRescan?: boolean;
}) {
  const job = await prisma.repositoryScanJob.findFirst({
    where: { id: params.jobId, userId: params.userId },
  });
  if (!job) {
    throw new Error("Scan job not found.");
  }

  const items = Array.isArray(job.items)
    ? (job.items as unknown as ScanJobItemState[])
    : [];

  let requeued = 0;
  const updatedItems = items.map((item) => {
    if (item.status === "FAILED" || item.status === "CANCELLED" || item.status === "SKIPPED") {
      requeued++;
      return { ...item, status: "QUEUED" as const, error: null };
    }
    return item;
  });

  if (requeued === 0) {
    return job;
  }

  const counts = summarizeItemCounts(updatedItems);
  const updated = await prisma.repositoryScanJob.update({
    where: { id: job.id },
    data: {
      status: "RUNNING",
      cancelRequested: false,
      completedAt: null,
      items: updatedItems as unknown as object,
      ...counts,
    },
  });

  if (!process.env.VERCEL) {
    void executeScanJobInBackground({
      jobId: job.id,
      userId: params.userId,
      forceRescan: !!params.forceRescan,
      concurrency: job.concurrency || 2,
    });
  }

  return updated;
}

async function executeScanJobInBackground(params: {
  jobId: string;
  userId: string;
  forceRescan: boolean;
  concurrency: number;
}) {
  if (activeJobs.has(params.jobId)) return;
  activeJobs.add(params.jobId);

  try {
    const initial = await prisma.repositoryScanJob.findUnique({
      where: { id: params.jobId },
    });
    if (!initial) return;

    const items: ScanJobItemState[] = Array.isArray(initial.items)
      ? (initial.items as unknown as ScanJobItemState[])
      : [];

    let cursor = 0;
    let rateLimitedStop = false;

    const syncJobProgress = async (finalStatus?: string) => {
      const counts = summarizeItemCounts(items);
      await prisma.repositoryScanJob.update({
        where: { id: params.jobId },
        data: {
          items: items as unknown as object,
          ...counts,
          ...(finalStatus ? { status: finalStatus, completedAt: new Date() } : {}),
        },
      });
    };

    const worker = async () => {
      while (true) {
        // Check DB cancellation flag before claiming next item
        const freshJob = await prisma.repositoryScanJob.findUnique({
          where: { id: params.jobId },
          select: { cancelRequested: true },
        });
        if (freshJob?.cancelRequested || rateLimitedStop) {
          for (const it of items) {
            if (it.status === "QUEUED") {
              it.status = rateLimitedStop ? "SKIPPED" : "CANCELLED";
              it.error = rateLimitedStop
                ? "Skipped after GitHub API rate limit was reached."
                : "Cancelled by user.";
            }
          }
          break;
        }

        let nextIdx = -1;
        while (cursor < items.length) {
          const idx = cursor++;
          if (items[idx]?.status === "QUEUED") {
            nextIdx = idx;
            break;
          }
        }
        if (nextIdx === -1) break;

        const item = items[nextIdx];
        item.status = "RUNNING";
        await syncJobProgress();

        try {
          if (!params.forceRescan) {
            const cached = await findFreshCachedScan(
              params.userId,
              item.owner,
              item.repo
            );
            if (cached) {
              item.status = "COMPLETED";
              item.scanId = cached.id;
              item.cached = true;
              await syncJobProgress();
              continue;
            }
          }

          const result = await analyzeGitHubRepository(item.repoUrl);
          const saved = await persistCompletedScan({
            userId: params.userId,
            result,
            jobId: params.jobId,
          });
          item.status = "COMPLETED";
          item.scanId = saved.id;
          item.cached = false;
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Repository scan failed.";
          if (err instanceof GitHubApiError && err.rateLimited) {
            rateLimitedStop = true;
          }
          await persistFailedScan({
            userId: params.userId,
            owner: item.owner,
            repo: item.repo,
            repoUrl: item.repoUrl,
            errorMessage: message,
            status: "FAILED",
            jobId: params.jobId,
          }).catch(() => null);
          item.status = "FAILED";
          item.error = message;
        }

        await syncJobProgress();
      }
    };

    const workers = Array.from({ length: params.concurrency }, () => worker());
    await Promise.all(workers);

    const finalCheck = await prisma.repositoryScanJob.findUnique({
      where: { id: params.jobId },
      select: { cancelRequested: true },
    });
    const counts = summarizeItemCounts(items);

    let finalStatus = "COMPLETED";
    if (finalCheck?.cancelRequested) {
      finalStatus = "CANCELLED";
    } else if (counts.failedCount > 0 && counts.completedCount === 0) {
      finalStatus = "FAILED";
    } else if (counts.failedCount > 0 || counts.skippedCount > 0) {
      finalStatus = "PARTIAL";
    }

    await syncJobProgress(finalStatus);
  } catch (err) {
    await prisma.repositoryScanJob
      .update({
        where: { id: params.jobId },
        data: {
          status: "FAILED",
          errorMessage: err instanceof Error ? err.message : "Background scan job failed.",
          completedAt: new Date(),
        },
      })
      .catch(() => null);
  } finally {
    activeJobs.delete(params.jobId);
  }
}
