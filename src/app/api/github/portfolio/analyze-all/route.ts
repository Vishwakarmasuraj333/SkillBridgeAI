export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { discoverGitHubRepositories } from "@/lib/github/client";
import { upsertGitHubSnapshots } from "@/lib/github/persistence";
import { createAndStartScanJob } from "@/lib/github/scan-queue";

const bulkScanSchema = z.object({
  username: z.string().trim().min(1, "GitHub username is required.").max(40),
  includePrivate: z.boolean().optional().default(false),
  forceRescan: z.boolean().optional().default(false),
  repoKeys: z.array(z.string()).optional(),
  concurrency: z.number().int().min(1).max(3).optional().default(2),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rate = checkRateLimit(`github-bulk-scan:${user.id}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bulk scan job rate limit reached. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = bulkScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bulk scan parameters." },
        { status: 400 }
      );
    }

    const { username, includePrivate, forceRescan, repoKeys, concurrency } = parsed.data;

    let snapshots = await prisma.gitHubRepositorySnapshot.findMany({
      where: {
        userId: user.id,
        owner: username,
        ...(includePrivate ? {} : { isPrivate: false }),
      },
      orderBy: { repoUpdatedAt: "desc" },
    });

    if (snapshots.length === 0) {
      const discovered = await discoverGitHubRepositories({
        username,
        includePrivate,
      });
      await upsertGitHubSnapshots(user.id, discovered.repositories, discovered.fetchedAt);
      snapshots = await prisma.gitHubRepositorySnapshot.findMany({
        where: {
          userId: user.id,
          owner: username,
          ...(includePrivate && discovered.privateAccessActive ? {} : { isPrivate: false }),
        },
        orderBy: { repoUpdatedAt: "desc" },
      });
    }

    const keyFilter =
      repoKeys && repoKeys.length > 0
        ? new Set(repoKeys.map((k) => k.toLowerCase()))
        : null;

    const targetRepos = snapshots
      .filter((s) => {
        if (!keyFilter) return true;
        return keyFilter.has(`${s.owner}/${s.repo}`.toLowerCase());
      })
      .map((s) => ({
        owner: s.owner,
        repo: s.repo,
        repoUrl: s.repoUrl,
      }));

    const job = await createAndStartScanJob({
      userId: user.id,
      targetUsername: username,
      repositories: targetRepos,
      forceRescan,
      concurrency,
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "GITHUB_BULK_SCAN",
        message: `Started bulk GitHub scan job for ${username} (${targetRepos.length} repositories)`,
      },
    });

    return NextResponse.json({ success: true, job }, { status: 202 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to start bulk scan job.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
