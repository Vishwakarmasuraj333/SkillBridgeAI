export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canTransitionDocumentState } from "@/lib/documents/state-machine";

const fieldReviewUpdateSchema = z.object({
  id: z.string().min(1),
  reviewStatus: z.enum(["PENDING", "APPROVED", "EDITED", "REJECTED"]),
  editedValue: z.unknown().optional(),
});

const reviewRequestSchema = z.object({
  fields: z.array(fieldReviewUpdateSchema).max(100).default([]),
  markCompleted: z.boolean().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = reviewRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const document = await prisma.documentRecord.findFirst({
      where: { id, userId: user.id },
      include: {
        extractions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { fields: true },
        },
      },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const latestExtraction = document.extractions[0];
    if (!latestExtraction) {
      return NextResponse.json(
        { error: "No extraction exists yet for this document." },
        { status: 409 }
      );
    }

    const allowedFieldIds = new Set(latestExtraction.fields.map((f) => f.id));

    await prisma.$transaction(async (tx) => {
      for (const item of parsed.data.fields) {
        if (!allowedFieldIds.has(item.id)) continue;

        const data: Prisma.DocumentExtractedFieldUpdateInput = {
          reviewStatus: item.reviewStatus,
        };
        if (item.editedValue !== undefined) {
          data.editedValue =
            item.editedValue === null
              ? undefined
              : (item.editedValue as Prisma.InputJsonValue);
        }

        await tx.documentExtractedField.updateMany({
          where: {
            id: item.id,
            documentId: document.id,
            userId: user.id,
          },
          data,
        });
      }

      if (parsed.data.markCompleted) {
        if (
          document.status !== "COMPLETED" &&
          canTransitionDocumentState(document.status, "COMPLETED")
        ) {
          await tx.documentRecord.update({
            where: { id: document.id },
            data: { status: "COMPLETED" },
          });
        }
      }

      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: "DOCUMENT_FIELDS_REVIEWED",
          message: `Reviewed document fields (${document.originalFileName})`,
          details: `Updated ${parsed.data.fields.length} fields. Completed: ${Boolean(
            parsed.data.markCompleted
          )}.`,
        },
      });
    });

    const refreshed = await prisma.documentRecord.findFirst({
      where: { id: document.id, userId: user.id },
      include: {
        extractions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { fields: { orderBy: { fieldKey: "asc" } } },
        },
      },
    });

    return NextResponse.json({
      success: true,
      document: refreshed,
    });
  } catch (err) {
    console.error("Review document fields API error:", err);
    return NextResponse.json({ error: "Failed to save field review." }, { status: 500 });
  }
}
