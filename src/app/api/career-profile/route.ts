export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureCareerCatalogSeeded } from "@/lib/career/catalog-sync";
import { normalizeSkillName } from "@/lib/career/skill-catalog";

const skillEntrySchema = z.object({
  name: z.string().trim().min(1).max(80),
  selfProficiency: z.number().int().min(1).max(5).default(2),
});

const projectEntrySchema = z.object({
  title: z.string().trim().min(1).max(140),
  summary: z.string().trim().max(500).default(""),
  url: z.string().trim().max(300).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
});

const certificationEntrySchema = z.object({
  name: z.string().trim().min(1).max(160),
  issuer: z.string().trim().max(120).optional(),
  year: z.string().trim().max(16).optional(),
});

const updateProfileSchema = z.object({
  targetRole: z.string().trim().max(140).nullable().optional(),
  currentRole: z.string().trim().max(140).nullable().optional(),
  educationSummary: z.string().trim().max(1000).nullable().optional(),
  experienceLevel: z.enum(["ENTRY", "JUNIOR", "MID", "SENIOR", "LEAD"]).optional(),
  technicalSkills: z.array(skillEntrySchema).max(60).optional(),
  projectsEvidence: z.array(projectEntrySchema).max(20).optional(),
  certifications: z.array(certificationEntrySchema).max(25).optional(),
  preferredDomains: z.array(z.string().trim().min(1).max(80)).max(15).optional(),
  weeklyHoursAvailable: z.number().int().min(1).max(80).optional(),
  targetTimelineWeeks: z.number().int().min(1).max(156).nullable().optional(),
  targetCompletionDate: z.string().nullable().optional(),
  learningPreferences: z
    .object({
      style: z.enum(["HANDS_ON", "READING_DOCS", "BALANCED", "VIDEO_AND_PROJECTS"]).optional(),
      pacing: z.enum(["STEADY", "INTENSIVE", "FLEXIBLE"]).optional(),
      focus: z.string().max(200).optional(),
      githubUsername: z.string().trim().max(40).nullable().optional(),
    })
    .optional(),
  preferredLanguage: z.string().trim().min(2).max(16).optional(),
  explanationLevel: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  careerGoals: z.string().trim().max(2000).nullable().optional(),
  constraints: z.string().trim().max(1000).nullable().optional(),
  approvedResumeIds: z.array(z.string().min(1)).max(10).optional(),
  approvedDocumentIds: z.array(z.string().min(1)).max(15).optional(),
  onboardingCompleted: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureCareerCatalogSeeded();

    const [profile, resumes, processedDocs, evidences] = await Promise.all([
      prisma.careerProfile.findUnique({ where: { userId: user.id } }),
      prisma.resume.findMany({
        where: { userId: user.id },
        select: { id: true, title: true, fileName: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.documentRecord.findMany({
        where: {
          userId: user.id,
          status: { in: ["NEEDS_REVIEW", "COMPLETED"] },
        },
        select: {
          id: true,
          originalFileName: true,
          detectedFileType: true,
          status: true,
          updatedAt: true,
          extractions: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              id: true,
              documentType: true,
              summary: true,
              fields: {
                where: { reviewStatus: { not: "REJECTED" } },
                select: {
                  id: true,
                  fieldKey: true,
                  extractedValue: true,
                  editedValue: true,
                  reviewStatus: true,
                  pageNumber: true,
                  evidenceSnippet: true,
                },
              },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 25,
      }),
      prisma.skillEvidence.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      profile: profile ?? {
        userId: user.id,
        targetRole: user.targetRole ?? "",
        currentRole: "",
        educationSummary: "",
        experienceLevel: "JUNIOR",
        technicalSkills: [],
        projectsEvidence: [],
        certifications: [],
        preferredDomains: [],
        weeklyHoursAvailable: 8,
        targetTimelineWeeks: null,
        targetCompletionDate: null,
        learningPreferences: { style: "BALANCED", pacing: "STEADY" },
        preferredLanguage: "en",
        explanationLevel: "INTERMEDIATE",
        careerGoals: "",
        constraints: "",
        approvedResumeIds: [],
        approvedDocumentIds: [],
        onboardingCompleted: false,
      },
      availableResumes: resumes,
      availableDocuments: processedDocs.map((d) => ({
        id: d.id,
        originalFileName: d.originalFileName,
        detectedFileType: d.detectedFileType,
        status: d.status,
        updatedAt: d.updatedAt,
        extraction: d.extractions[0] ?? null,
      })),
      evidences,
    });
  } catch (err) {
    console.error("Career profile GET error:", err);
    return NextResponse.json({ error: "Failed to load career profile." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid career profile payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Verify any explicitly opted-in resume/document IDs belong cleanly to authenticated user
    let verifiedResumeIds: string[] | undefined = undefined;
    if (data.approvedResumeIds !== undefined) {
      const owned = data.approvedResumeIds.length
        ? await prisma.resume.findMany({
            where: { userId: user.id, id: { in: data.approvedResumeIds } },
            select: { id: true },
          })
        : [];
      verifiedResumeIds = owned.map((r) => r.id);
    }

    let verifiedDocIds: string[] | undefined = undefined;
    if (data.approvedDocumentIds !== undefined) {
      const ownedDocs = data.approvedDocumentIds.length
        ? await prisma.documentRecord.findMany({
            where: { userId: user.id, id: { in: data.approvedDocumentIds } },
            select: { id: true },
          })
        : [];
      verifiedDocIds = ownedDocs.map((d) => d.id);
    }

    const targetDate =
      data.targetCompletionDate === undefined
        ? undefined
        : data.targetCompletionDate
        ? new Date(data.targetCompletionDate)
        : null;

    if (targetDate && Number.isNaN(targetDate.getTime())) {
      return NextResponse.json({ error: "Invalid targetCompletionDate." }, { status: 400 });
    }

    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.careerProfile.findUnique({ where: { userId: user.id } });

      const profile = await tx.careerProfile.upsert({
        where: { userId: user.id },
        update: {
          ...(data.targetRole !== undefined ? { targetRole: data.targetRole } : {}),
          ...(data.currentRole !== undefined ? { currentRole: data.currentRole } : {}),
          ...(data.educationSummary !== undefined
            ? { educationSummary: data.educationSummary }
            : {}),
          ...(data.experienceLevel !== undefined
            ? { experienceLevel: data.experienceLevel }
            : {}),
          ...(data.technicalSkills !== undefined
            ? { technicalSkills: data.technicalSkills as Prisma.InputJsonValue }
            : {}),
          ...(data.projectsEvidence !== undefined
            ? { projectsEvidence: data.projectsEvidence as Prisma.InputJsonValue }
            : {}),
          ...(data.certifications !== undefined
            ? { certifications: data.certifications as Prisma.InputJsonValue }
            : {}),
          ...(data.preferredDomains !== undefined
            ? { preferredDomains: data.preferredDomains as Prisma.InputJsonValue }
            : {}),
          ...(data.weeklyHoursAvailable !== undefined
            ? { weeklyHoursAvailable: data.weeklyHoursAvailable }
            : {}),
          ...(data.targetTimelineWeeks !== undefined
            ? { targetTimelineWeeks: data.targetTimelineWeeks }
            : {}),
          ...(targetDate !== undefined ? { targetCompletionDate: targetDate } : {}),
          ...(data.learningPreferences !== undefined
            ? {
                learningPreferences: {
                  ...((existing?.learningPreferences as Record<string, unknown> | null) ?? {}),
                  ...data.learningPreferences,
                } as Prisma.InputJsonValue,
              }
            : {}),
          ...(data.preferredLanguage !== undefined
            ? { preferredLanguage: data.preferredLanguage }
            : {}),
          ...(data.explanationLevel !== undefined
            ? { explanationLevel: data.explanationLevel }
            : {}),
          ...(data.careerGoals !== undefined ? { careerGoals: data.careerGoals } : {}),
          ...(data.constraints !== undefined ? { constraints: data.constraints } : {}),
          ...(verifiedResumeIds !== undefined
            ? { approvedResumeIds: verifiedResumeIds as Prisma.InputJsonValue }
            : {}),
          ...(verifiedDocIds !== undefined
            ? { approvedDocumentIds: verifiedDocIds as Prisma.InputJsonValue }
            : {}),
          ...(data.onboardingCompleted !== undefined
            ? { onboardingCompleted: data.onboardingCompleted }
            : {}),
        },
        create: {
          userId: user.id,
          targetRole: data.targetRole ?? user.targetRole ?? null,
          currentRole: data.currentRole ?? null,
          educationSummary: data.educationSummary ?? null,
          experienceLevel: data.experienceLevel ?? "JUNIOR",
          technicalSkills: (data.technicalSkills ?? []) as Prisma.InputJsonValue,
          projectsEvidence: (data.projectsEvidence ?? []) as Prisma.InputJsonValue,
          certifications: (data.certifications ?? []) as Prisma.InputJsonValue,
          preferredDomains: (data.preferredDomains ?? []) as Prisma.InputJsonValue,
          weeklyHoursAvailable: data.weeklyHoursAvailable ?? 8,
          targetTimelineWeeks: data.targetTimelineWeeks ?? null,
          targetCompletionDate: targetDate ?? null,
          learningPreferences: (data.learningPreferences ?? {
            style: "BALANCED",
            pacing: "STEADY",
          }) as Prisma.InputJsonValue,
          preferredLanguage: data.preferredLanguage ?? "en",
          explanationLevel: data.explanationLevel ?? "INTERMEDIATE",
          careerGoals: data.careerGoals ?? null,
          constraints: data.constraints ?? null,
          approvedResumeIds: (verifiedResumeIds ?? []) as Prisma.InputJsonValue,
          approvedDocumentIds: (verifiedDocIds ?? []) as Prisma.InputJsonValue,
          onboardingCompleted: data.onboardingCompleted ?? Boolean(data.targetRole),
        },
      });

      if (data.targetRole) {
        await tx.user.update({
          where: { id: user.id },
          data: { targetRole: data.targetRole },
        });
      }

      // Sync SELF_REPORTED SkillEvidence cleanly without touching ASSESSED or PROJECT_VERIFIED rows
      if (data.technicalSkills !== undefined) {
        await tx.skillEvidence.deleteMany({
          where: { userId: user.id, evidenceType: "SELF_REPORTED" },
        });
        const seen = new Set<string>();
        for (const item of data.technicalSkills) {
          const norm = normalizeSkillName(item.name);
          if (seen.has(norm.slug)) continue;
          seen.add(norm.slug);
          await tx.skillEvidence.upsert({
            where: {
              userId_skillSlug_evidenceType: {
                userId: user.id,
                skillSlug: norm.slug,
                evidenceType: "SELF_REPORTED",
              },
            },
            update: {
              canonicalName: norm.canonicalName,
              proficiencyLevel: item.selfProficiency,
              confidence: 0.5,
              sourceRef: { kind: "CAREER_PROFILE", id: profile.id, label: "Career Profile" },
              verifiedAt: new Date(),
            },
            create: {
              userId: user.id,
              skillSlug: norm.slug,
              canonicalName: norm.canonicalName,
              evidenceType: "SELF_REPORTED",
              proficiencyLevel: item.selfProficiency,
              confidence: 0.5,
              sourceRef: { kind: "CAREER_PROFILE", id: profile.id, label: "Career Profile" },
              verifiedAt: new Date(),
            },
          });
        }
      }

      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: existing ? "UPDATE_CAREER_PROFILE" : "CREATE_CAREER_PROFILE",
          message: `Saved career profile${profile.targetRole ? ` for ${profile.targetRole}` : ""}`,
          details: `Weekly learning availability: ${profile.weeklyHoursAvailable} hrs/wk.`,
        },
      });

      return profile;
    });

    return NextResponse.json({ success: true, profile: saved });
  } catch (err) {
    console.error("Career profile PUT error:", err);
    return NextResponse.json({ error: "Failed to update career profile." }, { status: 500 });
  }
}
