"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  GitBranch,
  Search,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Trash2,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";

interface ScanItem {
  id: string;
  owner: string;
  repo: string;
  repoUrl: string;
  primaryLanguage: string | null;
  overallScore: number;
  stars: number;
  forks: number;
  createdAt: string;
  _count?: { findings: number };
}

export default function GitHubAnalyzerPage() {
  const router = useRouter();
  const [repoUrl, setRepoUrl] = useState("");
  const [validating, setValidating] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [validatedRepo, setValidatedRepo] = useState<{
    owner: string;
    repo: string;
    description: string | null;
    primaryLanguage: string | null;
    stars: number;
    visibility: string;
  } | null>(null);
  const [scans, setScans] = useState<ScanItem[]>([]);
  const [loadingScans, setLoadingScans] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/github/scans");
        const data = (await res.json()) as { scans?: ScanItem[] };
        if (active && res.ok) {
          setScans(data.scans || []);
        }
      } catch {
        if (active) setError("Failed to load scan history.");
      } finally {
        if (active) setLoadingScans(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleValidate = async () => {
    setError("");
    setValidatedRepo(null);
    if (!repoUrl.trim()) {
      setError("Enter a public GitHub repository URL.");
      return;
    }
    setValidating(true);
    try {
      const res = await fetch("/api/github/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid repository URL.");
      setValidatedRepo(data.repository);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Validation failed.");
    } finally {
      setValidating(false);
    }
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!repoUrl.trim()) {
      setError("Enter a public GitHub repository URL.");
      return;
    }
    setScanning(true);
    try {
      const res = await fetch("/api/github/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Repository scan failed.");
      router.push(`/dashboard/github-analyzer/${data.scan.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setScanning(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/github/scans/${id}`, { method: "DELETE" });
      if (res.ok) {
        setScans((prev) => prev.filter((s) => s.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8 text-foreground">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <GitBranch className="h-7 w-7 text-primary" />
          <span>GitHub Repository Analyzer</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Inspect public GitHub repositories via official REST APIs for architecture, documentation, tests, CI workflows, skill evidence, and redacted secret exposure.
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-card border border-border space-y-5 shadow-sm">
        <form onSubmit={handleScan} className="space-y-4">
          <label htmlFor="github-url" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Public GitHub Repository URL
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="github-url"
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repository"
              className="flex-1 h-11 px-4 rounded-xl border border-input bg-background text-sm"
            />
            <button
              type="button"
              onClick={handleValidate}
              disabled={validating || scanning}
              className="px-4 h-11 rounded-xl border border-border bg-secondary hover:bg-muted text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {validating ? "Checking..." : "Validate URL"}
            </button>
            <button
              type="submit"
              disabled={scanning}
              className="inline-flex items-center justify-center gap-2 px-6 h-11 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-95 cursor-pointer disabled:opacity-50"
            >
              {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>{scanning ? "Scanning Repository..." : "Run Analysis"}</span>
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {validatedRepo && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {validatedRepo.owner}/{validatedRepo.repo} ({validatedRepo.visibility})
                </p>
                <p className="text-xs text-muted-foreground">
                  {validatedRepo.description || "No description"} • {validatedRepo.primaryLanguage || "Mixed"} • ★ {validatedRepo.stars}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
          <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
          <span>
            Safe static inspection: repositories are never cloned or executed on the server. Private repositories require official GitHub App/OAuth authorization (never paste PATs into forms).
          </span>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold">Saved Repository Scans</h2>
        {loadingScans ? (
          <div className="p-8 rounded-2xl bg-card border border-border text-sm text-muted-foreground">
            Loading scan history...
          </div>
        ) : scans.length === 0 ? (
          <div className="p-10 rounded-2xl bg-card border border-dashed border-border text-center text-sm text-muted-foreground">
            No GitHub repositories scanned yet. Paste a public GitHub URL above to begin.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {scans.map((scan) => (
              <div key={scan.id} className="p-5 rounded-2xl bg-card border border-border flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/dashboard/github-analyzer/${scan.id}`}
                      className="font-bold text-base hover:text-primary transition-colors truncate"
                    >
                      {scan.owner}/{scan.repo}
                    </Link>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary shrink-0">
                      {scan.overallScore}/100
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {scan.primaryLanguage || "Mixed"} • ★ {scan.stars} • {scan._count?.findings ?? 0} findings
                  </p>
                  <p className="text-[11px] font-mono text-muted-foreground">
                    {new Date(scan.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <Link
                    href={`/dashboard/github-analyzer/${scan.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>Open Report</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <div className="flex items-center gap-2">
                    <a
                      href={scan.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${scan.repo} on GitHub`}
                      className="p-1.5 rounded-lg border border-border hover:bg-secondary text-muted-foreground"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(scan.id)}
                      disabled={deletingId === scan.id}
                      aria-label={`Delete scan ${scan.repo}`}
                      className="p-1.5 rounded-lg border border-border hover:bg-destructive/10 text-destructive cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
