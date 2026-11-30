export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { analyzeGitHubRepository } from "@/lib/github/analyzer";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const previous = await prisma.repositoryScan.findFirst({
      where: { id, userId: user.id },
    });

    if (!previous) {
      return NextResponse.json({ error: "Repository scan not found." }, { status: 404 });
    }

    const result = await analyzeGitHubRepository(previous.repoUrl);

    const newScan = await prisma.repositoryScan.create({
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
      include: { findings: true },
    });

    return NextResponse.json({ success: true, scan: newScan });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to re-scan repository.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
