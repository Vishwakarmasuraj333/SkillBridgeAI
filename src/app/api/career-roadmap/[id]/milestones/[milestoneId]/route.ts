export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const toggleSchema = z.object({
  isCompleted: z.boolean(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; milestoneId: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, milestoneId } = await params;
  const body = await req.json().catch(() => null);
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "isCompleted boolean is required." }, { status: 400 });
  }

  const roadmap = await prisma.careerRoadmap.findFirst({
    where: { id, userId: user.id },
  });
  if (!roadmap) {
    return NextResponse.json({ error: "Career roadmap not found." }, { status: 404 });
  }

  const milestone = await prisma.careerMilestone.findFirst({
    where: { id: milestoneId, roadmapId: id },
  });
  if (!milestone) {
    return NextResponse.json({ error: "Milestone not found." }, { status: 404 });
  }

  const updated = await prisma.careerMilestone.update({
    where: { id: milestoneId },
    data: {
      isCompleted: parsed.data.isCompleted,
      completedAt: parsed.data.isCompleted ? new Date() : null,
    },
  });

  return NextResponse.json({ success: true, milestone: updated });
}
