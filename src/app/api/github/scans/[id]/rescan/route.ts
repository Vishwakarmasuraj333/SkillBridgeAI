export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { analyzeGitHubRepository } from "@/lib/github/analyzer";
import { persistCompletedScan, persistFailedScan } from "@/lib/github/persistence";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let userId = "";
  let prevOwner = "";
  let prevRepo = "";
  let prevUrl = "";

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    userId = user.id;

    const { id } = await params;
    const previous = await prisma.repositoryScan.findFirst({
      where: { id, userId: user.id },
    });

    if (!previous) {
      return NextResponse.json({ error: "Repository scan not found." }, { status: 404 });
    }
    prevOwner = previous.owner;
    prevRepo = previous.repo;
    prevUrl = previous.repoUrl;

    const result = await analyzeGitHubRepository(previous.repoUrl);
    const newScan = await persistCompletedScan({
      userId: user.id,
      result,
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "GITHUB_RESCAN",
        message: `Re-scanned GitHub repository ${result.owner}/${result.repo}`,
        details: `Overall rubric score: ${result.overallScore}/100 (rubric v${result.rubricVersion}).`,
      },
    });

    return NextResponse.json({ success: true, scan: newScan });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to re-scan repository.";
    if (userId && prevOwner && prevRepo && prevUrl) {
      await persistFailedScan({
        userId,
        owner: prevOwner,
        repo: prevRepo,
        repoUrl: prevUrl,
        errorMessage: message,
        status: "FAILED",
      }).catch(() => null);
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
