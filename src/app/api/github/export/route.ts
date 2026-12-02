export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  buildPortfolioCsvExport,
  generateGitHubScanPdfBuffer,
  sanitizeScanForJsonExport,
} from "@/lib/github/exports";
import { buildNormalizedPortfolioForUser } from "@/lib/github/persistence";
import { computePortfolioSummary } from "@/lib/github/portfolio";

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") || "json").toLowerCase();
    const scanId = searchParams.get("scanId");
    const username = (searchParams.get("username") || "").trim();
    const includePrivate = searchParams.get("includePrivate") === "true";

    if (scanId) {
      const scan = await prisma.repositoryScan.findFirst({
        where: { id: scanId, userId: user.id },
        include: { findings: true },
      });
      if (!scan) {
        return NextResponse.json({ error: "Repository scan not found." }, { status: 404 });
      }

      const safeBaseName = `${scan.owner}-${scan.repo}`.replace(/[^A-Za-z0-9._-]/g, "-");

      if (format === "pdf") {
        const pdfBytes = await generateGitHubScanPdfBuffer({
          ...scan,
          categoryScores: (scan.categoryScores || null) as Record<string, number> | null,
          codebaseMetrics: (scan.codebaseMetrics || null) as Record<string, unknown> | null,
        });
        return new Response(Buffer.from(pdfBytes), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${safeBaseName}-report.pdf"`,
            "Cache-Control": "no-store",
          },
        });
      }

      const sanitized = sanitizeScanForJsonExport({
        ...scan,
        categoryScores: (scan.categoryScores || null) as Record<string, number> | null,
        codebaseMetrics: (scan.codebaseMetrics || null) as Record<string, unknown> | null,
      });

      if (format === "csv") {
        const portfolioRepos = await buildNormalizedPortfolioForUser({
          userId: user.id,
          ownerFilter: scan.owner,
          includePrivate: true,
        });
        const matched = portfolioRepos.filter(
          (r) => r.key === `${scan.owner}/${scan.repo}`.toLowerCase()
        );
        const csv = buildPortfolioCsvExport(matched);
        return new Response(csv, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${safeBaseName}-report.csv"`,
            "Cache-Control": "no-store",
          },
        });
      }

      return new Response(JSON.stringify(sanitized, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeBaseName}-report.json"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // Portfolio-level export
    const repos = await buildNormalizedPortfolioForUser({
      userId: user.id,
      ownerFilter: username || null,
      includePrivate,
    });
    const safeUser = (username || "portfolio").replace(/[^A-Za-z0-9._-]/g, "-");

    if (format === "csv") {
      const csv = buildPortfolioCsvExport(repos);
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeUser}-github-portfolio.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const summary = computePortfolioSummary(repos, "ALL");
    return new Response(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          username,
          summary,
          repositories: repos,
        },
        null,
        2
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeUser}-github-portfolio.json"`,
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export failed." },
      { status: 500 }
    );
  }
}
