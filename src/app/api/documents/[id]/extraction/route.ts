export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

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
      originalFileName: true,
      status: true,
      extractionMethod: true,
      extractionOutcome: true,
      pageCount: true,
      extractedCharCount: true,
      rawTextPreview: true,
      errorCode: true,
      errorMessage: true,
      extractions: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          fields: {
            orderBy: { fieldKey: "asc" },
          },
        },
      },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  return NextResponse.json({
    document: {
      id: document.id,
      originalFileName: document.originalFileName,
      status: document.status,
      extractionMethod: document.extractionMethod,
      extractionOutcome: document.extractionOutcome,
      pageCount: document.pageCount,
      extractedCharCount: document.extractedCharCount,
      rawTextPreview: document.rawTextPreview,
      errorCode: document.errorCode,
      errorMessage: document.errorMessage,
    },
    extraction: document.extractions[0] ?? null,
  });
}
