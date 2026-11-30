export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sanitizeRedirectPath } from "@/lib/auth";
import {
  buildGoogleAuthUrl,
  generatePkcePair,
  isGoogleOAuthConfigured,
} from "@/lib/oauth/google";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const redirectParam = sanitizeRedirectPath(url.searchParams.get("redirect"), "/dashboard");

  if (!isGoogleOAuthConfigured()) {
    const loginUrl = new URL("/login", url.origin);
    loginUrl.searchParams.set("oauth_error", "google_unconfigured");
    return NextResponse.redirect(loginUrl);
  }

  const { state, codeVerifier, codeChallenge } = generatePkcePair();
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  cookieStore.set("oauth_google_state", state, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  cookieStore.set("oauth_google_verifier", codeVerifier, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  cookieStore.set("oauth_google_redirect", redirectParam, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  const authUrl = buildGoogleAuthUrl({ state, codeChallenge });
  return NextResponse.redirect(authUrl);
}
