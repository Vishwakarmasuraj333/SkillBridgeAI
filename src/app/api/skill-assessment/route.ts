export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const ROLE_SKILL_BENCHMARKS: Record<string, string[]> = {
  "Full Stack Software Developer": [
    "TypeScript",
    "React",
    "Next.js",
    "Node.js",
    "SQL",
    "Prisma",
    "REST APIs",
    "Git",
    "Docker",
    "Automated Testing",
  ],
  "Backend & API Engineer": [
    "Python",
    "Node.js",
    "SQL",
    "PostgreSQL",
    "MySQL",
    "Docker",
    "CI/CD",
    "Authentication",
    "Unit Testing",
    "System Design",
  ],
  "ML / Data Science Engineer": [
    "Python",
    "Pandas",
    "NumPy",
    "Scikit-learn",
    "SQL",
    "FastAPI",
    "Model Evaluation",
    "Feature Engineering",
    "Git",
    "Docker",
  ],
  "Frontend React Engineer": [
    "TypeScript",
    "React",
    "Next.js",
    "Tailwind CSS",
    "Accessibility",
    "HTML5",
    "CSS3",
    "State Management",
    "Testing",
    "Git",
  ],
};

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
  const benchmarkSkills =
    ROLE_SKILL_BENCHMARKS[role] || ROLE_SKILL_BENCHMARKS["Full Stack Software Developer"];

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
    availableRoles: Object.keys(ROLE_SKILL_BENCHMARKS),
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
