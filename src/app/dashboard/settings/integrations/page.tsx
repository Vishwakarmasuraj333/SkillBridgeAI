"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plug, CheckCircle2, AlertCircle, RefreshCw, Loader2, Copy, Check } from "lucide-react";

const ENV_TEMPLATE = `# Database (MySQL / MariaDB / TiDB Cloud)
DATABASE_URL="mysql://username:password@localhost:3306/skillbridge_db"

# Session / JWT Secret (strong 32+ byte hex secret)
JWT_SECRET="replace-with-a-strong-random-secret"
APP_URL="http://localhost:3000"

# Google Gemini AI (Primary) & Optional OpenAI Fallback
GEMINI_API_KEY=""
GEMINI_MODEL="gemini-2.5-flash"
GEMINI_FALLBACK_MODEL="gemini-2.5-flash-lite"
OPENAI_API_KEY=""
OPENAI_MODEL="gpt-4o-mini"
AI_DEMO_MODE="false"

# Google OAuth 2.0
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_CALLBACK_URL="http://localhost:3000/api/auth/google/callback"

# Python ML Microservice & Optional Integrations
ML_SERVICE_URL="http://127.0.0.1:8001"
GITHUB_TOKEN=""
RAZORPAY_KEY_ID=""
RAZORPAY_KEY_SECRET=""
NEXT_PUBLIC_RAZORPAY_KEY_ID=""
RAZORPAY_WEBHOOK_SECRET=""
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM="SkillBridge AI <noreply@example.com>"`;

export default function SettingsIntegrationsPage() {
  const [config, setConfig] = useState<Record<string, unknown> | null>(null);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [testing, setTesting] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setConfig(d.configStatus || null))
      .catch(() => null);
  }, []);

  const runTest = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      setHealth(await res.json());
    } finally {
      setTesting(false);
    }
  };

  const copyEnvTemplate = async () => {
    try {
      await navigator.clipboard.writeText(ENV_TEMPLATE);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const rows = [
    { key: "hasDatabase", label: "MySQL / TiDB Database", env: "DATABASE_URL" },
    { key: "hasGemini", label: "Google Gemini AI", env: "GEMINI_API_KEY" },
    { key: "hasOpenAI", label: "OpenAI Optional Fallback", env: "OPENAI_API_KEY" },
    { key: "hasGoogleOAuth", label: "Google OAuth 2.0", env: "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET" },
    { key: "hasGithub", label: "GitHub Token (Higher Rate Limit)", env: "GITHUB_TOKEN" },
    { key: "hasSmtp", label: "SMTP Password Reset Email", env: "SMTP_HOST / SMTP_USER / SMTP_PASS" },
    { key: "hasRazorpayKeyId", label: "Razorpay Checkout", env: "RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET" },
  ];

  return (
    <div className="space-y-6 text-foreground max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <Plug className="h-6 w-6 text-primary" />
            <span>Integrations &amp; Health</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Displays real server environment status without exposing secrets.
          </p>
        </div>
        <button
          type="button"
          onClick={runTest}
          disabled={testing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
        >
          {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          <span>Probe Live Connectivity</span>
        </button>
      </div>

      <div className="space-y-3">
        {rows.map((r) => {
          const configured = Boolean(config?.[r.key]);
          return (
            <div key={r.key} className="p-4 rounded-2xl bg-card border border-border flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{r.label}</p>
                <p className="text-[11px] font-mono text-muted-foreground">{r.env}</p>
              </div>
              {configured ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
                  <CheckCircle2 className="h-4 w-4" />
                  CONFIGURED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-500">
                  <AlertCircle className="h-4 w-4" />
                  NOT CONFIGURED
                </span>
              )}
            </div>
          );
        })}
      </div>

      {health && (
        <pre className="p-4 rounded-2xl bg-card border border-border text-xs font-mono overflow-x-auto">
          {JSON.stringify(health, null, 2)}
        </pre>
      )}

      <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">Safe Environment Template (`.env.example`)</h2>
            <p className="text-[11px] text-muted-foreground">
              Copy clean variable names for local or deployment setup without exposing secrets.
            </p>
          </div>
          <button
            type="button"
            onClick={copyEnvTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 text-xs font-semibold cursor-pointer"
          >
            {copiedEnv ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedEnv ? "Copied" : "Copy .env Template"}</span>
          </button>
        </div>
        <pre className="p-3.5 rounded-xl bg-background border border-border text-[11px] font-mono overflow-x-auto text-muted-foreground">
          {ENV_TEMPLATE}
        </pre>
      </div>

      <Link href="/dashboard/settings" className="inline-block text-xs font-semibold text-primary hover:underline">
        ← Back to Settings Overview
      </Link>
    </div>
  );
}
