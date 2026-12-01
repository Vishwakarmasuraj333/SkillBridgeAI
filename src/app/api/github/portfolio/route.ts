export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  clearGitHubApiCache,
  discoverGitHubRepositories,
  getLastRateLimitInfo,
  GitHubApiError,
  hasServerGitHubToken,
} from "@/lib/github/client";
import {
  buildNormalizedPortfolioForUser,
  upsertGitHubSnapshots,
} from "@/lib/github/persistence";
import {
  buildPortfolioCharts,
  computePortfolioSummary,
  filterAndSortPortfolioRepos,
  type PortfolioFilterOptions,
  type RepoScanStatus,
} from "@/lib/github/portfolio";
import type { CanonicalFindingSeverity } from "@/lib/github/rubric";

const DEFAULT_GITHUB_USERNAME = "Vishwakarmasuraj333";

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const username = (searchParams.get("username") || DEFAULT_GITHUB_USERNAME).trim();
    const includePrivate = searchParams.get("includePrivate") === "true";
    const refresh = searchParams.get("refresh") === "true";

    if (refresh) {
      clearGitHubApiCache();
    }

    let fetchedAt: string | null = null;
    let pagesFetched = 0;
    let privateAccessActive = false;
    let privateAccessReason: string | null = null;
    let apiWarning: string | null = null;
    let rateLimited = false;

    try {
      const discovered = await discoverGitHubRepositories({
        username,
        includePrivate,
        bypassCache: refresh,
      });
      fetchedAt = discovered.fetchedAt;
      pagesFetched = discovered.pagesFetched;
      privateAccessActive = discovered.privateAccessActive;
      privateAccessReason = discovered.privateAccessReason;

      await upsertGitHubSnapshots(user.id, discovered.repositories, discovered.fetchedAt);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to reach GitHub API.";
      apiWarning = message;
      if (err instanceof GitHubApiError && err.rateLimited) {
        rateLimited = true;
      }
    }

    const allRepos = await buildNormalizedPortfolioForUser({
      userId: user.id,
      ownerFilter: username,
      includePrivate: includePrivate && privateAccessActive,
    });

    if (!fetchedAt && allRepos.length > 0) {
      const latestFetch = allRepos
        .map((r) => r.lastFetchedAt)
        .filter((d): d is string => !!d)
        .sort()
        .pop();
      fetchedAt = latestFetch || null;
    }

    // If GitHub API failed AND we have zero persisted repos, return error payload cleanly (still JSON, 502/429)
    if (apiWarning && allRepos.length === 0) {
      return NextResponse.json(
        {
          error: apiWarning,
          rateLimited,
          rateLimit: getLastRateLimitInfo(),
          hasServerToken: hasServerGitHubToken(),
        },
        { status: rateLimited ? 429 : 502 }
      );
    }

    const rawDateRange = searchParams.get("dateRangeDays") || "90";
    const dateRangeDays: 7 | 30 | 90 | 365 | "ALL" =
      rawDateRange === "7"
        ? 7
        : rawDateRange === "30"
        ? 30
        : rawDateRange === "365"
        ? 365
        : rawDateRange === "ALL"
        ? "ALL"
        : 90;

    const activityGranularity =
      searchParams.get("activityGranularity") === "daily" ? "daily" : "weekly";

    const minScoreRaw = searchParams.get("minScore");
    const maxScoreRaw = searchParams.get("maxScore");

    const filterOpts: PortfolioFilterOptions = {
      search: searchParams.get("search") || "",
      language: searchParams.get("language") || "ALL",
      visibility: (searchParams.get("visibility") as PortfolioFilterOptions["visibility"]) || "ALL",
      archived: (searchParams.get("archived") as PortfolioFilterOptions["archived"]) || "ALL",
      fork: (searchParams.get("fork") as PortfolioFilterOptions["fork"]) || "ALL",
      scanStatus: (searchParams.get("scanStatus") as "ALL" | RepoScanStatus) || "ALL",
      severity: (searchParams.get("severity") as "ALL" | CanonicalFindingSeverity) || "ALL",
      minScore:
        minScoreRaw !== null && minScoreRaw !== "" && !Number.isNaN(Number(minScoreRaw))
          ? Number(minScoreRaw)
          : null,
      maxScore:
        maxScoreRaw !== null && maxScoreRaw !== "" && !Number.isNaN(Number(maxScoreRaw))
          ? Number(maxScoreRaw)
          : null,
      dateRangeDays,
      sortBy: (searchParams.get("sortBy") as PortfolioFilterOptions["sortBy"]) || "updated",
      sortDir: searchParams.get("sortDir") === "asc" ? "asc" : "desc",
    };

    const summary = computePortfolioSummary(allRepos, dateRangeDays);
    const charts = buildPortfolioCharts(allRepos, {
      activityDays: dateRangeDays,
      activityGranularity,
    });
    const filteredRepos = filterAndSortPortfolioRepos(allRepos, filterOpts);

    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") || 12)));
    const totalFiltered = filteredRepos.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
    const safePage = Math.min(page, totalPages);
    const pagedRepos = filteredRepos.slice((safePage - 1) * pageSize, safePage * pageSize);

    const latestJob = await prisma.repositoryScanJob.findFirst({
      where: { userId: user.id, targetUsername: username },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      username,
      fetchedAt,
      pagesFetched,
      includePrivateRequested: includePrivate,
      privateAccessActive,
      privateAccessReason,
      hasServerToken: hasServerGitHubToken(),
      rateLimit: getLastRateLimitInfo(),
      apiWarning,
      summary,
      charts,
      allRepoOptions: allRepos.map((r) => ({
        key: r.key,
        owner: r.owner,
        repo: r.repo,
        fullName: r.fullName,
        scanId: r.latestScanId,
        scanStatus: r.scanStatus,
        overallScore: r.overallScore,
        primaryLanguage: r.primaryLanguage,
      })),
      repositories: pagedRepos,
      pagination: {
        page: safePage,
        pageSize,
        total: totalFiltered,
        totalPages,
      },
      latestJob,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load GitHub portfolio.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
