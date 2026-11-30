"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plug, CheckCircle2, AlertCircle, RefreshCw, Loader2 } from "lucide-react";

export default function SettingsIntegrationsPage() {
  const [config, setConfig] = useState<Record<string, unknown> | null>(null);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [testing, setTesting] = useState(false);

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

      <Link href="/dashboard/settings" className="inline-block text-xs font-semibold text-primary hover:underline">
        ← Back to Settings Overview
      </Link>
    </div>
  );
}
