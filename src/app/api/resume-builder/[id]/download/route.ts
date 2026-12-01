export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateResumePdfBuffer } from "@/lib/pdf/generate-resume-pdf";
import { normalizeResumeData } from "@/lib/resume-normalizer";
import { resolveTemplateConfig } from "@/lib/resume-templates/template-registry";

async function handlePdfDownload(req: Request, id: string) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const builderDoc = await prisma.resumeBuilderDocument.findFirst({
      where: { id, userId: user.id },
    });

    if (!builderDoc) {
      return NextResponse.json({ success: false, message: "Document not found." }, { status: 404 });
    }

    let overrideTemplateId: string | undefined;
    let overrideStructuredData: unknown;
    if (req.method === "POST") {
      const body = (await req.json().catch(() => null)) as {
        templateId?: string;
        structuredData?: unknown;
      } | null;
      if (body?.templateId) overrideTemplateId = body.templateId;
      if (body?.structuredData) overrideStructuredData = body.structuredData;
    }

    const templateConfig = resolveTemplateConfig(
      overrideTemplateId || builderDoc.templateId || "ats-classic"
    );

    let structuredData = (overrideStructuredData ??
      builderDoc.structuredData) as Record<string, unknown> | null;

    if (
      !structuredData ||
      typeof structuredData !== "object" ||
      Object.keys(structuredData).length === 0
    ) {
      structuredData = {
        personalInfo: {
          fullName: user.name || "Candidate Name",
          jobTitle: builderDoc.title || "Resume Profile",
          email: user.email || "",
        },
        summary: "Professional resume profile generated from SkillBridge AI.",
      };
    }

    const normalizedData = normalizeResumeData(structuredData);

    const pdfBuffer = await generateResumePdfBuffer({
      data: normalizedData,
      templateId: templateConfig.id,
    });

    const fullName = normalizedData.personalInfo.fullName || "Candidate";
    const safeName = fullName.replace(/[^A-Za-z0-9_-]+/g, "_");
    const safeTemplate = templateConfig.name.replace(/[^A-Za-z0-9_-]+/g, "_");
    const fileName = `${safeName}_Resume_${safeTemplate}_${Date.now()}.pdf`;

    await prisma.activityLog
      .create({
        data: {
          userId: user.id,
          action: "DOWNLOAD_RESUME_PDF",
          message: `Downloaded resume PDF for document: ${builderDoc.title}`,
          details: `Template: "${templateConfig.name}". Filename: "${fileName}". Engine: pdf-lib`,
        },
      })
      .catch(() => null);

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Length": String(pdfBuffer.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    console.error("[PDF_DOWNLOAD_ERROR]", error);
    return NextResponse.json(
      {
        success: false,
        message: "Unable to download PDF. Please refresh and try again.",
      },
      { status: 500 }
    );
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return handlePdfDownload(req, id);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return handlePdfDownload(req, id);
}
