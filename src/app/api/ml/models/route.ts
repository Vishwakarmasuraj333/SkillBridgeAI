export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { fetchMlService } from "@/lib/ml-client";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = await fetchMlService<{ models: unknown[] }>("/models");
  if (res.ok) {
    return NextResponse.json(res.data);
  }

  let metadata: Record<string, unknown> | null = null;
  try {
    const raw = await fs.readFile(
      path.join(process.cwd(), "ml-service", "artifacts", "job_risk_metadata_v1.json"),
      "utf-8"
    );
    metadata = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    metadata = null;
  }

  return NextResponse.json({
    models: [
      {
        id: "job_posting_risk_classifier",
        engine: "builtin-ts",
        metadata,
      },
      {
        id: "tfidf_skill_matcher",
        version: "1.0.0",
        engine: "builtin-ts",
        type: "Unsupervised TF-IDF + Cosine Similarity",
      },
    ],
  });
}
