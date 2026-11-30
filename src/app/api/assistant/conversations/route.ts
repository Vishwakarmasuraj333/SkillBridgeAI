export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") || "").trim();
  const includeArchived = searchParams.get("archived") === "true";
  const cursor = searchParams.get("cursor") || undefined;
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 25)));

  const conversations = await prisma.chatConversation.findMany({
    where: {
      userId: user.id,
      archivedAt: includeArchived ? { not: null } : null,
      ...(query ? { title: { contains: query } } : {}),
    },
    orderBy: [{ isPinned: "desc" }, { lastMessageAt: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true,
      title: true,
      isPinned: true,
      archivedAt: true,
      lastMessageAt: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { messages: true } },
    },
  });

  const hasMore = conversations.length > limit;
  const items = hasMore ? conversations.slice(0, limit) : conversations;
  const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

  return NextResponse.json({
    conversations: items,
    nextCursor,
  });
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid conversation payload." }, { status: 400 });
  }

  const conversation = await prisma.chatConversation.create({
    data: {
      userId: user.id,
      title: parsed.data.title || "New Conversation",
    },
  });

  return NextResponse.json({ conversation }, { status: 201 });
}
