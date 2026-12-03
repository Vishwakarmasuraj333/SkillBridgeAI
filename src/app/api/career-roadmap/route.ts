export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handleAiRouteError } from "@/lib/ai-route-error";
import { ensureCareerCatalogSeeded } from "@/lib/career/catalog-sync";
import { runFullSkillGapAnalysisForUser } from "@/lib/career/evidence-aggregator";
import { generateHybridCareerRoadmap } from "@/lib/career/hybrid-roadmap";
import { calculateRoadmapTimeline } from "@/lib/career/roadmap-math";
import { normalizeSkillName } from "@/lib/career/skill-catalog";

const createRoadmapSchema = z.object({
  title: z.string().trim().max(160).optional(),
  targetRole: z.string().trim().min(2, "Target role is required.").max(140),
  goalType: z.enum(["ROLE_TRANSITION", "UPSKILL", "JOB_SPECIFIC", "CUSTOM"]).default("ROLE_TRANSITION"),
  currentSkills: z.array(z.string().trim().min(1)).max(50).default([]),
  learningGoals: z.string().trim().max(1500).optional(),
  constraints: z.string().trim().max(1000).optional(),
  weeklyHoursBudget: z.number().int().min(1).max(80).optional(),
  targetDeadline: z.string().nullable().optional(),
  resumeId: z.string().trim().optional(),
  explicitResumeIds: z.array(z.string().min(1)).max(10).optional(),
  explicitDocumentIds: z.array(z.string().min(1)).max(15).optional(),
  jobDescriptionId: z.string().min(1).optional(),
  jobDescriptionText: z.string().trim().max(25000).optional(),
  customSkillNames: z.array(z.string().trim().min(1).max(60)).max(25).optional(),
  deterministicOnly: z.boolean().optional(),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status");

  const roadmaps = await prisma.careerRoadmap.findMany({
    where: {
      userId: user.id,
      ...(statusFilter && statusFilter !== "ALL"
        ? { status: statusFilter }
        : { status: { not: "ARCHIVED" } }),
    },
    include: {
      milestones: { orderBy: { weekNumber: "asc" } },
      phases: {
        orderBy: { phaseOrder: "asc" },
        include: {
          tasks: { orderBy: { taskOrder: "asc" } },
        },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 10,
        select: { id: true, versionNumber: true, changeSummary: true, createdAt: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const enriched = roadmaps.map((rm) => {
    const allTasks = rm.phases.flatMap((p) => p.tasks);
    return {
      ...rm,
      timelineProjection: calculateRoadmapTimeline({
        tasks: allTasks,
        weeklyHoursBudget: rm.weeklyHoursBudget,
      }),
    };
  });

  return NextResponse.json({ roadmaps: enriched });
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureCareerCatalogSeeded();

    const body = await req.json().catch(() => null);
    const parsed = createRoadmapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid roadmap request." },
        { status: 400 }
      );
    }

    // Legacy single resumeId merges cleanly into explicitResumeIds
    const resumeIds = Array.from(
      new Set([
        ...(parsed.data.explicitResumeIds ?? []),
        ...(parsed.data.resumeId ? [parsed.data.resumeId] : []),
      ])
    );

    const gapResult = await runFullSkillGapAnalysisForUser({
      userId: user.id,
      targetRoleOverride: parsed.data.targetRole,
      jobDescriptionId: parsed.data.jobDescriptionId,
      jobDescriptionText: parsed.data.jobDescriptionText,
      customSkillNames: parsed.data.customSkillNames,
      explicitResumeIds: resumeIds.length > 0 ? resumeIds : undefined,
      explicitDocumentIds: parsed.data.explicitDocumentIds,
    });

    // If caller supplied explicit ad-hoc currentSkills in request, record self-reported normalized gaps
    const weeklyHoursBudget =
      parsed.data.weeklyHoursBudget ?? gapResult.weeklyHoursAvailable ?? 8;

    const generated = await generateHybridCareerRoadmap({
      report: gapResult.report,
      weeklyHoursBudget,
      learningGoals: parsed.data.learningGoals,
      constraints: parsed.data.constraints,
      deterministicOnly: parsed.data.deterministicOnly,
    });

    const targetDeadlineDate = parsed.data.targetDeadline
      ? new Date(parsed.data.targetDeadline)
      : null;

    if (targetDeadlineDate && Number.isNaN(targetDeadlineDate.getTime())) {
      return NextResponse.json({ error: "Invalid targetDeadline date." }, { status: 400 });
    }

    const roadmap = await prisma.$transaction(async (tx) => {
      // Seed self-reported currentSkills if provided inline without overwriting assessed evidence
      for (const rawSkill of parsed.data.currentSkills) {
        const norm = normalizeSkillName(rawSkill);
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
            verifiedAt: new Date(),
          },
          create: {
            userId: user.id,
            skillSlug: norm.slug,
            canonicalName: norm.canonicalName,
            evidenceType: "SELF_REPORTED",
            proficiencyLevel: 2,
            confidence: 0.5,
            sourceRef: { kind: "ROADMAP_INPUT", label: "Roadmap declaration" },
          },
        });
      }

      const createdRoadmap = await tx.careerRoadmap.create({
        data: {
          userId: user.id,
          title: parsed.data.title?.trim() || generated.title,
          targetRole: parsed.data.targetRole,
          goalType: parsed.data.goalType,
          currentSkills: parsed.data.currentSkills as Prisma.InputJsonValue,
          missingSkills: generated.missingSkills as Prisma.InputJsonValue,
          skillGapSummary: generated.skillGapSummary,
          weeklyPlan: generated.weeklyPlan as unknown as Prisma.InputJsonValue,
          projectSuggestions: generated.projectSuggestions as unknown as Prisma.InputJsonValue,
          interviewPrepPlan: generated.interviewPrepPlan as unknown as Prisma.InputJsonValue,
          dataSourcesSummary: gapResult.dataSources as unknown as Prisma.InputJsonValue,
          status: "ACTIVE",
          currentVersion: 1,
          weeklyHoursBudget,
          targetDeadline: targetDeadlineDate,
          estimatedTotalHours: generated.timelineProjection.totalEstimatedHours,
          estimatedCompletionDate: new Date(
            generated.timelineProjection.approximateCompletionDateIso
          ),
        },
      });

      const createdPhases: Array<{ id: string; phaseKey: string; weekNumber: number }> = [];

      for (const phaseSpec of generated.phases) {
        const phase = await tx.roadmapPhase.create({
          data: {
            roadmapId: createdRoadmap.id,
            phaseOrder: phaseSpec.phaseOrder,
            phaseKey: phaseSpec.phaseKey,
            title: phaseSpec.title,
            description: phaseSpec.description,
            status: "NOT_STARTED",
          },
        });

        createdPhases.push({
          id: phase.id,
          phaseKey: phase.phaseKey,
          weekNumber: phaseSpec.phaseOrder,
        });

        if (phaseSpec.tasks.length > 0) {
          await tx.roadmapTask.createMany({
            data: phaseSpec.tasks.map((t, idx) => ({
              roadmapId: createdRoadmap.id,
              phaseId: phase.id,
              userId: user.id,
              taskOrder: idx + 1,
              title: t.title,
              description: t.description,
              skillSlug: t.skillSlug,
              taskType: t.taskType,
              status: "NOT_STARTED",
              estimatedHours: t.estimatedHours,
              completionCriteria: t.completionCriteria,
              deliverable: t.deliverable,
              resources: t.resources as unknown as Prisma.InputJsonValue,
            })),
          });
        }
      }

      const phaseIdByCategory = new Map(createdPhases.map((p) => [p.phaseKey, p.id]));

      if (generated.weeklyPlan.length > 0) {
        await tx.careerMilestone.createMany({
          data: generated.weeklyPlan.map((w) => ({
            roadmapId: createdRoadmap.id,
            phaseId: phaseIdByCategory.get(w.category) ?? null,
            weekNumber: w.weekNumber,
            title: w.title,
            description: w.description,
            category: w.category || "SKILL",
            deliverable: w.deliverable,
            reviewCriteria: w.reviewCriteria,
            status: "PENDING",
          })),
        });
      }

      await tx.roadmapVersion.create({
        data: {
          roadmapId: createdRoadmap.id,
          userId: user.id,
          versionNumber: 1,
          inputSnapshot: {
            targetRole: parsed.data.targetRole,
            weeklyHoursBudget,
            learningGoals: parsed.data.learningGoals ?? null,
            dataSources: gapResult.dataSources,
          } as unknown as Prisma.InputJsonValue,
          gapSnapshot: {
            matchedRequiredCount: gapResult.report.matchedRequiredCount,
            totalRequiredCount: gapResult.report.totalRequiredCount,
            missingCount: gapResult.report.missingCount,
            learningSequence: gapResult.report.learningSequence,
          } as unknown as Prisma.InputJsonValue,
          planSnapshot: {
            phasesCount: generated.phases.length,
            aiUsed: generated.aiUsed,
            aiModel: generated.aiModel,
            estimatedTotalHours: generated.timelineProjection.totalEstimatedHours,
          } as unknown as Prisma.InputJsonValue,
          changeSummary: "Initial hybrid roadmap created from deterministic skill-gap scoring.",
        },
      });

      await tx.roadmapProgressEvent.create({
        data: {
          roadmapId: createdRoadmap.id,
          userId: user.id,
          eventType: "STATUS_CHANGED",
          details: `Created roadmap v1 (${generated.aiUsed ? `Gemini ${generated.aiModel}` : "Deterministic plan"}).`,
        },
      });

      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: "CREATE_CAREER_ROADMAP",
          message: `Generated career roadmap for ${parsed.data.targetRole}`,
          details: `Created ${generated.phases.length} phases across ${generated.timelineProjection.totalTasks} actionable tasks.`,
        },
      });

      return tx.careerRoadmap.findUnique({
        where: { id: createdRoadmap.id },
        include: {
          milestones: { orderBy: { weekNumber: "asc" } },
          phases: {
            orderBy: { phaseOrder: "asc" },
            include: { tasks: { orderBy: { taskOrder: "asc" } } },
          },
          versions: { orderBy: { versionNumber: "desc" } },
        },
      });
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json(
      {
        success: true,
        roadmap,
        timelineProjection: generated.timelineProjection,
        skillGapReport: gapResult.report,
        dataSources: gapResult.dataSources,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleAiRouteError(
      error,
      "Failed to generate career roadmap.",
      "Career roadmap creation error"
    );
  }
}
