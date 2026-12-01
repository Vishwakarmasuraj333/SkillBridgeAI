export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  fetchRepositoryCommits,
  fetchRepositoryLatestWorkflowRun,
} from "@/lib/github/client";
import { validateGitHubRepository } from "@/lib/github/analyzer";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ owner: string; repo: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { owner, repo } = await params;

    const [snapshot, scanHistory] = await Promise.all([
      prisma.gitHubRepositorySnapshot.findFirst({
        where: { userId: user.id, owner, repo },
      }),
      prisma.repositoryScan.findMany({
        where: { userId: user.id, owner, repo },
        include: {
          findings: {
            orderBy: [{ severity: "asc" }, { createdAt: "asc" }],
          },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    const latestScan = scanHistory[0] ?? null;

    if (!snapshot && !latestScan) {
      // Fallback: check live GitHub API if valid public repo URL
      try {
        const liveMeta = await validateGitHubRepository(`https://github.com/${owner}/${repo}`);
        const [commits, workflowRun] = await Promise.all([
          fetchRepositoryCommits(liveMeta.owner, liveMeta.repo),
          fetchRepositoryLatestWorkflowRun(liveMeta.owner, liveMeta.repo),
        ]);
        return NextResponse.json({
          repository: {
            owner: liveMeta.owner,
            repo: liveMeta.repo,
            fullName: liveMeta.fullName,
            repoUrl: liveMeta.repoUrl,
            description: liveMeta.description,
            defaultBranch: liveMeta.defaultBranch,
            visibility: liveMeta.visibility,
            isPrivate: liveMeta.isPrivate,
            isFork: liveMeta.isFork,
            isArchived: liveMeta.isArchived,
            primaryLanguage: liveMeta.primaryLanguage,
            stars: liveMeta.stars,
            forks: liveMeta.forks,
            openIssues: liveMeta.openIssues,
            sizeKb: liveMeta.sizeKb,
            license: liveMeta.license,
            topics: liveMeta.topics,
            repoCreatedAt: liveMeta.createdAt,
            repoUpdatedAt: liveMeta.updatedAt,
            pushedAt: liveMeta.pushedAt,
          },
          latestScan: null,
          scanHistory: [],
          commitActivity: { ...commits, timezone: "UTC" },
          workflowStatus: workflowRun,
          links: buildGitHubLinks(liveMeta.repoUrl, liveMeta.defaultBranch),
        });
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Repository not found." },
          { status: 404 }
        );
      }
    }

    const baseRepoUrl =
      snapshot?.repoUrl ||
      latestScan?.repoUrl ||
      `https://github.com/${owner}/${repo}`;
    const defaultBranch = snapshot?.defaultBranch || latestScan?.defaultBranch || "main";

    const commitActivity =
      latestScan?.commitActivity ??
      (await fetchRepositoryCommits(owner, repo).then((c) => ({ ...c, timezone: "UTC" })));

    return NextResponse.json({
      repository: {
        owner: snapshot?.owner || latestScan?.owner || owner,
        repo: snapshot?.repo || latestScan?.repo || repo,
        fullName: snapshot?.fullName || `${owner}/${repo}`,
        repoUrl: baseRepoUrl,
        description: snapshot?.description ?? null,
        defaultBranch,
        visibility: snapshot?.visibility || latestScan?.visibility || "public",
        isPrivate: snapshot?.isPrivate ?? latestScan?.visibility === "private",
        isFork: snapshot?.isFork ?? false,
        isArchived: snapshot?.isArchived ?? false,
        primaryLanguage: snapshot?.primaryLanguage ?? latestScan?.primaryLanguage ?? null,
        stars: snapshot?.stars ?? latestScan?.stars ?? 0,
        forks: snapshot?.forks ?? latestScan?.forks ?? 0,
        openIssues: snapshot?.openIssues ?? latestScan?.openIssues ?? 0,
        sizeKb: snapshot?.sizeKb ?? null,
        license: snapshot?.license ?? latestScan?.license ?? null,
        topics: Array.isArray(snapshot?.topics) ? snapshot!.topics : [],
        repoCreatedAt: snapshot?.repoCreatedAt ?? null,
        repoUpdatedAt: snapshot?.repoUpdatedAt ?? null,
        pushedAt: snapshot?.pushedAt ?? null,
      },
      latestScan,
      scanHistory: scanHistory.map((s) => ({
        id: s.id,
        status: s.status,
        overallScore: s.overallScore,
        rubricVersion: s.rubricVersion,
        createdAt: s.createdAt,
        errorMessage: s.errorMessage,
      })),
      commitActivity,
      links: buildGitHubLinks(baseRepoUrl, defaultBranch),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load repository details." },
      { status: 500 }
    );
  }
}

function buildGitHubLinks(repoUrl: string, branch: string) {
  const clean = repoUrl.replace(/\/+$/, "");
  const encodedBranch = encodeURIComponent(branch || "main");
  return {
    repository: clean,
    defaultBranch: `${clean}/tree/${encodedBranch}`,
    readme: `${clean}/blob/${encodedBranch}/README.md`,
    issues: `${clean}/issues`,
    pullRequests: `${clean}/pulls`,
    actions: `${clean}/actions`,
  };
}
