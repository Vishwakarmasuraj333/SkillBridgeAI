export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const APPLICATION_STATUSES = [
  "SAVED",
  "APPLIED",
  "ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
] as const;

const createApplicationSchema = z.object({
  company: z.string().trim().min(1, "Company name is required.").max(140),
  roleTitle: z.string().trim().min(2, "Role title is required.").max(160),
  jobUrl: z
    .string()
    .trim()
    .url("Must be a valid HTTP/HTTPS URL.")
    .refine((u) => /^https?:\/\//i.test(u), "Only http/https job links are allowed.")
    .optional()
    .or(z.literal("")),
  sourceType: z.enum(["USER_SUPPLIED", "EXTERNAL_IMPORT"]).default("USER_SUPPLIED"),
  status: z.enum(APPLICATION_STATUSES).default("SAVED"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  location: z.string().trim().max(140).optional(),
  salaryRange: z.string().trim().max(100).optional(),
  matchScore: z.number().int().min(0).max(100).optional(),
  deadline: z.string().datetime().optional().nullable(),
  reminderAt: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(8000).optional(),
  resumeId: z.string().trim().optional().nullable(),
  jobDescriptionId: z.string().trim().optional().nullable(),
});

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim().toUpperCase() || "";
    const query = searchParams.get("q")?.trim() || "";

    const where: Prisma.JobApplicationWhereInput = { userId: user.id };
    if (
      status &&
      (APPLICATION_STATUSES as readonly string[]).includes(status)
    ) {
      where.status = status;
    }
    if (query) {
      where.OR = [
        { company: { contains: query } },
        { roleTitle: { contains: query } },
        { location: { contains: query } },
      ];
    }

    const [applications, groupedCounts] = await Promise.all([
      prisma.jobApplication.findMany({
        where,
        include: {
          resume: { select: { id: true, title: true, fileName: true } },
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 100,
      }),
      prisma.jobApplication.groupBy({
        by: ["status"],
        where: { userId: user.id },
        _count: { _all: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {
      SAVED: 0,
      APPLIED: 0,
      ASSESSMENT: 0,
      INTERVIEW: 0,
      OFFER: 0,
      REJECTED: 0,
    };
    for (const row of groupedCounts) {
      statusCounts[row.status] = row._count._all;
    }

    return NextResponse.json({ applications, statusCounts });
  } catch (err) {
    console.error("List job applications error:", err);
    return NextResponse.json({ error: "Failed to load job applications." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = createApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid job application payload." },
        { status: 400 }
      );
    }

    if (parsed.data.resumeId) {
      const ownedResume = await prisma.resume.findFirst({
        where: { id: parsed.data.resumeId, userId: user.id },
        select: { id: true },
      });
      if (!ownedResume) {
        return NextResponse.json({ error: "Referenced resume was not found." }, { status: 404 });
      }
    }

    if (parsed.data.jobDescriptionId) {
      const ownedJd = await prisma.jobDescription.findFirst({
        where: { id: parsed.data.jobDescriptionId, userId: user.id },
        select: { id: true },
      });
      if (!ownedJd) {
        return NextResponse.json({ error: "Referenced job description was not found." }, { status: 404 });
      }
    }

    const nowIso = new Date().toISOString();
    const initialHistory = [
      {
        status: parsed.data.status,
        changedAt: nowIso,
        note: "Application record created",
      },
    ];

    const created = await prisma.jobApplication.create({
      data: {
        userId: user.id,
        company: parsed.data.company,
        roleTitle: parsed.data.roleTitle,
        jobUrl: parsed.data.jobUrl || null,
        sourceType: parsed.data.sourceType,
        status: parsed.data.status,
        priority: parsed.data.priority,
        location: parsed.data.location || null,
        salaryRange: parsed.data.salaryRange || null,
        matchScore: parsed.data.matchScore ?? null,
        deadline: parsed.data.deadline ? new Date(parsed.data.deadline) : null,
        reminderAt: parsed.data.reminderAt ? new Date(parsed.data.reminderAt) : null,
        appliedAt: parsed.data.status === "APPLIED" ? new Date() : null,
        notes: parsed.data.notes || null,
        resumeId: parsed.data.resumeId || null,
        jobDescriptionId: parsed.data.jobDescriptionId || null,
        statusHistory: initialHistory as unknown as Prisma.InputJsonValue,
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "JOB_APPLICATION_CREATED",
        message: `Added ${parsed.data.roleTitle} at ${parsed.data.company} (${parsed.data.status})`,
      },
    });

    return NextResponse.json({ application: created }, { status: 201 });
  } catch (err) {
    console.error("Create job application error:", err);
    return NextResponse.json({ error: "Failed to save job application." }, { status: 500 });
  }
}
