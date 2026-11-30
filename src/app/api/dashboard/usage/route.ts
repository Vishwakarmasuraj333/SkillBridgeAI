export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [records, totalResumes, totalScans, totalAnalyses] = await Promise.all([
    prisma.usageRecord.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.resume.count({ where: { userId: user.id } }),
    prisma.repositoryScan.count({ where: { userId: user.id } }),
    prisma.resumeAnalysis.count({ where: { userId: user.id } }),
  ]);

  const byFeature: Record<string, number> = {};
  for (const r of records) {
    byFeature[r.feature] = (byFeature[r.feature] || 0) + r.tokensOrUnits;
  }

  return NextResponse.json({
    usage: {
      totalAiCalls: records.length,
      byFeature,
      totalResumes,
      totalScans,
      totalAnalyses,
      recentRecords: records.slice(0, 20),
    },
  });
}
