export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createStarterResumeData, normalizeResumeData } from "@/lib/resume-normalizer";
import { resolveTemplateConfig } from "@/lib/resume-templates/template-registry";

const createBuilderDocSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  templateId: z.string().trim().min(1).max(80).optional(),
  structuredData: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const documents = await prisma.resumeBuilderDocument.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ success: true, documents });
  } catch (error: unknown) {
    console.error("Failed to retrieve resume documents:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to retrieve documents." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = createBuilderDocSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid resume builder payload." },
        { status: 400 }
      );
    }

    const template = resolveTemplateConfig(parsed.data.templateId || "ats-classic");
    const normalized = parsed.data.structuredData
      ? normalizeResumeData(parsed.data.structuredData)
      : createStarterResumeData(user.name || "Candidate", user.email || "");

    const title =
      parsed.data.title ||
      (normalized.personalInfo.fullName
        ? `${normalized.personalInfo.fullName} — Resume`
        : "My Professional Resume");

    const jsonPayload = normalized as unknown as Prisma.InputJsonValue;

    const document = await prisma.resumeBuilderDocument.create({
      data: {
        userId: user.id,
        title,
        templateId: template.id,
        templateType: template.isFree ? "FREE" : "PREMIUM",
        structuredData: jsonPayload,
        sectionOrder: [
          "summary",
          "experience",
          "projects",
          "skills",
          "education",
          "certifications",
          "achievements",
        ],
        isPremium: !template.isFree,
      },
    });

    await Promise.all([
      prisma.resumeVersion.create({
        data: {
          documentId: document.id,
          userId: user.id,
          versionNumber: 1,
          templateId: document.templateId,
          structuredData: jsonPayload,
          note: parsed.data.structuredData ? "Created from JSON import" : "Created from starter template",
        },
      }),
      prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "CREATE_RESUME_BUILDER",
          message: `Created resume builder document: ${document.title}`,
          details: `Template: ${template.name} (${template.id})`,
        },
      }),
    ]);

    return NextResponse.json({ success: true, document }, { status: 201 });
  } catch (error: unknown) {
    console.error("Failed to create resume builder document:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create resume document." },
      { status: 500 }
    );
  }
}
