export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handleAiRouteError } from "@/lib/ai-route-error";
import { runFullSkillGapAnalysisForUser } from "@/lib/career/evidence-aggregator";
import { generateHybridCareerRoadmap } from "@/lib/career/hybrid-roadmap";
import { calculateRoadmapTimeline, type RoadmapPhaseKey } from "@/lib/career/roadmap-math";

const regenSchema = z.object({
  phaseKeys: z
    .array(
      z.enum([
        "FOUNDATION",
        "CORE_SKILLS",
        "INTERMEDIATE",
        "ADVANCED",
        "PORTFOLIO",
        "INTERVIEW_PREP",
        "JOB_READINESS",
      ])
    )
    .optional(),
  changeNote: z.string().trim().max(300).optional(),
  deterministicOnly: z.boolean().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = regenSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid regeneration payload." }, { status: 400 });
    }

    const existing = await prisma.careerRoadmap.findFirst({
      where: { id, userId: user.id },
      include: {
        phases: { include: { tasks: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Career roadmap not found." }, { status: 404 });
    }

    const targetPhases = parsed.data.phaseKeys as RoadmapPhaseKey[] | undefined;

    const gapResult = await runFullSkillGapAnalysisForUser({
      userId: user.id,
      targetRoleOverride: existing.targetRole,
    });

    // External AI generation happens BEFORE DB mutation — existing roadmap preserved intact if AI fails!
    const regenerated = await generateHybridCareerRoadmap({
      report: gapResult.report,
      weeklyHoursBudget: existing.weeklyHoursBudget,
      deterministicOnly: parsed.data.deterministicOnly,
      phasesFilter: targetPhases,
    });

    const nextVersion = existing.currentVersion + 1;

    const updatedRoadmap = await prisma.$transaction(async (tx) => {
      for (const newPhase of regenerated.phases) {
        const existingPhase = existing.phases.find(
          (p) => p.phaseKey === newPhase.phaseKey
        );

        if (existingPhase) {
          // NEVER delete COMPLETED tasks or tasks where user wrote personal notes
          const preservedTasks = existingPhase.tasks.filter(
            (t) => t.status === "COMPLETED" || (t.userNotes && t.userNotes.trim().length > 0)
          );
          const preservedTitles = new Set(preservedTasks.map((t) => t.title.toLowerCase()));

          await tx.roadmapTask.deleteMany({
            where: {
              phaseId: existingPhase.id,
              status: { not: "COMPLETED" },
              OR: [{ userNotes: null }, { userNotes: "" }],
            },
          });

          let nextOrder = preservedTasks.length + 1;
          for (const taskSpec of newPhase.tasks) {
            if (preservedTitles.has(taskSpec.title.toLowerCase())) continue;
            await tx.roadmapTask.create({
              data: {
                roadmapId: existing.id,
                phaseId: existingPhase.id,
                userId: user.id,
                taskOrder: nextOrder++,
                title: taskSpec.title,
                description: taskSpec.description,
                skillSlug: taskSpec.skillSlug,
                taskType: taskSpec.taskType,
                status: "NOT_STARTED",
                estimatedHours: taskSpec.estimatedHours,
                completionCriteria: taskSpec.completionCriteria,
                deliverable: taskSpec.deliverable,
                resources: taskSpec.resources as unknown as Prisma.InputJsonValue,
              },
            });
          }
        } else {
          const createdPhase = await tx.roadmapPhase.create({
            data: {
              roadmapId: existing.id,
              phaseOrder: newPhase.phaseOrder,
              phaseKey: newPhase.phaseKey,
              title: newPhase.title,
              description: newPhase.description,
              status: "NOT_STARTED",
            },
          });

          await tx.roadmapTask.createMany({
            data: newPhase.tasks.map((taskSpec, idx) => ({
              roadmapId: existing.id,
              phaseId: createdPhase.id,
              userId: user.id,
              taskOrder: idx + 1,
              title: taskSpec.title,
              description: taskSpec.description,
              skillSlug: taskSpec.skillSlug,
              taskType: taskSpec.taskType,
              status: "NOT_STARTED",
              estimatedHours: taskSpec.estimatedHours,
              completionCriteria: taskSpec.completionCriteria,
              deliverable: taskSpec.deliverable,
              resources: taskSpec.resources as unknown as Prisma.InputJsonValue,
            })),
          });
        }
      }

      const allTasksNow = await tx.roadmapTask.findMany({
        where: { roadmapId: existing.id },
      });
      const timeline = calculateRoadmapTimeline({
        tasks: allTasksNow,
        weeklyHoursBudget: existing.weeklyHoursBudget,
      });

      await tx.careerRoadmap.update({
        where: { id: existing.id },
        data: {
          currentVersion: nextVersion,
          skillGapSummary: regenerated.skillGapSummary,
          missingSkills: regenerated.missingSkills as Prisma.InputJsonValue,
          estimatedTotalHours: timeline.remainingEstimatedHours,
          estimatedCompletionDate: new Date(timeline.approximateCompletionDateIso),
        },
      });

      await tx.roadmapVersion.create({
        data: {
          roadmapId: existing.id,
          userId: user.id,
          versionNumber: nextVersion,
          inputSnapshot: {
            phasesFilter: targetPhases ?? "ALL",
            weeklyHoursBudget: existing.weeklyHoursBudget,
          } as Prisma.InputJsonValue,
          gapSnapshot: {
            matchedRequiredCount: gapResult.report.matchedRequiredCount,
            totalRequiredCount: gapResult.report.totalRequiredCount,
            missingCount: gapResult.report.missingCount,
          } as Prisma.InputJsonValue,
          planSnapshot: {
            aiUsed: regenerated.aiUsed,
            aiModel: regenerated.aiModel,
            totalTasks: timeline.totalTasks,
          } as Prisma.InputJsonValue,
          changeSummary:
            parsed.data.changeNote ||
            `Regenerated ${targetPhases?.length ? targetPhases.join(", ") : "all phases"} (completed tasks and user notes preserved).`,
        },
      });

      await tx.roadmapProgressEvent.create({
        data: {
          roadmapId: existing.id,
          userId: user.id,
          eventType: "VERSION_REGENERATED",
          details: `Created roadmap v${nextVersion}. Preserved completed tasks and authored notes.`,
        },
      });

      return tx.careerRoadmap.findUnique({
        where: { id: existing.id },
        include: {
          phases: {
            orderBy: { phaseOrder: "asc" },
            include: { tasks: { orderBy: { taskOrder: "asc" } } },
          },
          milestones: { orderBy: { weekNumber: "asc" } },
          versions: { orderBy: { versionNumber: "desc" } },
          events: { orderBy: { createdAt: "desc" }, take: 30 },
        },
      });
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json({
      success: true,
      version: nextVersion,
      roadmap: updatedRoadmap,
    });
  } catch (error) {
    return handleAiRouteError(
      error,
      "Failed to regenerate selected roadmap phases.",
      "Roadmap regeneration error"
    );
  }
}
