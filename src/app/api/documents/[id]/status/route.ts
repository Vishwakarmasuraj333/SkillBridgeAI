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
      detectedFileType: true,
      status: true,
      extractionMethod: true,
      extractionOutcome: true,
      pageCount: true,
      extractedCharCount: true,
      errorCode: true,
      errorMessage: true,
      updatedAt: true,
      jobs: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          idempotencyKey: true,
          status: true,
          startedAt: true,
          completedAt: true,
          errorCode: true,
          errorMessage: true,
          createdAt: true,
        },
      },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  return NextResponse.json({
    id: document.id,
    originalFileName: document.originalFileName,
    detectedFileType: document.detectedFileType,
    status: document.status,
    extractionMethod: document.extractionMethod,
    extractionOutcome: document.extractionOutcome,
    pageCount: document.pageCount,
    extractedCharCount: document.extractedCharCount,
    errorCode: document.errorCode,
    errorMessage: document.errorMessage,
    updatedAt: document.updatedAt,
    latestJob: document.jobs[0] ?? null,
    jobs: document.jobs,
  });
}
