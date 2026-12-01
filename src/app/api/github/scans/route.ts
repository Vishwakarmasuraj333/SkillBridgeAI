export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { analyzeGitHubRepository } from "@/lib/github/analyzer";
import { parseGitHubRepoUrl } from "@/lib/github/url-parser";
import {
  findFreshCachedScan,
  persistCompletedScan,
  persistFailedScan,
} from "@/lib/github/persistence";
import { GitHubApiError } from "@/lib/github/client";
import { checkRateLimit } from "@/lib/rate-limit";

const scanSchema = z.object({
  repoUrl: z.string().trim().min(3, "Repository URL is required."),
  forceRescan: z.boolean().optional().default(false),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") || 12)));

  const [scans, total] = await Promise.all([
    prisma.repositoryScan.findMany({
      where: { userId: user.id },
      include: {
        _count: { select: { findings: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.repositoryScan.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({
    scans,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
}

export async function POST(req: Request) {
  let parsedOwner = "";
  let parsedRepo = "";
  let canonicalUrl = "";
  let userId = "";

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    userId = user.id;

    const rate = checkRateLimit(`github-scan:${user.id}`, 24, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "GitHub scan rate limit reached. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = scanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid GitHub URL." },
        { status: 400 }
      );
    }

    const urlInfo = parseGitHubRepoUrl(parsed.data.repoUrl);
    parsedOwner = urlInfo.owner;
    parsedRepo = urlInfo.repo;
    canonicalUrl = urlInfo.canonicalUrl;

    if (!parsed.data.forceRescan) {
      const cached = await findFreshCachedScan(user.id, parsedOwner, parsedRepo);
      if (cached) {
        return NextResponse.json(
          { success: true, scan: cached, cached: true },
          { status: 200 }
        );
      }
    }

    const result = await analyzeGitHubRepository(canonicalUrl);
    const savedScan = await persistCompletedScan({
      userId: user.id,
      result,
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "GITHUB_SCAN",
        message: `Analyzed GitHub repository ${result.owner}/${result.repo}`,
        details: `Overall rubric score: ${result.overallScore}/100 with ${result.findings.length} finding(s) (rubric v${result.rubricVersion}).`,
      },
    });

    return NextResponse.json(
      { success: true, scan: savedScan, cached: false },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to analyze GitHub repository.";

    if (userId && parsedOwner && parsedRepo && canonicalUrl) {
      await persistFailedScan({
        userId,
        owner: parsedOwner,
        repo: parsedRepo,
        repoUrl: canonicalUrl,
        errorMessage: message,
        status: "FAILED",
      }).catch(() => null);
    }

    const status =
      error instanceof GitHubApiError
        ? error.rateLimited
          ? 429
          : error.status === 404
          ? 400
          : error.status
        : message.includes("rate limit")
        ? 429
        : message.includes("not found") || message.includes("Invalid") || message.includes("HTTPS")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
