export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  calculateRoadmapTimeline,
  evaluateProgressAdaptations,
} from "@/lib/career/roadmap-math";

const applyAdaptationSchema = z.object({
  proposalId: z.string().min(1),
  decision: z.enum(["APPROVE", "DISMISS"]),
});

async function loadProposals(userId: string, roadmapId: string) {
  const roadmap = await prisma.careerRoadmap.findFirst({
    where: { id: roadmapId, userId },
    include: {
      phases: { orderBy: { phaseOrder: "asc" }, include: { tasks: true } },
    },
  });
  if (!roadmap) return null;

  const [profile, assessments, evidences] = await Promise.all([
    prisma.careerProfile.findUnique({ where: { userId } }),
    prisma.skillAssessmentSession.findMany({
      where: { userId, status: "COMPLETED" },
      orderBy: { completedAt: "desc" },
      take: 25,
    }),
    prisma.skillEvidence.findMany({
      where: { userId, proficiencyLevel: { gte: 3 } },
      select: { skillSlug: true },
    }),
  ]);

  const allTasks = roadmap.phases.flatMap((p) => p.tasks);
  const proposals = evaluateProgressAdaptations({
    assessments: assessments.map((a) => ({
      skillSlug: a.skillSlug,
      scorePct: a.scorePct,
      weakTopics: Array.isArray(a.weakTopics) ? (a.weakTopics as string[]) : [],
    })),
    tasks: allTasks.map((t) => ({
      id: t.id,
      skillSlug: t.skillSlug,
      status: t.status,
      title: t.title,
      estimatedHours: t.estimatedHours,
    })),
    previousWeeklyHours: roadmap.weeklyHoursBudget,
    currentWeeklyHours: profile?.weeklyHoursAvailable ?? roadmap.weeklyHoursBudget,
    evidencedSkillSlugs: evidences.map((e) => e.skillSlug),
  });

  return { roadmap, profile, proposals, allTasks };
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const ctx = await loadProposals(user.id, id);
  if (!ctx) {
    return NextResponse.json({ error: "Career roadmap not found." }, { status: 404 });
  }

  return NextResponse.json({ proposals: ctx.proposals });
}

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
    const parsed = applyAdaptationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid adaptation decision payload." }, { status: 400 });
    }

    const ctx = await loadProposals(user.id, id);
    if (!ctx) {
      return NextResponse.json({ error: "Career roadmap not found." }, { status: 404 });
    }

    const proposal = ctx.proposals.find((p) => p.id === parsed.data.proposalId);
    if (!proposal) {
      return NextResponse.json(
        { error: "Adaptation proposal is no longer applicable." },
        { status: 404 }
      );
    }

    if (parsed.data.decision === "DISMISS") {
      await prisma.roadmapProgressEvent.create({
        data: {
          roadmapId: id,
          userId: user.id,
          eventType: "ADAPTATION_APPLIED",
          details: `Dismissed suggested adaptation: ${proposal.title}`,
        },
      });
      return NextResponse.json({ success: true, applied: false });
    }

    const updatedRoadmap = await prisma.$transaction(async (tx) => {
      let changeNote = proposal.title;

      if (proposal.proposedAction === "ADD_REMEDIAL_TASK" && proposal.suggestedTask) {
        const targetPhase =
          ctx.roadmap.phases.find((p) => p.phaseKey === "CORE_SKILLS") ??
          ctx.roadmap.phases[0];
        if (targetPhase) {
          await tx.roadmapTask.create({
            data: {
              roadmapId: id,
              phaseId: targetPhase.id,
              userId: user.id,
              taskOrder: targetPhase.tasks.length + 1,
              title: proposal.suggestedTask.title,
              description: proposal.suggestedTask.description,
              skillSlug: proposal.suggestedTask.skillSlug,
              taskType: proposal.suggestedTask.taskType,
              status: "NOT_STARTED",
              estimatedHours: proposal.suggestedTask.estimatedHours,
              completionCriteria: "Retake skill assessment and score >= 70%.",
              deliverable: "Completed remedial exercise + updated assessment score",
            },
          });
        }
      } else if (proposal.proposedAction === "UPDATE_TIMELINE" && ctx.profile) {
        await tx.careerRoadmap.update({
          where: { id },
          data: { weeklyHoursBudget: ctx.profile.weeklyHoursAvailable },
        });
        changeNote = `Updated weekly hours budget to ${ctx.profile.weeklyHoursAvailable}h/week`;
      } else if (proposal.proposedAction === "MARK_OPTIONAL_REVIEW") {
        const taskId = proposal.id.replace("evidenced-", "");
        const t = ctx.allTasks.find((item) => item.id === taskId);
        if (t && t.status === "NOT_STARTED") {
          await tx.roadmapTask.update({
            where: { id: t.id },
            data: {
              title: `[Fast-Track Review] ${t.title}`,
              estimatedHours: 1,
            },
          });
        }
      }

      const freshTasks = await tx.roadmapTask.findMany({ where: { roadmapId: id } });
      const freshRoadmap = await tx.careerRoadmap.findUnique({ where: { id } });
      const timeline = calculateRoadmapTimeline({
        tasks: freshTasks,
        weeklyHoursBudget: freshRoadmap?.weeklyHoursBudget ?? 8,
      });

      const nextVersion = ctx.roadmap.currentVersion + 1;
      await tx.careerRoadmap.update({
        where: { id },
        data: {
          currentVersion: nextVersion,
          estimatedTotalHours: timeline.remainingEstimatedHours,
          estimatedCompletionDate: new Date(timeline.approximateCompletionDateIso),
        },
      });

      await tx.roadmapVersion.create({
        data: {
          roadmapId: id,
          userId: user.id,
          versionNumber: nextVersion,
          inputSnapshot: { proposalId: proposal.id } as Prisma.InputJsonValue,
          gapSnapshot: { trigger: proposal.triggerType } as Prisma.InputJsonValue,
          planSnapshot: { totalTasks: timeline.totalTasks } as Prisma.InputJsonValue,
          changeSummary: `User-approved adaptation: ${changeNote}`,
        },
      });

      await tx.roadmapProgressEvent.create({
        data: {
          roadmapId: id,
          userId: user.id,
          eventType: "ADAPTATION_APPLIED",
          details: `Approved adaptation: ${changeNote}`,
        },
      });

      return tx.careerRoadmap.findUnique({
        where: { id },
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
    }, { maxWait: 10000, timeout: 25000 });

    return NextResponse.json({
      success: true,
      applied: true,
      roadmap: updatedRoadmap,
    });
  } catch (err) {
    console.error("Roadmap adaptations POST error:", err);
    return NextResponse.json({ error: "Failed to process roadmap adaptation." }, { status: 500 });
  }
}
