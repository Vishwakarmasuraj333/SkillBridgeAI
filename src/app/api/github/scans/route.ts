export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { analyzeGitHubRepository } from "@/lib/github/analyzer";
import { checkRateLimit } from "@/lib/rate-limit";

const scanSchema = z.object({
  repoUrl: z.string().trim().min(3, "Repository URL is required."),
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
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rate = checkRateLimit(`github-scan:${user.id}`, 12, 60 * 60 * 1000);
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

    const result = await analyzeGitHubRepository(parsed.data.repoUrl);

    const savedScan = await prisma.repositoryScan.create({
      data: {
        userId: user.id,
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
        overallScore: result.overallScore,
        categoryScores: result.categoryScores,
        summary: result.summary,
        architectureNotes: result.architectureNotes,
        skillEvidence: result.skillEvidence,
        interviewQuestions: result.interviewQuestions,
        readmeReview: result.readmeReview,
        codebaseMetrics: result.codebaseMetrics,
        aiModel: result.aiModel,
        findings: {
          create: result.findings.map((f) => ({
            category: f.category,
            severity: f.severity,
            title: f.title,
            description: f.description,
            filePath: f.filePath ?? null,
            lineNumber: f.lineNumber ?? null,
            remediation: f.remediation ?? null,
          })),
        },
      },
      include: {
        findings: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "GITHUB_SCAN",
        message: `Analyzed GitHub repository ${result.owner}/${result.repo}`,
        details: `Overall rubric score: ${result.overallScore}/100 with ${result.findings.length} finding(s).`,
      },
    });

    return NextResponse.json({ success: true, scan: savedScan }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to analyze GitHub repository.";
    const status = message.includes("rate limit")
      ? 429
      : message.includes("not found") || message.includes("Invalid") || message.includes("HTTPS")
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
