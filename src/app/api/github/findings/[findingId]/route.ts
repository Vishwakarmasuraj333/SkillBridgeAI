export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeFindingSeverity, RUBRIC_DIMENSIONS } from "@/lib/github/rubric";

const reviewSchema = z.object({
  reviewStatus: z.enum(["OPEN", "CONFIRMED", "FALSE_POSITIVE", "RESOLVED"]),
  reviewNote: z.string().trim().max(600).optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ findingId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { findingId } = await params;
    const body = await req.json().catch(() => null);
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid finding review payload." },
        { status: 400 }
      );
    }

    const existing = await prisma.repositoryFinding.findFirst({
      where: {
        id: findingId,
        scan: { userId: user.id },
      },
      include: {
        scan: {
          include: { findings: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Finding not found." }, { status: 404 });
    }

    const updatedFinding = await prisma.repositoryFinding.update({
      where: { id: findingId },
      data: {
        reviewStatus: parsed.data.reviewStatus,
        reviewNote: parsed.data.reviewNote ?? existing.reviewNote,
        reviewedAt: new Date(),
      },
    });

    // Recompute security hygiene score if a SECURITY finding was marked FALSE_POSITIVE / RESOLVED / OPEN
    if (existing.category === "SECURITY" && existing.scan.status === "COMPLETED") {
      const refreshedFindings = existing.scan.findings.map((f) =>
        f.id === findingId ? updatedFinding : f
      );
      const activeSec = refreshedFindings.filter(
        (f) =>
          f.category === "SECURITY" &&
          f.reviewStatus !== "FALSE_POSITIVE" &&
          f.reviewStatus !== "RESOLVED"
      );

      let crit = 0;
      let high = 0;
      let med = 0;
      let low = 0;
      for (const f of activeSec) {
        const sev = normalizeFindingSeverity(f.severity);
        if (sev === "CRITICAL") crit++;
        else if (sev === "HIGH") high++;
        else if (sev === "MEDIUM") med++;
        else if (sev === "LOW") low++;
      }

      const readmeRev = (existing.scan.readmeReview || {}) as { hasSecurityPolicy?: boolean };
      const newSecurityScore = Math.max(
        0,
        100 - crit * 35 - high * 20 - med * 15 - low * 5 - (readmeRev.hasSecurityPolicy ? 0 : 5)
      );

      const oldCats = (existing.scan.categoryScores || {}) as Record<string, number>;
      const nextCats = {
        documentation: oldCats.documentation ?? 0,
        engineering: oldCats.engineering ?? 0,
        testing: oldCats.testing ?? 0,
        security: newSecurityScore,
        structure: oldCats.structure ?? 0,
      };
      const newOverall = Math.round(
        nextCats.documentation * RUBRIC_DIMENSIONS.documentation.weight +
          nextCats.engineering * RUBRIC_DIMENSIONS.engineering.weight +
          nextCats.testing * RUBRIC_DIMENSIONS.testing.weight +
          nextCats.security * RUBRIC_DIMENSIONS.security.weight +
          nextCats.structure * RUBRIC_DIMENSIONS.structure.weight
      );

      await prisma.repositoryScan.update({
        where: { id: existing.scan.id },
        data: {
          categoryScores: nextCats,
          overallScore: newOverall,
        },
      });
    }

    return NextResponse.json({ success: true, finding: updatedFinding });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update finding." },
      { status: 500 }
    );
  }
}
