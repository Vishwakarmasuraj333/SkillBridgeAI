export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth";
import {
  buildGoogleAuthUrl,
  generatePkcePair,
  getGoogleCallbackUrl,
  isGoogleOAuthConfigured,
} from "@/lib/oauth/google";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const redirectParam = sanitizeRedirectPath(url.searchParams.get("redirect"), "/dashboard");

  const reqHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
  const reqProto = (req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "")).split(",")[0].trim();
  const requestOrigin = `${reqProto}://${reqHost}`;

  if (!isGoogleOAuthConfigured()) {
    const loginUrl = new URL("/login", requestOrigin);
    loginUrl.searchParams.set("oauth_error", "google_unconfigured");
    return NextResponse.redirect(loginUrl);
  }

  const callbackUrl = new URL(getGoogleCallbackUrl());
  if (requestOrigin !== callbackUrl.origin) {
    const canonicalStart = new URL("/api/auth/google", callbackUrl.origin);
    if (redirectParam !== "/dashboard") {
      canonicalStart.searchParams.set("redirect", redirectParam);
    }
    return NextResponse.redirect(canonicalStart);
  }

  const { state, codeVerifier, codeChallenge } = generatePkcePair();
  const isHttps = reqProto === "https";

  const authUrl = buildGoogleAuthUrl({ state, codeChallenge });
  const response = NextResponse.redirect(authUrl);
  response.headers.set("Cache-Control", "no-store");

  response.cookies.set("oauth_google_state", state, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  response.cookies.set("oauth_google_verifier", codeVerifier, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  response.cookies.set("oauth_google_redirect", redirectParam, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return response;
}
