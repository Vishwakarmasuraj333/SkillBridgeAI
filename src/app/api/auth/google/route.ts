export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth";
import {
  getPublicRequestOrigin,
  isSecureCookieRequest,
} from "@/lib/security/http-utils";
import {
  buildGoogleAuthUrl,
  generatePkcePair,
  getGoogleCallbackUrl,
  isGoogleOAuthConfigured,
} from "@/lib/oauth/google";

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const requestOrigin = getPublicRequestOrigin(req);
  const redirectParam = sanitizeRedirectPath(url.searchParams.get("redirect"), "/dashboard");

  if (!isGoogleOAuthConfigured()) {
    const loginUrl = new URL("/login", requestOrigin);
    loginUrl.searchParams.set("oauth_error", "google_unconfigured");
    return NextResponse.redirect(loginUrl);
  }

  // Ensure the state/verifier cookies are written on the exact same origin
  // that Google will redirect back to (handles 127.0.0.1 vs localhost or preview domains).
  const callbackOrigin = new URL(getGoogleCallbackUrl()).origin;
  const reqHost = new URL(requestOrigin).hostname;
  const cbHost = new URL(callbackOrigin).hostname;
  const canCanonicalizeOrigin =
    requestOrigin !== callbackOrigin &&
    ((isLoopbackHost(reqHost) && isLoopbackHost(cbHost)) ||
      (!isLoopbackHost(reqHost) && callbackOrigin.startsWith("https://")));

  if (canCanonicalizeOrigin) {
    const canonicalStart = new URL(`/api/auth/google${url.search}`, callbackOrigin);
    return NextResponse.redirect(canonicalStart);
  }

  const { state, codeVerifier, codeChallenge } = generatePkcePair();
  const isSecure = isSecureCookieRequest(req);
  const authUrl = buildGoogleAuthUrl({ state, codeChallenge });
  const response = NextResponse.redirect(authUrl);
  response.headers.set("Cache-Control", "no-store");

  const cookieOptions = {
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
  };

  response.cookies.set("oauth_google_state", state, cookieOptions);
  response.cookies.set("oauth_google_verifier", codeVerifier, cookieOptions);
  response.cookies.set("oauth_google_redirect", redirectParam, cookieOptions);

  return response;
}
