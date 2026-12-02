"use client";

import { useEffect, useState } from "react";
import { Activity, CheckCircle2, AlertCircle, RefreshCw, Loader2 } from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";

interface HealthPayload {
  ok: boolean;
  timestamp: string;
  services: {
    webApp: { status: string };
    database: { status: string; latencyMs: number | null };
    aiGemini: { configured: boolean };
    aiOpenAI: { configured: boolean };
    googleOAuth: { configured: boolean };
    githubApi: { configured: boolean; tokenConfigured: boolean };
    mlService: { status: string; latencyMs: number | null; urlConfigured: boolean };
  };
}

export default function StatusPage() {
  const [data, setData] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHealth = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const json = await res.json();
      setData(json);
    } catch {
      setError("Failed to query /api/health endpoint.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        const json = (await res.json()) as HealthPayload;
        if (active) setData(json);
      } catch {
        if (active) setError("Failed to query /api/health endpoint.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-4xl px-4 sm:px-6 py-16 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
              <Activity className="h-7 w-7 text-primary" />
              <span>Live System Status</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Reports real server-side probes from <code className="font-mono text-xs">/api/health</code>. Unconfigured services are shown honestly.
            </p>
          </div>
          <button
            type="button"
            onClick={loadHealth}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            <span>Refresh Checks</span>
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-sm text-destructive">
            {error}
          </div>
        )}

        {data && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                {
                  name: "Next.js Web Application",
                  ok: data.services.webApp.status === "online",
                  detail: "Online",
                },
                {
                  name: "MySQL / TiDB Database",
                  ok: data.services.database.status === "connected",
                  detail:
                    data.services.database.status === "connected"
                      ? `Connected (${data.services.database.latencyMs}ms)`
                      : data.services.database.status === "unconfigured"
                      ? "DATABASE_URL not configured"
                      : "Connection failed",
                },
                {
                  name: "Python ML Service (FastAPI)",
                  ok: data.services.mlService.status === "online",
                  detail:
                    data.services.mlService.status === "online"
                      ? `Online (${data.services.mlService.latencyMs}ms)`
                      : "Offline / not started",
                },
                {
                  name: "SkillBridge AI Engine",
                  ok: data.services.aiGemini.configured,
                  detail: data.services.aiGemini.configured ? "AI engine configured" : "Server AI engine not configured",
                },
                {
                  name: "Google OAuth 2.0",
                  ok: data.services.googleOAuth.configured,
                  detail: data.services.googleOAuth.configured ? "OAuth client configured" : "GOOGLE_CLIENT_ID/SECRET not configured",
                },
                {
                  name: "GitHub REST API Client",
                  ok: data.services.githubApi.configured,
                  detail: data.services.githubApi.tokenConfigured
                    ? "Public + authenticated token configured"
                    : "Public unauthenticated rate limit (add GITHUB_TOKEN to raise limit)",
                },
              ].map((svc) => (
                <div key={svc.name} className="p-5 rounded-2xl bg-card border border-border flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-sm">{svc.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">{svc.detail}</p>
                  </div>
                  {svc.ok ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs font-mono text-muted-foreground">
              Last checked: {new Date(data.timestamp).toLocaleString()}
            </p>
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
