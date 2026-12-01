export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildCsvDocument, parseAnalyticsQuery } from "@/lib/analytics/summary";

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const scope = (searchParams.get("scope") || "pipeline").toLowerCase();
    if (scope !== "pipeline" && scope !== "career") {
      return NextResponse.json(
        { error: "Invalid export scope. Expected pipeline or career." },
        { status: 400 }
      );
    }

    const parsed = parseAnalyticsQuery(searchParams);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const dateFilter =
      parsed.value.windowStart || parsed.value.windowEnd
        ? {
            ...(parsed.value.windowStart ? { gte: parsed.value.windowStart } : {}),
            ...(parsed.value.windowEnd ? { lte: parsed.value.windowEnd } : {}),
          }
        : undefined;

    let csv = "";
    const fileDate = new Date().toISOString().slice(0, 10);
    let filename = `skillbridge-${scope}-${fileDate}.csv`;

    if (scope === "pipeline") {
      const rows = await prisma.jobApplication.findMany({
        where: {
          userId: user.id,
          ...(parsed.value.statusFilter ? { status: parsed.value.statusFilter } : {}),
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        select: {
          company: true,
          roleTitle: true,
          status: true,
          priority: true,
          location: true,
          salaryRange: true,
          matchScore: true,
          appliedAt: true,
          deadline: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 1000,
      });

      csv = buildCsvDocument(
        [
          "Company",
          "Role Title",
          "Status",
          "Priority",
          "Location",
          "Salary Range",
          "Match Score (%)",
          "Applied Date (UTC)",
          "Deadline (UTC)",
          "Created At (UTC)",
          "Updated At (UTC)",
        ],
        rows.map((r) => [
          r.company,
          r.roleTitle,
          r.status,
          r.priority,
          r.location || "",
          r.salaryRange || "",
          r.matchScore ?? "",
          r.appliedAt ? r.appliedAt.toISOString().slice(0, 10) : "",
          r.deadline ? r.deadline.toISOString().slice(0, 10) : "",
          r.createdAt.toISOString(),
          r.updatedAt.toISOString(),
        ])
      );
      filename = `skillbridge-pipeline-analytics-${fileDate}.csv`;
    } else {
      const analyses = await prisma.resumeAnalysis.findMany({
        where: {
          userId: user.id,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        select: {
          type: true,
          score: true,
          matchPercentage: true,
          createdAt: true,
          resume: { select: { title: true } },
          jobDescription: { select: { title: true, company: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });

      csv = buildCsvDocument(
        [
          "Date (UTC)",
          "Assessment Type",
          "Resume Title",
          "Target Job",
          "Company",
          "Score / Match (%)",
        ],
        analyses.map((a) => [
          a.createdAt.toISOString(),
          a.type,
          a.resume?.title || "",
          a.jobDescription?.title || "",
          a.jobDescription?.company || "",
          a.type === "JOB_MATCH" ? a.matchPercentage ?? a.score ?? "" : a.score ?? "",
        ])
      );
      filename = `skillbridge-career-analytics-${fileDate}.csv`;
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Analytics CSV export error:", error);
    return NextResponse.json(
      { error: "Unable to export analytics CSV." },
      { status: 500 }
    );
  }
}
