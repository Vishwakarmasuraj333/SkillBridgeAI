export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveTemplateConfig } from "@/lib/resume-templates/template-registry";
import { normalizeResumeData } from "@/lib/resume-normalizer";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const builderDoc = await prisma.resumeBuilderDocument.findFirst({
      where: { id: id, userId: user.id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 15,
        },
      },
    });

    if (!builderDoc) {
      return NextResponse.json({ error: "Resume builder document not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, document: builderDoc });
  } catch (error: unknown) {
    console.error("Retrieve document error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to retrieve document." },
      { status: 500 }
    );
  }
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
    const body = (await req.json()) as {
      title?: string;
      templateId?: string;
      templateType?: string;
      structuredData?: Prisma.InputJsonValue;
      sectionOrder?: Prisma.InputJsonValue;
      htmlSnapshot?: string;
      saveVersion?: boolean;
      versionNote?: string;
    };

    const builderDoc = await prisma.resumeBuilderDocument.findFirst({
      where: { id: id, userId: user.id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 15,
        },
      },
    });

    if (!builderDoc) {
      return NextResponse.json({ error: "Resume builder document not found." }, { status: 404 });
    }

    const dataToUpdate: Prisma.ResumeBuilderDocumentUpdateInput = {};
    if (body.title !== undefined) dataToUpdate.title = body.title;
    if (body.templateId !== undefined) {
      const tInfo = resolveTemplateConfig(body.templateId);
      dataToUpdate.templateId = tInfo.id;
      dataToUpdate.templateType = tInfo.isFree ? "FREE" : "PREMIUM";
    }
    if (body.templateType !== undefined) dataToUpdate.templateType = body.templateType;
    if (body.structuredData !== undefined) {
      dataToUpdate.structuredData = normalizeResumeData(body.structuredData) as unknown as Prisma.InputJsonValue;
    }
    if (body.sectionOrder !== undefined) dataToUpdate.sectionOrder = body.sectionOrder;
    if (body.htmlSnapshot !== undefined) dataToUpdate.htmlSnapshot = body.htmlSnapshot;

    const updated = await prisma.resumeBuilderDocument.update({
      where: { id: id },
      data: dataToUpdate,
    });

    if (body.saveVersion === true) {
      const latestVersion = await prisma.resumeVersion.findFirst({
        where: { documentId: id, userId: user.id },
        orderBy: { versionNumber: "desc" },
      });
      await prisma.resumeVersion.create({
        data: {
          documentId: id,
          userId: user.id,
          versionNumber: (latestVersion?.versionNumber ?? 0) + 1,
          templateId: updated.templateId,
          structuredData: updated.structuredData as object,
          note: typeof body.versionNote === "string" ? body.versionNote.slice(0, 160) : "Manual snapshot",
        },
      });
    }

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "UPDATE_RESUME_BUILDER",
        message: `Updated resume builder document: ${updated.title}`,
        details: `Updated fields: ${Object.keys(dataToUpdate).join(", ")}`,
      },
    });

    return NextResponse.json({ success: true, document: updated });
  } catch (error: unknown) {
    console.error("Update document error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update document." },
      { status: 500 }
    );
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

    const builderDoc = await prisma.resumeBuilderDocument.findFirst({
      where: { id: id, userId: user.id },
    });

    if (!builderDoc) {
      return NextResponse.json({ error: "Resume builder document not found." }, { status: 404 });
    }

    await prisma.resumeBuilderDocument.delete({
      where: { id: id },
    });

    return NextResponse.json({ success: true, message: "Document deleted successfully." });
  } catch (error: unknown) {
    console.error("Delete document error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete document." },
      { status: 500 }
    );
  }
}
