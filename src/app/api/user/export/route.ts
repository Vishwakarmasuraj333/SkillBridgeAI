export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [
      profile,
      resumes,
      analyses,
      jobApplications,
      interviews,
      coverLetters,
      repositoryScans,
      careerRoadmaps,
      chatConversations,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: authUser.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          targetRole: true,
          bio: true,
          themePreference: true,
          emailNotifications: true,
          createdAt: true,
        },
      }),
      prisma.resume.findMany({
        where: { userId: authUser.id },
        select: { id: true, title: true, fileName: true, extractionMethod: true, text: true, createdAt: true },
      }),
      prisma.resumeAnalysis.findMany({
        where: { userId: authUser.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.jobApplication.findMany({
        where: { userId: authUser.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.interviewQuestion.findMany({
        where: { userId: authUser.id },
        include: { answers: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.coverLetter.findMany({
        where: { userId: authUser.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.repositoryScan.findMany({
        where: { userId: authUser.id },
        include: { findings: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.careerRoadmap.findMany({
        where: { userId: authUser.id },
        include: { milestones: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.chatConversation.findMany({
        where: { userId: authUser.id },
        include: { messages: true },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      platform: "SkillBridge AI",
      profile,
      resumes,
      analyses,
      jobApplications,
      interviews,
      coverLetters,
      repositoryScans,
      careerRoadmaps,
      chatConversations,
    };

    return new Response(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="skillbridge-ai-data-export.json"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("User data export error:", err);
    return NextResponse.json({ error: "Unable to export user data." }, { status: 500 });
  }
}
