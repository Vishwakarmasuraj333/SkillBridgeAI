export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AIConfigurationError, generateCareerRoadmapAI } from "@/lib/ai";

const createRoadmapSchema = z.object({
  targetRole: z.string().trim().min(2, "Target role is required.").max(140),
  currentSkills: z.array(z.string().trim().min(1)).max(50).default([]),
  learningGoals: z.string().trim().max(1500).optional(),
  resumeId: z.string().trim().optional(),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const roadmaps = await prisma.careerRoadmap.findMany({
    where: { userId: user.id },
    include: {
      milestones: {
        orderBy: { weekNumber: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ roadmaps });
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = createRoadmapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid roadmap request." },
        { status: 400 }
      );
    }

    let resumeExcerpt = "";
    if (parsed.data.resumeId) {
      const resume = await prisma.resume.findFirst({
        where: { id: parsed.data.resumeId, userId: user.id },
      });
      if (resume) {
        resumeExcerpt = resume.text.slice(0, 3500);
      }
    }

    const generated = await generateCareerRoadmapAI({
      targetRole: parsed.data.targetRole,
      currentSkills: parsed.data.currentSkills,
      learningGoals: parsed.data.learningGoals,
      resumeExcerpt,
    });

    const roadmap = await prisma.careerRoadmap.create({
      data: {
        userId: user.id,
        targetRole: parsed.data.targetRole,
        currentSkills: parsed.data.currentSkills,
        missingSkills: generated.missingSkills,
        skillGapSummary: generated.skillGapSummary,
        weeklyPlan: generated.weeklyPlan,
        projectSuggestions: generated.projectSuggestions,
        milestones: {
          create: generated.weeklyPlan.map((w) => ({
            weekNumber: w.weekNumber,
            title: w.title,
            description: w.description,
            category: w.category || "SKILL",
          })),
        },
      },
      include: {
        milestones: {
          orderBy: { weekNumber: "asc" },
        },
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "CREATE_CAREER_ROADMAP",
        message: `Generated career roadmap for ${parsed.data.targetRole}`,
        details: `Created ${roadmap.milestones.length} learning milestones.`,
      },
    });

    return NextResponse.json({ success: true, roadmap }, { status: 201 });
  } catch (error) {
    if (error instanceof AIConfigurationError) {
      return NextResponse.json(
        { error: error.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    console.error("Career roadmap creation error:", error);
    return NextResponse.json(
      { error: "Failed to generate career roadmap." },
      { status: 500 }
    );
  }
}
