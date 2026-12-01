export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  AVAILABLE_BENCHMARK_ROLES,
  getBenchmarkSkillsForRole,
} from "@/lib/analytics/benchmarks";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const role =
    searchParams.get("role") ||
    user.targetRole ||
    "Full Stack Software Developer";

  const [resumes, analyses, scans] = await Promise.all([
    prisma.resume.findMany({
      where: { userId: user.id },
      select: { id: true, title: true, text: true },
    }),
    prisma.resumeAnalysis.findMany({
      where: { userId: user.id },
      select: { skillsFound: true, missingSkills: true, skillsToAdd: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.repositoryScan.findMany({
      where: { userId: user.id },
      select: { owner: true, repo: true, skillEvidence: true, primaryLanguage: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const combinedResumeText = resumes.map((r) => r.text.toLowerCase()).join("\n");
  const benchmarkSkills = getBenchmarkSkillsForRole(role);

  const evidenceList = benchmarkSkills.map((skill) => {
    const lowerSkill = skill.toLowerCase();
    const inResume = combinedResumeText.includes(lowerSkill);
    const matchingRepos = scans
      .filter((s) => {
        const evidenceArr = Array.isArray(s.skillEvidence)
          ? (s.skillEvidence as Array<{ skill: string }>)
          : [];
        return (
          s.primaryLanguage?.toLowerCase() === lowerSkill ||
          evidenceArr.some((e) => e.skill.toLowerCase().includes(lowerSkill))
        );
      })
      .map((s) => `${s.owner}/${s.repo}`);

    const inAnalysis = analyses.some((a) => {
      const found = Array.isArray(a.skillsFound) ? (a.skillsFound as string[]) : [];
      return found.some((item) => String(item).toLowerCase().includes(lowerSkill));
    });

    const verified = inResume || matchingRepos.length > 0 || inAnalysis;
    return {
      skill,
      verified,
      sources: [
        ...(inResume ? ["Resume text"] : []),
        ...(inAnalysis ? ["AI resume analysis"] : []),
        ...matchingRepos.map((r) => `GitHub: ${r}`),
      ],
    };
  });

  const verifiedCount = evidenceList.filter((e) => e.verified).length;
  const coveragePercentage = Math.round((verifiedCount / benchmarkSkills.length) * 100);

  return NextResponse.json({
    role,
    availableRoles: AVAILABLE_BENCHMARK_ROLES,
    coveragePercentage,
    verifiedCount,
    totalBenchmarkSkills: benchmarkSkills.length,
    evidence: evidenceList,
    dataSourcesCount: {
      resumes: resumes.length,
      analyses: analyses.length,
      githubScans: scans.length,
    },
  });
}
