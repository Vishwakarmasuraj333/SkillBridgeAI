export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateRoadmapTimeline } from "@/lib/career/roadmap-math";

const taskPatchSchema = z.object({
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "BLOCKED", "COMPLETED"]).optional(),
  userNotes: z.string().trim().max(2000).nullable().optional(),
  blockerNote: z.string().trim().max(600).nullable().optional(),
  estimatedHours: z.number().min(0.5).max(120).optional(),
  actualHoursSpent: z.number().min(0).max(200).optional(),
  logHoursDelta: z.number().min(0.25).max(40).optional(),
  dueDate: z.string().nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; taskId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, taskId } = await params;
    const body = await req.json().catch(() => null);
    const parsed = taskPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid task update payload." },
        { status: 400 }
      );
    }

    const task = await prisma.roadmapTask.findFirst({
      where: { id: taskId, roadmapId: id, userId: user.id },
      include: { roadmap: true },
    });

    if (!task) {
      return NextResponse.json({ error: "Roadmap task not found." }, { status: 404 });
    }

    const nextDueDate =
      parsed.data.dueDate === undefined
        ? undefined
        : parsed.data.dueDate
        ? new Date(parsed.data.dueDate)
        : null;

    if (nextDueDate && Number.isNaN(nextDueDate.getTime())) {
      return NextResponse.json({ error: "Invalid dueDate value." }, { status: 400 });
    }

    const nextHoursSpent =
      parsed.data.actualHoursSpent !== undefined
        ? parsed.data.actualHoursSpent
        : parsed.data.logHoursDelta !== undefined
        ? Number((task.actualHoursSpent + parsed.data.logHoursDelta).toFixed(2))
        : task.actualHoursSpent;

    const result = await prisma.$transaction(async (tx) => {
      const nextStatus = parsed.data.status ?? task.status;
      const updatedTask = await tx.roadmapTask.update({
        where: { id: task.id },
        data: {
          ...(parsed.data.status !== undefined
            ? {
                status: nextStatus,
                completedAt:
                  nextStatus === "COMPLETED"
                    ? new Date()
                    : nextStatus === "NOT_STARTED" || nextStatus === "IN_PROGRESS"
                    ? null
                    : task.completedAt,
              }
            : {}),
          ...(parsed.data.userNotes !== undefined ? { userNotes: parsed.data.userNotes } : {}),
          ...(parsed.data.blockerNote !== undefined ? { blockerNote: parsed.data.blockerNote } : {}),
          ...(parsed.data.estimatedHours !== undefined
            ? { estimatedHours: parsed.data.estimatedHours }
            : {}),
          ...(nextHoursSpent !== task.actualHoursSpent
            ? { actualHoursSpent: nextHoursSpent }
            : {}),
          ...(nextDueDate !== undefined ? { dueDate: nextDueDate } : {}),
        },
      });

      // Recompute phase status from all sibling tasks inside this phase
      const phaseTasks = await tx.roadmapTask.findMany({
        where: { phaseId: task.phaseId, roadmapId: id },
      });
      const allCompleted =
        phaseTasks.length > 0 && phaseTasks.every((t) => t.status === "COMPLETED");
      const anyActive = phaseTasks.some(
        (t) => t.status === "IN_PROGRESS" || t.status === "COMPLETED" || t.status === "BLOCKED"
      );
      const nextPhaseStatus = allCompleted
        ? "COMPLETED"
        : anyActive
        ? "IN_PROGRESS"
        : "NOT_STARTED";

      await tx.roadmapPhase.update({
        where: { id: task.phaseId },
        data: { status: nextPhaseStatus },
      });

      // Recompute overall roadmap timeline projection & completion status
      const allRoadmapTasks = await tx.roadmapTask.findMany({
        where: { roadmapId: id },
      });
      const timeline = calculateRoadmapTimeline({
        tasks: allRoadmapTasks,
        weeklyHoursBudget: task.roadmap.weeklyHoursBudget,
      });

      await tx.careerRoadmap.update({
        where: { id },
        data: {
          estimatedTotalHours: timeline.remainingEstimatedHours,
          estimatedCompletionDate: new Date(timeline.approximateCompletionDateIso),
        },
      });

      const eventType =
        parsed.data.status === "COMPLETED"
          ? "TASK_COMPLETED"
          : parsed.data.status === "NOT_STARTED" && task.status === "COMPLETED"
          ? "TASK_REOPENED"
          : parsed.data.status === "BLOCKED"
          ? "TASK_BLOCKED"
          : parsed.data.logHoursDelta !== undefined || parsed.data.actualHoursSpent !== undefined
          ? "TIME_LOGGED"
          : "NOTE_UPDATED";

      await tx.roadmapProgressEvent.create({
        data: {
          roadmapId: id,
          userId: user.id,
          taskId: task.id,
          eventType,
          hoursLogged:
            parsed.data.logHoursDelta ??
            (parsed.data.actualHoursSpent !== undefined
              ? Math.max(0, parsed.data.actualHoursSpent - task.actualHoursSpent)
              : null),
          details: `Updated task "${task.title}" (${nextStatus}).`,
        },
      });

      return { updatedTask, timeline, nextPhaseStatus };
    }, { maxWait: 10000, timeout: 20000 });

    return NextResponse.json({
      success: true,
      task: result.updatedTask,
      phaseStatus: result.nextPhaseStatus,
      timelineProjection: result.timeline,
    });
  } catch (err) {
    console.error("Roadmap task PATCH error:", err);
    return NextResponse.json({ error: "Failed to update roadmap task." }, { status: 500 });
  }
}
