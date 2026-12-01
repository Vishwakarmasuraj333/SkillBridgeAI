export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  calculateRoadmapTimeline,
  evaluateProgressAdaptations,
} from "@/lib/career/roadmap-math";

const patchRoadmapSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  targetRole: z.string().trim().min(2).max(140).optional(),
  weeklyHoursBudget: z.number().int().min(1).max(80).optional(),
  targetDeadline: z.string().nullable().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED", "COMPLETED"]).optional(),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const roadmap = await prisma.careerRoadmap.findFirst({
    where: { id, userId: user.id },
    include: {
      milestones: { orderBy: { weekNumber: "asc" } },
      phases: {
        orderBy: { phaseOrder: "asc" },
        include: {
          tasks: { orderBy: { taskOrder: "asc" } },
        },
      },
      versions: { orderBy: { versionNumber: "desc" }, take: 20 },
      events: { orderBy: { createdAt: "desc" }, take: 40 },
    },
  });

  if (!roadmap) {
    return NextResponse.json({ error: "Career roadmap not found." }, { status: 404 });
  }

  const allTasks = roadmap.phases.flatMap((p) => p.tasks);
  const timelineProjection = calculateRoadmapTimeline({
    tasks: allTasks,
    weeklyHoursBudget: roadmap.weeklyHoursBudget,
  });

  const [profile, assessments, evidences] = await Promise.all([
    prisma.careerProfile.findUnique({ where: { userId: user.id } }),
    prisma.skillAssessmentSession.findMany({
      where: { userId: user.id, status: "COMPLETED" },
      orderBy: { completedAt: "desc" },
      take: 25,
    }),
    prisma.skillEvidence.findMany({
      where: { userId: user.id, proficiencyLevel: { gte: 3 } },
      select: { skillSlug: true },
    }),
  ]);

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

  return NextResponse.json({
    roadmap,
    timelineProjection,
    adaptationProposals: proposals,
  });
}

export async function PATCH(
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
    const parsed = patchRoadmapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid roadmap update." },
        { status: 400 }
      );
    }

    const existing = await prisma.careerRoadmap.findFirst({
      where: { id, userId: user.id },
      include: { tasks: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Career roadmap not found." }, { status: 404 });
    }

    const nextDeadline =
      parsed.data.targetDeadline === undefined
        ? undefined
        : parsed.data.targetDeadline
        ? new Date(parsed.data.targetDeadline)
        : null;

    if (nextDeadline && Number.isNaN(nextDeadline.getTime())) {
      return NextResponse.json({ error: "Invalid targetDeadline date." }, { status: 400 });
    }

    const nextHours = parsed.data.weeklyHoursBudget ?? existing.weeklyHoursBudget;
    const timeline = calculateRoadmapTimeline({
      tasks: existing.tasks,
      weeklyHoursBudget: nextHours,
    });

    const updated = await prisma.$transaction(async (tx) => {
      const rm = await tx.careerRoadmap.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.title ? { title: parsed.data.title } : {}),
          ...(parsed.data.targetRole ? { targetRole: parsed.data.targetRole } : {}),
          ...(parsed.data.weeklyHoursBudget !== undefined
            ? {
                weeklyHoursBudget: nextHours,
                estimatedCompletionDate: new Date(timeline.approximateCompletionDateIso),
              }
            : {}),
          ...(nextDeadline !== undefined ? { targetDeadline: nextDeadline } : {}),
          ...(parsed.data.status !== undefined
            ? {
                status: parsed.data.status,
                archivedAt:
                  parsed.data.status === "ARCHIVED"
                    ? new Date()
                    : parsed.data.status === "ACTIVE"
                    ? null
                    : existing.archivedAt,
              }
            : {}),
        },
        include: {
          milestones: { orderBy: { weekNumber: "asc" } },
          phases: {
            orderBy: { phaseOrder: "asc" },
            include: { tasks: { orderBy: { taskOrder: "asc" } } },
          },
          versions: { orderBy: { versionNumber: "desc" } },
          events: { orderBy: { createdAt: "desc" }, take: 30 },
        },
      });

      await tx.roadmapProgressEvent.create({
        data: {
          roadmapId: existing.id,
          userId: user.id,
          eventType: "STATUS_CHANGED",
          details: `Updated roadmap settings${parsed.data.status ? ` (status: ${parsed.data.status})` : ""}${
            parsed.data.weeklyHoursBudget ? ` (${parsed.data.weeklyHoursBudget} hrs/wk)` : ""
          }.`,
        },
      });

      return rm;
    });

    return NextResponse.json({
      success: true,
      roadmap: updated,
      timelineProjection: timeline,
    });
  } catch (err) {
    console.error("Career roadmap PATCH error:", err);
    return NextResponse.json({ error: "Failed to update career roadmap." }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const deleted = await prisma.careerRoadmap.deleteMany({
    where: { id, userId: user.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Career roadmap not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
