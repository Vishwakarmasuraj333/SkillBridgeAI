export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { handleAiRouteError } from "@/lib/ai-route-error";
import { processDocumentPipeline } from "@/lib/documents/processor";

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
    const body = (await req.json().catch(() => null)) as { idempotencyKey?: string } | null;

    const result = await processDocumentPipeline({
      documentId: id,
      userId: user.id,
      idempotencyKey: body?.idempotencyKey,
    });

    return NextResponse.json({
      success: true,
      reusedJob: result.reusedJob,
      job: result.job,
      document: result.document,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "DOCUMENT_NOT_FOUND") {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }
    if (err instanceof Error && err.message.includes("Invalid document state transition")) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return handleAiRouteError(
      err,
      "Unable to process document right now.",
      "Document process API error"
    );
  }
}
