export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { fetchMlService, getMlServiceBaseUrl } from "@/lib/ml-client";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = await fetchMlService<{ status: string; service: string; modelLoaded: boolean }>(
    "/health"
  );
  if (!res.ok) {
    return NextResponse.json({
      online: true,
      fastApiOnline: false,
      builtinFallback: true,
      mode: "builtin-ts",
      url: getMlServiceBaseUrl(),
      note: "Built-in TypeScript TF-IDF & Job Risk engine is active (Python FastAPI service offline).",
    });
  }
  return NextResponse.json({
    online: true,
    fastApiOnline: true,
    builtinFallback: false,
    mode: "fastapi-sklearn",
    url: getMlServiceBaseUrl(),
    ...res.data,
  });
}
