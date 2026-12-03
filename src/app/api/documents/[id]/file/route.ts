export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  readPrivateDocumentBuffer,
  sanitizeDownloadFilename,
} from "@/lib/documents/storage";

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
      storageKey: true,
      fileData: true,
      mimeType: true,
      originalFileName: true,
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  try {
    const buffer = await readPrivateDocumentBuffer(document.storageKey, document.fileData);
    const { searchParams } = new URL(req.url);
    const disposition = searchParams.get("download") === "1" ? "attachment" : "inline";
    const safeName = sanitizeDownloadFilename(document.originalFileName);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": document.mimeType || "application/octet-stream",
        "Content-Disposition": `${disposition}; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Document file no longer exists in storage." }, { status: 404 });
  }
}
