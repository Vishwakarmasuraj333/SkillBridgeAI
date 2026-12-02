import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function hasPlausibleJwtCookie(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts.every((part) => part.length > 0)) {
    return false;
  }
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "="));
    const payload = JSON.parse(json) as { exp?: unknown; userId?: unknown };
    if (typeof payload.userId !== "string" || !payload.userId) return false;
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Next.js 16 request proxy enforcing session cookie presence before rendering /dashboard routes.
 * Full cryptographic JWT + database user verification runs inside DashboardLayout and API handlers.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!hasPlausibleJwtCookie(token)) {
    const loginUrl = new URL("/login", request.url);
    const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (requestedPath && requestedPath !== "/dashboard") {
      loginUrl.searchParams.set("redirect", requestedPath);
    }
    const response = NextResponse.redirect(loginUrl);
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    if (token) {
      response.cookies.delete("token");
    }
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  return response;
}

export const config = {
  matcher: ["/dashboard", "/dashboard/:path*"],
};
