export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  isPinned: z.boolean().optional(),
  archived: z.boolean().optional(),
  clearMessages: z.boolean().optional(),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const conversation = await prisma.chatConversation.findFirst({
    where: { id, userId: user.id },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const cursor = searchParams.get("cursor") || undefined;
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 50)));

  const messages = await prisma.chatMessage.findMany({
    where: { conversationId: id, userId: user.id },
    orderBy: { createdAt: "asc" },
    take: limit,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      feedbacks: {
        where: { userId: user.id },
        select: { rating: true, feedbackText: true },
      },
    },
  });

  return NextResponse.json({
    conversation,
    messages: messages.map((m) => ({
      ...m,
      feedback: m.feedbacks[0] || null,
    })),
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await prisma.chatConversation.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  if (parsed.data.clearMessages) {
    await prisma.chatMessage.deleteMany({
      where: { conversationId: id, userId: user.id },
    });
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updateData.title = parsed.data.title;
  if (parsed.data.isPinned !== undefined) updateData.isPinned = parsed.data.isPinned;
  if (parsed.data.archived !== undefined) {
    updateData.archivedAt = parsed.data.archived ? new Date() : null;
  }

  const updated =
    Object.keys(updateData).length > 0
      ? await prisma.chatConversation.update({
          where: { id },
          data: updateData,
        })
      : existing;

  return NextResponse.json({ conversation: updated });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await prisma.chatConversation.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  await prisma.chatConversation.delete({ where: { id } });
  return NextResponse.json({ success: true, deletedId: id });
}
