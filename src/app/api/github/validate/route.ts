export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { validateGitHubRepository } from "@/lib/github/analyzer";

const validateSchema = z.object({
  repoUrl: z.string().trim().min(3, "GitHub repository URL is required."),
});

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid repository URL." },
        { status: 400 }
      );
    }

    const repository = await validateGitHubRepository(parsed.data.repoUrl);
    return NextResponse.json({ valid: true, repository });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to validate repository URL.";
    return NextResponse.json({ valid: false, error: message }, { status: 400 });
  }
}
