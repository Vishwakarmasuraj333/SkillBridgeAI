"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, AlertCircle, Loader2, ShieldAlert } from "lucide-react";
import { SkillBridgeLogo } from "@/components/brand/SkillBridgeLogo";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { AmbientHeroBackground } from "@/components/ui/AmbientHeroBackground";
import { ThemeToggleButton } from "@/components/theme/ThemeToggleButton";
import { resolveSafeRedirect } from "@/lib/safe-redirect";

const OAUTH_MESSAGES: Record<string, string> = {
  google_unconfigured:
    "Google OAuth is not configured on this server. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env (see docs/ENVIRONMENT_SETUP.md).",
  google_cancelled: "Google sign-in was cancelled before completion.",
  google_state_mismatch:
    "Security state validation failed during Google OAuth callback. Please retry.",
  google_unverified_email: "Your Google account email is not verified.",
  google_auth_failed:
    "Google sign-in could not be verified. Check server logs and callback URL configuration.",
  google_invalid_callback: "Invalid Google OAuth callback parameters.",
};

function LoginForm() {
  const searchParams = useSearchParams();
  const oauthError = searchParams.get("oauth_error");
  const redirectTarget = searchParams.get("redirect");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const target = resolveSafeRedirect(redirectTarget, "/dashboard");
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => {
        if (active && res.ok) {
          window.location.replace(target);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [redirectTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email || !password) {
      setError("Please fill out all fields.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Invalid credentials.");
      }
      window.location.assign(resolveSafeRedirect(redirectTarget, "/dashboard"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const safeRedirect = resolveSafeRedirect(redirectTarget, "/dashboard");
  const googleHref =
    safeRedirect !== "/dashboard"
      ? `/api/auth/google?redirect=${encodeURIComponent(safeRedirect)}`
      : "/api/auth/google";
  const registerHref =
    safeRedirect !== "/dashboard"
      ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
      : "/register";

  return (
    <div className="relative flex min-h-screen bg-background items-center justify-center px-4 py-12 sm:px-6 lg:px-8 overflow-hidden">
      <AmbientHeroBackground />
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggleButton showLabel />
      </div>
      <div className="relative z-10 w-full max-w-md space-y-8">
        <div className="flex flex-col items-center">
          <Link href="/" className="rounded-xl">
            <SkillBridgeLogo size="lg" />
          </Link>
          <h1 className="mt-6 text-center text-3xl font-extrabold text-foreground">
            Sign in to your account
          </h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Or{" "}
            <Link
              href={registerHref}
              className="font-semibold text-primary hover:underline"
            >
              create a new SkillBridge AI account
            </Link>
          </p>
        </div>

        <div className="bg-card border border-border p-8 rounded-2xl shadow-xl space-y-6">
          {(error || (oauthError && OAUTH_MESSAGES[oauthError])) && (
            <div
              role="alert"
              className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-sm text-destructive items-start"
            >
              {oauthError === "google_unconfigured" ? (
                <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              )}
              <span>
                {error || (oauthError ? OAUTH_MESSAGES[oauthError] : "")}
              </span>
            </div>
          )}

          <a
            href={googleHref}
            className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 rounded-xl border border-border bg-secondary/50 hover:bg-secondary text-sm font-semibold text-foreground transition-all"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </a>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border" />
            <span className="shrink mx-3 text-xs uppercase text-muted-foreground">
              or email
            </span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-muted-foreground mb-1.5"
              >
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:opacity-95 transition-all shadow-md disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginForm />
    </Suspense>
  );
}
