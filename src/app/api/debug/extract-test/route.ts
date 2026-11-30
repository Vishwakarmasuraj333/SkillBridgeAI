export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { extractResumeText, ExtractionError } from "@/lib/resume-extractor";

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided in form field 'file'" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let pdfParseTextLength = 0;
    let geminiAttempted = false;
    let geminiTextLength = 0;
    let text = "";
    let method = "";

    try {
      const result = await extractResumeText({
        buffer,
        fileName: file.name,
        mimeType: file.type || "application/pdf",
      });
      text = result.text;
      method = result.method;
      pdfParseTextLength = result.pdfParseTextLength || 0;
      geminiAttempted = result.geminiAttempted || false;
      geminiTextLength = result.geminiTextLength || 0;
    } catch (err: unknown) {
      const extractionErr = err instanceof ExtractionError ? err : null;
      return NextResponse.json(
        {
          success: false,
          error: err instanceof Error ? err.message : String(err),
          pdfParseTextLength: extractionErr?.pdfParseTextLength || 0,
          geminiAttempted: extractionErr?.geminiAttempted || false,
          geminiTextLength: extractionErr?.geminiTextLength || 0,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      mimeType: file.type,
      size: file.size,
      pdfParseTextLength: pdfParseTextLength || (method === "pdf-parse" ? text.length : 0),
      geminiAttempted: geminiAttempted || method.startsWith("gemini"),
      geminiTextLength: geminiTextLength || (method.startsWith("gemini") ? text.length : 0),
      method,
      preview: text.substring(0, 300),
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
