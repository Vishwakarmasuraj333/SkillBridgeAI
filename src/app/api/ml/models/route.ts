export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { fetchMlService } from "@/lib/ml-client";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = await fetchMlService<{ models: unknown[] }>("/models");
  if (!res.ok) {
    return NextResponse.json({ error: res.error, offline: true }, { status: res.status });
  }
  return NextResponse.json(res.data);
}
