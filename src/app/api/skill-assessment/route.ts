export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  AVAILABLE_BENCHMARK_ROLES,
  getBenchmarkSkillsForRole,
} from "@/lib/analytics/benchmarks";
import {
  buildAssessmentQuestions,
  scoreAssessmentSession,
} from "@/lib/career/assessment-bank";
import {
  CANONICAL_SKILLS,
  normalizeSkillName,
} from "@/lib/career/skill-catalog";

const quizSubmissionSchema = z.object({
  mode: z.enum(["MCQ", "SCENARIO", "MIXED"]).default("MIXED"),
  skillSlug: z.string().trim().min(1).max(80),
  roleTitle: z.string().trim().max(140).optional(),
  seed: z.number().int().optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedOptionIndex: z.number().int().min(0).max(10).nullable(),
      })
    )
    .min(1)
    .max(20),
});

const projectEvidenceSchema = z.object({
  mode: z.literal("PROJECT_EVIDENCE"),
  skillSlug: z.string().trim().min(1).max(80),
  roleTitle: z.string().trim().max(140).optional(),
  artifactUrl: z
    .string()
    .trim()
    .url("Provide a valid http:// or https:// repository or artifact URL.")
    .refine((u) => /^https?:\/\//i.test(u), "Only http/https URLs are permitted."),
  summaryNote: z.string().trim().min(10, "Describe what this project demonstrates.").max(800),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action");

  if (action === "questions") {
    const skillInput = searchParams.get("skillSlug") || "typescript";
    const norm = normalizeSkillName(skillInput);
    const seedParam = searchParams.get("seed");
    const seed = seedParam !== null && !Number.isNaN(Number(seedParam)) ? Number(seedParam) : undefined;
    const questions = buildAssessmentQuestions({
      skillSlug: norm.slug,
      canonicalName: norm.canonicalName,
      limit: 5,
      seed,
    }).map((q) => ({
      id: q.id,
      skillSlug: q.skillSlug,
      mode: q.mode,
      difficulty: q.difficulty,
      topic: q.topic,
      prompt: q.prompt,
      options: q.options,
    }));

    return NextResponse.json({
      skillSlug: norm.slug,
      canonicalName: norm.canonicalName,
      version: "1.0.0",
      questions,
    });
  }

  const role =
    searchParams.get("role") ||
    user.targetRole ||
    "Full Stack Software Developer";

  const [resumes, analyses, scans, sessions, evidences] = await Promise.all([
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
    prisma.skillAssessmentSession.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        responses: true,
      },
    }),
    prisma.skillEvidence.findMany({
      where: { userId: user.id },
    }),
  ]);

  const combinedResumeText = resumes.map((r) => r.text.toLowerCase()).join("\n");
  const benchmarkSkills = getBenchmarkSkillsForRole(role);

  const evidenceList = benchmarkSkills.map((skill) => {
    const lowerSkill = skill.toLowerCase();
    const norm = normalizeSkillName(skill);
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

    const assessedMatches = sessions.filter(
      (s) => s.skillSlug === norm.slug && s.status === "COMPLETED" && (s.scorePct ?? 0) >= 55
    );
    const directEvidence = evidences.filter((e) => e.skillSlug === norm.slug && e.proficiencyLevel >= 2);

    const verified =
      inResume ||
      matchingRepos.length > 0 ||
      inAnalysis ||
      assessedMatches.length > 0 ||
      directEvidence.length > 0;

    return {
      skill,
      skillSlug: norm.slug,
      verified,
      sources: [
        ...(inResume ? ["Resume text"] : []),
        ...(inAnalysis ? ["AI resume analysis"] : []),
        ...matchingRepos.map((r) => `GitHub: ${r}`),
        ...(assessedMatches.length > 0
          ? [`Assessment (${assessedMatches[0].scorePct}%)`]
          : []),
        ...directEvidence.map((e) => `${e.evidenceType} (L${e.proficiencyLevel})`),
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
      assessments: sessions.length,
    },
    sessions,
    questionBankSkills: CANONICAL_SKILLS.map((s) => ({
      slug: s.slug,
      canonicalName: s.canonicalName,
      category: s.category,
    })),
  });
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    // Mode A: Project / Artifact Link Verification
    if ((body as { mode?: string }).mode === "PROJECT_EVIDENCE") {
      const parsed = projectEvidenceSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid project evidence payload." },
          { status: 400 }
        );
      }

      const norm = normalizeSkillName(parsed.data.skillSlug);
      const session = await prisma.$transaction(async (tx) => {
        const created = await tx.skillAssessmentSession.create({
          data: {
            userId: user.id,
            version: "1.0.0",
            skillSlug: norm.slug,
            roleTitle: parsed.data.roleTitle ?? null,
            assessmentMode: "PROJECT_EVIDENCE",
            status: "COMPLETED",
            questionSet: {
              artifactUrl: parsed.data.artifactUrl,
              summaryNote: parsed.data.summaryNote,
            } as Prisma.InputJsonValue,
            scorePct: 80,
            derivedProficiency: 3,
            weakTopics: [] as Prisma.InputJsonValue,
            artifactUrl: parsed.data.artifactUrl,
            mentorNotes: parsed.data.summaryNote,
            completedAt: new Date(),
          },
        });

        await tx.skillEvidence.upsert({
          where: {
            userId_skillSlug_evidenceType: {
              userId: user.id,
              skillSlug: norm.slug,
              evidenceType: "PROJECT_VERIFIED",
            },
          },
          update: {
            canonicalName: norm.canonicalName,
            proficiencyLevel: 3,
            confidence: 0.9,
            sourceRef: {
              kind: "PROJECT_EVIDENCE",
              id: created.id,
              label: `Project link: ${parsed.data.artifactUrl}`,
            },
            verifiedAt: new Date(),
          },
          create: {
            userId: user.id,
            skillSlug: norm.slug,
            canonicalName: norm.canonicalName,
            evidenceType: "PROJECT_VERIFIED",
            proficiencyLevel: 3,
            confidence: 0.9,
            sourceRef: {
              kind: "PROJECT_EVIDENCE",
              id: created.id,
              label: `Project link: ${parsed.data.artifactUrl}`,
            },
            verifiedAt: new Date(),
          },
        });

        await tx.activityLog.create({
          data: {
            userId: user.id,
            action: "SKILL_PROJECT_VERIFIED",
            message: `Submitted project evidence for ${norm.canonicalName}`,
            details: `Linked artifact URL for verified competency review.`,
          },
        });

        return created;
      });

      return NextResponse.json({ success: true, session }, { status: 201 });
    }

    // Mode B: Deterministic MCQ / Scenario Assessment
    const parsed = quizSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid assessment submission.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const norm = normalizeSkillName(parsed.data.skillSlug);
    const questions = buildAssessmentQuestions({
      skillSlug: norm.slug,
      canonicalName: norm.canonicalName,
      limit: 5,
      seed: parsed.data.seed,
    });

    const graded = scoreAssessmentSession({
      questions,
      answers: parsed.data.answers,
    });

    const session = await prisma.$transaction(async (tx) => {
      const created = await tx.skillAssessmentSession.create({
        data: {
          userId: user.id,
          version: "1.0.0",
          skillSlug: norm.slug,
          roleTitle: parsed.data.roleTitle ?? null,
          assessmentMode: parsed.data.mode,
          status: "COMPLETED",
          questionSet: questions.map((q) => ({
            id: q.id,
            topic: q.topic,
            prompt: q.prompt,
            options: q.options,
          })) as Prisma.InputJsonValue,
          scorePct: graded.scorePct,
          derivedProficiency: graded.derivedProficiency,
          weakTopics: graded.weakTopics as Prisma.InputJsonValue,
          completedAt: new Date(),
          responses: {
            create: graded.results.map((r) => ({
              questionId: r.questionId,
              skillSlug: r.skillSlug,
              promptText: r.prompt,
              userAnswer:
                r.selectedOptionIndex !== null
                  ? String(r.selectedOptionIndex)
                  : "UNANSWERED",
              isCorrect: r.isCorrect,
              explanation: r.explanation,
              pointsAwarded: r.isCorrect ? 1 : 0,
              maxPoints: 1,
            })),
          },
        },
        include: { responses: true },
      });

      await tx.skillEvidence.upsert({
        where: {
          userId_skillSlug_evidenceType: {
            userId: user.id,
            skillSlug: norm.slug,
            evidenceType: "ASSESSED",
          },
        },
        update: {
          canonicalName: norm.canonicalName,
          proficiencyLevel: graded.derivedProficiency,
          confidence: 0.88,
          sourceRef: {
            kind: "ASSESSMENT",
            id: created.id,
            label: `Assessment (${graded.scorePct}%)`,
          },
          verifiedAt: new Date(),
        },
        create: {
          userId: user.id,
          skillSlug: norm.slug,
          canonicalName: norm.canonicalName,
          evidenceType: "ASSESSED",
          proficiencyLevel: graded.derivedProficiency,
          confidence: 0.88,
          sourceRef: {
            kind: "ASSESSMENT",
            id: created.id,
            label: `Assessment (${graded.scorePct}%)`,
          },
          verifiedAt: new Date(),
        },
      });

      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: "SKILL_ASSESSMENT_COMPLETED",
          message: `Completed ${norm.canonicalName} assessment (${graded.scorePct}%)`,
          details: `Derived proficiency level ${graded.derivedProficiency}/5.`,
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        success: true,
        session,
        grading: graded,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Skill assessment POST error:", err);
    return NextResponse.json({ error: "Failed to record skill assessment." }, { status: 500 });
  }
}
