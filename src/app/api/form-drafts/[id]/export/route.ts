export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { validateFormFieldValue, type MappedFormFieldMeta } from "@/lib/documents/form-mapper";
import { sanitizeDownloadFilename } from "@/lib/documents/storage";
import { parseTemplateFieldsSchema } from "@/lib/documents/template-repo";

function wrapTextLines(text: string, maxChars: number): string[] {
  const paragraphs = text.replace(/\r/g, "").split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word.length > maxChars ? word.slice(0, maxChars) : word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word.length > maxChars ? word.slice(0, maxChars) : word;
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(req.url);
    const format = (url.searchParams.get("format") || "json").toLowerCase();
    const confirmed = url.searchParams.get("confirmed") === "1";

    if (!confirmed) {
      return NextResponse.json(
        {
          error:
            "Explicit user confirmation is required before exporting or finalizing completed form data.",
        },
        { status: 400 }
      );
    }

    if (format !== "json" && format !== "pdf") {
      return NextResponse.json(
        { error: "Unsupported export format. Choose json or pdf." },
        { status: 400 }
      );
    }

    const { id } = await params;
    const draft = await prisma.formDraft.findFirst({
      where: { id, userId: user.id },
      include: { template: true },
    });

    if (!draft) {
      return NextResponse.json({ error: "Form draft not found." }, { status: 404 });
    }

    const fieldsSchema = parseTemplateFieldsSchema(draft.template.fieldsSchema);
    const fieldValues = (draft.fieldValues as Record<string, unknown>) || {};
    const fieldMetadata =
      (draft.fieldMetadata as unknown as Record<string, MappedFormFieldMeta>) || {};

    const validationErrors: Record<string, string> = {};
    for (const field of fieldsSchema) {
      const err = validateFormFieldValue(field, fieldValues[field.key] ?? null);
      if (err) validationErrors[field.key] = err;
    }

    if (Object.keys(validationErrors).length > 0) {
      return NextResponse.json(
        {
          error: "Resolve required or invalid form fields before exporting.",
          validationErrors,
        },
        { status: 422 }
      );
    }

    const baseName = sanitizeDownloadFilename(
      `${draft.template.slug}-${draft.title}`.replace(/\s+/g, "-").toLowerCase()
    ).replace(/[^a-zA-Z0-9._-]/g, "_");

    await prisma.formDraft.update({
      where: { id: draft.id },
      data: { status: "READY_FOR_EXPORT", lastValidatedAt: new Date() },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "FORM_DRAFT_EXPORTED",
        message: `Exported form draft (${draft.template.name}) as ${format.toUpperCase()}`,
        details: `Draft ID ${draft.id} confirmed and exported.`,
      },
    });

    if (format === "json") {
      const payload = {
        schemaVersion: draft.template.version,
        exportedAt: new Date().toISOString(),
        draftId: draft.id,
        title: draft.title,
        template: {
          slug: draft.template.slug,
          name: draft.template.name,
          category: draft.template.category,
        },
        fields: fieldsSchema.map((field) => ({
          key: field.key,
          label: field.label,
          type: field.type,
          required: field.required,
          value: fieldValues[field.key] ?? null,
          sourceDocumentName: fieldMetadata[field.key]?.sourceDocumentName ?? null,
          pageNumber: fieldMetadata[field.key]?.pageNumber ?? null,
          manuallyEdited: Boolean(fieldMetadata[field.key]?.manuallyEdited),
        })),
      };

      return new NextResponse(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${baseName}.json"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      });
    }

    // Build printable PDF via pdf-lib
    const pdfDoc = await PDFDocument.create();
    const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let page = pdfDoc.addPage([612, 792]);
    let y = 748;
    const marginX = 48;

    const ensureSpace = (needed: number) => {
      if (y - needed < 56) {
        page = pdfDoc.addPage([612, 792]);
        y = 748;
      }
    };

    page.drawText("SkillBridge AI — Reviewed Form Summary", {
      x: marginX,
      y,
      size: 16,
      font: boldFont,
      color: rgb(0.04, 0.35, 0.3),
    });
    y -= 22;

    page.drawText(`${draft.template.name} | ${draft.title}`, {
      x: marginX,
      y,
      size: 11,
      font: boldFont,
      color: rgb(0.12, 0.16, 0.22),
    });
    y -= 16;

    page.drawText(
      `Exported: ${new Date().toISOString()}   |   Confirmed by user`,
      {
        x: marginX,
        y,
        size: 9,
        font: regularFont,
        color: rgb(0.4, 0.45, 0.5),
      }
    );
    y -= 24;

    for (const field of fieldsSchema) {
      const rawVal = fieldValues[field.key];
      const displayVal = Array.isArray(rawVal)
        ? rawVal.join(", ")
        : rawVal !== null && rawVal !== undefined && String(rawVal).trim().length > 0
        ? String(rawVal)
        : "Not provided";

      const lines = wrapTextLines(displayVal, 84);
      const sourceDoc = fieldMetadata[field.key]?.sourceDocumentName;
      const pageNum = fieldMetadata[field.key]?.pageNumber;
      const sourceNote = sourceDoc
        ? `Source: ${sourceDoc}${pageNum ? ` (p.${pageNum})` : ""}`
        : fieldMetadata[field.key]?.manuallyEdited
        ? "Entered manually"
        : "No document source";

      ensureSpace(34 + lines.length * 14);

      page.drawText(`${field.label}${field.required ? " *" : ""}`, {
        x: marginX,
        y,
        size: 10,
        font: boldFont,
        color: rgb(0.1, 0.14, 0.2),
      });
      y -= 13;

      for (const line of lines) {
        page.drawText(line || " ", {
          x: marginX,
          y,
          size: 10,
          font: regularFont,
          color: rgb(0.18, 0.22, 0.28),
        });
        y -= 13;
      }

      page.drawText(sourceNote.slice(0, 96), {
        x: marginX,
        y,
        size: 8,
        font: regularFont,
        color: rgb(0.45, 0.5, 0.56),
      });
      y -= 18;
    }

    const pdfBytes = await pdfDoc.save();
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Export form draft API error:", err);
    return NextResponse.json({ error: "Failed to export form draft." }, { status: 500 });
  }
}
