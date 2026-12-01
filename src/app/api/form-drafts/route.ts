export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mapSourcesToFormTemplate, type SourceFieldFact } from "@/lib/documents/form-mapper";
import { listAndEnsureFormTemplates, parseTemplateFieldsSchema } from "@/lib/documents/template-repo";

const createDraftSchema = z.object({
  templateId: z.string().min(1),
  title: z.string().min(1).max(160).optional(),
  documentIds: z.array(z.string().min(1)).max(15).default([]),
  trustedDocumentId: z.string().min(1).nullable().optional(),
});

export async function loadUserDocumentFacts(userId: string, documentIds: string[]): Promise<{
  verifiedDocumentIds: string[];
  sourceFacts: SourceFieldFact[];
}> {
  if (documentIds.length === 0) {
    return { verifiedDocumentIds: [], sourceFacts: [] };
  }

  const docs = await prisma.documentRecord.findMany({
    where: {
      userId,
      id: { in: documentIds },
    },
    include: {
      extractions: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          fields: true,
        },
      },
    },
  });

  const verifiedDocumentIds = docs.map((d) => d.id);
  const sourceFacts: SourceFieldFact[] = [];

  for (const doc of docs) {
    const latest = doc.extractions[0];
    if (!latest) continue;
    for (const field of latest.fields) {
      const effectiveValue = field.editedValue ?? field.extractedValue;
      sourceFacts.push({
        id: field.id,
        fieldKey: field.fieldKey,
        documentId: doc.id,
        documentName: doc.originalFileName,
        value: effectiveValue,
        pageNumber: field.pageNumber,
        sourceSection: field.sourceSection,
        evidenceSnippet: field.evidenceSnippet,
        extractionMethod: field.extractionMethod,
        confidence: field.confidence,
        reviewStatus: field.reviewStatus,
      });
    }
  }

  return { verifiedDocumentIds, sourceFacts };
}

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const drafts = await prisma.formDraft.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 40,
      include: {
        template: {
          select: {
            id: true,
            slug: true,
            name: true,
            category: true,
            version: true,
            fieldsSchema: true,
          },
        },
      },
    });

    return NextResponse.json({ drafts });
  } catch (err) {
    console.error("List form drafts API error:", err);
    return NextResponse.json({ error: "Failed to load form drafts." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid draft payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await listAndEnsureFormTemplates();

    const template = await prisma.formTemplate.findFirst({
      where: {
        OR: [{ id: parsed.data.templateId }, { slug: parsed.data.templateId }],
      },
    });

    if (!template) {
      return NextResponse.json({ error: "Form template not found." }, { status: 404 });
    }

    const { verifiedDocumentIds, sourceFacts } = await loadUserDocumentFacts(
      user.id,
      parsed.data.documentIds
    );

    if (
      parsed.data.documentIds.length > 0 &&
      verifiedDocumentIds.length !== new Set(parsed.data.documentIds).size
    ) {
      return NextResponse.json(
        { error: "One or more selected documents were not found." },
        { status: 404 }
      );
    }

    const fieldsSchema = parseTemplateFieldsSchema(template.fieldsSchema);
    const mapped = mapSourcesToFormTemplate({
      fieldsSchema,
      sourceFacts,
      trustedDocumentId: parsed.data.trustedDocumentId ?? null,
    });

    const isValid =
      mapped.missingRequiredFields.length === 0 &&
      Object.keys(mapped.validationErrors).length === 0;

    const draftTitle =
      parsed.data.title?.trim() ||
      `${template.name} — ${new Date().toISOString().slice(0, 10)}`;

    const draft = await prisma.formDraft.create({
      data: {
        userId: user.id,
        templateId: template.id,
        title: draftTitle,
        status: isValid ? "VALIDATED" : "DRAFT",
        sourceDocumentIds: verifiedDocumentIds as Prisma.InputJsonValue,
        fieldValues: mapped.fieldValues as Prisma.InputJsonValue,
        fieldMetadata: mapped.fieldMetadata as unknown as Prisma.InputJsonValue,
        lastValidatedAt: isValid ? new Date() : null,
      },
      include: {
        template: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "FORM_DRAFT_CREATED",
        message: `Created form draft for ${template.name}`,
        details: `Mapped ${verifiedDocumentIds.length} document(s); conflicts detected: ${mapped.conflictsDetected}.`,
      },
    });

    return NextResponse.json(
      {
        draft,
        mappingSummary: {
          missingRequiredFields: mapped.missingRequiredFields,
          validationErrors: mapped.validationErrors,
          conflictsDetected: mapped.conflictsDetected,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create form draft API error:", err);
    return NextResponse.json({ error: "Failed to create form draft." }, { status: 500 });
  }
}
