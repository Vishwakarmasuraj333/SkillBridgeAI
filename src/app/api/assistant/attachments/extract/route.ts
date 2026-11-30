export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { extractAttachmentContent } from "@/lib/assistant/attachments";

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const extracted = await extractAttachmentContent({
      buffer,
      name: file.name,
      mimeType: file.type || "text/plain",
      size: file.size,
    });

    return NextResponse.json({ success: true, attachment: extracted });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to validate or extract attachment.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
