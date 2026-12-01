export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { APPLICATION_STATUS_ORDER } from "@/lib/analytics/summary";

const APPLICATION_STATUSES = APPLICATION_STATUS_ORDER;

const updateSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  company: z.string().trim().min(1).max(140).optional(),
  roleTitle: z.string().trim().min(2).max(160).optional(),
  location: z.string().trim().max(140).optional().nullable(),
  salaryRange: z.string().trim().max(100).optional().nullable(),
  deadline: z.string().datetime().optional().nullable(),
  reminderAt: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(8000).optional().nullable(),
  statusNote: z.string().trim().max(240).optional(),
});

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
    const existing = await prisma.jobApplication.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job application not found." }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const history = Array.isArray(existing.statusHistory)
      ? ([...existing.statusHistory] as Array<Record<string, unknown>>)
      : [];

    const data: Prisma.JobApplicationUpdateInput = {};
    if (parsed.data.company !== undefined) data.company = parsed.data.company;
    if (parsed.data.roleTitle !== undefined) data.roleTitle = parsed.data.roleTitle;
    if (parsed.data.priority !== undefined) data.priority = parsed.data.priority;
    if (parsed.data.location !== undefined) data.location = parsed.data.location;
    if (parsed.data.salaryRange !== undefined) data.salaryRange = parsed.data.salaryRange;
    if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;
    if (parsed.data.deadline !== undefined) {
      data.deadline = parsed.data.deadline ? new Date(parsed.data.deadline) : null;
    }
    if (parsed.data.reminderAt !== undefined) {
      data.reminderAt = parsed.data.reminderAt ? new Date(parsed.data.reminderAt) : null;
    }

    if (parsed.data.status !== undefined && parsed.data.status !== existing.status) {
      data.status = parsed.data.status;
      if (parsed.data.status === "APPLIED" && !existing.appliedAt) {
        data.appliedAt = new Date();
      }
      history.push({
        from: existing.status,
        status: parsed.data.status,
        changedAt: new Date().toISOString(),
        note: parsed.data.statusNote || `Moved to ${parsed.data.status}`,
      });
      data.statusHistory = history as unknown as Prisma.InputJsonValue;
    }

    const updated = await prisma.jobApplication.update({
      where: { id },
      data,
    });

    return NextResponse.json({ application: updated });
  } catch (err) {
    console.error("Update job application error:", err);
    return NextResponse.json({ error: "Failed to update job application." }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.jobApplication.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job application not found." }, { status: 404 });
    }

    await prisma.jobApplication.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete job application error:", err);
    return NextResponse.json({ error: "Failed to delete job application." }, { status: 500 });
  }
}
