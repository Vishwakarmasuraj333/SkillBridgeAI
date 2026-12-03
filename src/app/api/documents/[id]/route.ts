export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteDocumentSafely } from "@/lib/documents/processor";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const document = await prisma.documentRecord.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      userId: true,
      originalFileName: true,
      mimeType: true,
      detectedFileType: true,
      sizeBytes: true,
      sha256Hash: true,
      storageKey: true,
      status: true,
      extractionMethod: true,
      extractionOutcome: true,
      pageCount: true,
      extractedCharCount: true,
      rawTextPreview: true,
      retentionExpiresAt: true,
      errorCode: true,
      errorMessage: true,
      createdAt: true,
      updatedAt: true,
      jobs: { orderBy: { createdAt: "desc" }, take: 5 },
      extractions: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          fields: { orderBy: { fieldKey: "asc" } },
        },
      },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  return NextResponse.json({ document });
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
    const deleted = await deleteDocumentSafely(id, user.id);
    if (!deleted) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Document and associated extracted records permanently deleted.",
    });
  } catch (err) {
    console.error("Delete document API error:", err);
    return NextResponse.json({ error: "Unable to delete document." }, { status: 500 });
  }
}
