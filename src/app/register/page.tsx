"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, AlertCircle, Loader2 } from "lucide-react";
import { SkillBridgeLogo } from "@/components/brand/SkillBridgeLogo";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { AmbientHeroBackground } from "@/components/ui/AmbientHeroBackground";
import { ThemeToggleButton } from "@/components/theme/ThemeToggleButton";
import { resolveSafeRedirect } from "@/lib/safe-redirect";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeRedirect = resolveSafeRedirect(searchParams.get("redirect"), "/dashboard");
  const googleHref =
    safeRedirect !== "/dashboard"
      ? `/api/auth/google?redirect=${encodeURIComponent(safeRedirect)}`
      : "/api/auth/google";
  const loginHref =
    safeRedirect !== "/dashboard"
      ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
      : "/login";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name || !email || !password || !confirmPassword) {
      setError("Please fill out all fields.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Registration failed.");
      }
      router.refresh();
      router.push(safeRedirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen bg-background items-center justify-center px-4 py-12 sm:px-6 lg:px-8 overflow-hidden">
      <AmbientHeroBackground />
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggleButton showLabel />
      </div>
      <div className="relative z-10 w-full max-w-md space-y-8">
        <div className="flex flex-col items-center">
          <Link href="/" className="hover:opacity-90">
            <SkillBridgeLogo size="lg" />
          </Link>
          <h1 className="mt-6 text-center text-3xl font-extrabold text-foreground">
            Create your account
          </h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Or{" "}
            <Link
              href={loginHref}
              className="font-semibold text-primary hover:underline"
            >
              sign in to your existing account
            </Link>
          </p>
        </div>

        <div className="bg-card border border-border p-8 rounded-2xl shadow-xl space-y-6">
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
            <span>Sign up with Google</span>
          </a>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border" />
            <span className="shrink mx-3 text-xs uppercase text-muted-foreground">
              or email
            </span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-sm text-destructive items-start"
              >
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="name"
                className="block text-xs font-semibold text-muted-foreground mb-1.5"
              >
                Full Name
              </label>
              <input
                id="name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="block w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground"
                placeholder="Alex Rivera"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-muted-foreground mb-1.5"
              >
                Email Address
              </label>
              <input
                id="email"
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
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-muted-foreground mb-1.5"
              >
                Password (min 8 characters)
              </label>
              <PasswordInput
                id="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground"
                placeholder="••••••••"
              />
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-xs font-semibold text-muted-foreground mb-1.5"
              >
                Confirm Password
              </label>
              <PasswordInput
                id="confirmPassword"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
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
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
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

export default function Register() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RegisterForm />
    </Suspense>
  );
}
