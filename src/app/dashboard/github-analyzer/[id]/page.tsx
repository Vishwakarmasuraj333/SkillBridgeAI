"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Info,
  Search,
  Printer,
  ExternalLink,
  Loader2,
} from "lucide-react";

interface Finding {
  id: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  filePath: string | null;
  lineNumber: number | null;
  remediation: string | null;
}

interface ScanDetail {
  id: string;
  owner: string;
  repo: string;
  repoUrl: string;
  defaultBranch: string;
  visibility: string;
  primaryLanguage: string | null;
  languages: Record<string, number> | null;
  stars: number;
  forks: number;
  openIssues: number;
  license: string | null;
  overallScore: number;
  categoryScores: Record<string, number> | null;
  summary: string | null;
  architectureNotes: string | null;
  skillEvidence: Array<{ skill: string; evidenceFiles: string[] }> | null;
  interviewQuestions: string[] | null;
  readmeReview: Record<string, unknown> | null;
  codebaseMetrics: Record<string, unknown> | null;
  aiModel: string | null;
  createdAt: string;
  findings: Finding[];
}

export default function GitHubScanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [scan, setScan] = useState<ScanDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [rescanning, setRescanning] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"findings" | "codebase" | "skills" | "interview">("findings");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const fetchScan = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/github/scans/${id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Scan not found.");
        setScan(data.scan);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load scan.");
      } finally {
        setLoading(false);
      }
    };
    fetchScan();
  }, [id]);

  const filteredFindings = useMemo(() => {
    if (!scan) return [];
    const q = searchQuery.trim().toLowerCase();
    return scan.findings.filter((f) => {
      const sevOk = severityFilter === "ALL" || f.severity === severityFilter;
      const textOk =
        !q ||
        f.title.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        (f.filePath || "").toLowerCase().includes(q);
      return sevOk && textOk;
    });
  }, [scan, severityFilter, searchQuery]);

  const handleRescan = async () => {
    if (!scan) return;
    setRescanning(true);
    setError("");
    try {
      const res = await fetch(`/api/github/scans/${scan.id}/rescan`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Re-scan failed.");
      setScan(data.scan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Re-scan failed.");
    } finally {
      setRescanning(false);
    }
  };

  const handleDownloadJson = () => {
    if (!scan) return;
    const blob = new Blob([JSON.stringify(scan, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${scan.owner}-${scan.repo}-scan-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="p-8 text-sm text-muted-foreground">Loading repository report...</div>;
  }

  if (error || !scan) {
    return (
      <div className="p-8 rounded-2xl bg-card border border-border space-y-4">
        <p className="text-sm text-destructive">{error || "Scan not found."}</p>
        <Link href="/dashboard/github-analyzer" className="text-sm font-semibold text-primary hover:underline">
          ← Back to GitHub Analyzer
        </Link>
      </div>
    );
  }

  const categories = scan.categoryScores || {};
  const metrics = (scan.codebaseMetrics || {}) as Record<string, unknown>;
  const readme = (scan.readmeReview || {}) as Record<string, unknown>;

  return (
    <div className="space-y-8 text-foreground">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/dashboard/github-analyzer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to GitHub Analyzer</span>
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {scan.owner}/{scan.repo}
            </h1>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
              Rubric Score: {scan.overallScore}/100
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Branch: {scan.defaultBranch} • Language: {scan.primaryLanguage || "Mixed"} • ★ {scan.stars} • Forks: {scan.forks} • License: {scan.license || "None detected"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRescan}
            disabled={rescanning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {rescanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            <span>Re-scan</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Report</span>
          </button>
          <a
            href={scan.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>GitHub</span>
          </a>
        </div>
      </div>

      {/* Category Scores */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Object.entries(categories).map(([key, val]) => (
          <div key={key} className="p-4 rounded-2xl bg-card border border-border space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold capitalize">
              <span>{key}</span>
              <span className="font-mono text-primary">{val}/100</span>
            </div>
            <div className="h-2 rounded-full bg-secondary overflow-hidden">
              <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, val)}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Summary & Methodology */}
      <div className="p-6 rounded-2xl bg-card border border-border space-y-3">
        <h2 className="text-base font-bold">Executive Summary &amp; Architecture Notes</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">{scan.summary}</p>
        {scan.architectureNotes && (
          <p className="text-xs text-muted-foreground bg-secondary/40 p-3 rounded-xl border border-border">
            <strong className="text-foreground">Architecture:</strong> {scan.architectureNotes}
          </p>
        )}
        <p className="text-[11px] text-muted-foreground font-mono">
          {String(metrics.scoreMethodology || "Deterministic heuristic rubric; not an official GitHub rating.")}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {[
          { id: "findings", label: `Findings (${scan.findings.length})` },
          { id: "codebase", label: "Codebase & README" },
          { id: "skills", label: `Skill Evidence (${scan.skillEvidence?.length || 0})` },
          { id: "interview", label: "Repo Interview Prep" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === t.id
                ? "bg-primary text-primary-foreground"
                : "bg-card border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "findings" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by file path or keyword..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-input bg-card text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {["ALL", "CRITICAL", "WARNING", "INFO", "POSITIVE"].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    severityFilter === sev
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card border-border text-muted-foreground"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredFindings.map((f) => (
              <div key={f.id} className="p-4 rounded-2xl bg-card border border-border space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-sm flex items-center gap-2">
                    {f.severity === "CRITICAL" ? (
                      <ShieldAlert className="h-4 w-4 text-red-500" />
                    ) : f.severity === "WARNING" ? (
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                    ) : f.severity === "POSITIVE" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Info className="h-4 w-4 text-blue-400" />
                    )}
                    <span>{f.title}</span>
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-secondary">
                    {f.category} • {f.severity}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{f.description}</p>
                {f.filePath && (
                  <p className="text-[11px] font-mono text-primary">
                    File: {f.filePath}
                    {f.lineNumber ? `:${f.lineNumber}` : ""}
                  </p>
                )}
                {f.remediation && (
                  <p className="text-xs text-foreground bg-secondary/40 p-2.5 rounded-lg mt-1">
                    <strong>Remediation:</strong> {f.remediation}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "codebase" && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-card border border-border space-y-3">
            <h3 className="font-bold text-base">Codebase Inventory</h3>
            <ul className="text-xs space-y-2 text-muted-foreground">
              <li>Total Files Indexed: <strong className="text-foreground">{String(metrics.totalFiles ?? 0)}</strong></li>
              <li>Directories: <strong className="text-foreground">{String(metrics.totalDirectories ?? 0)}</strong></li>
              <li>Test Files Discovered: <strong className="text-foreground">{String(metrics.testFileCount ?? 0)}</strong></li>
              <li>CI Workflows: <strong className="text-foreground">{String(metrics.ciWorkflowCount ?? 0)}</strong></li>
              <li>TODO/FIXME Markers (inspected sample): <strong className="text-foreground">{String(metrics.todoCount ?? 0)}</strong></li>
              <li>Docker Support: <strong className="text-foreground">{metrics.hasDocker ? "Detected" : "Not detected"}</strong></li>
              <li>Lint Configuration: <strong className="text-foreground">{metrics.hasLintConfig ? "Detected" : "Not detected"}</strong></li>
            </ul>
          </div>

          <div className="p-6 rounded-2xl bg-card border border-border space-y-3">
            <h3 className="font-bold text-base">README &amp; Documentation Checks</h3>
            <ul className="text-xs space-y-2 text-muted-foreground">
              <li>README Present: <strong className="text-foreground">{readme.present ? `Yes (${String(readme.wordCount ?? 0)} words)` : "No"}</strong></li>
              <li>Installation Steps: <strong className="text-foreground">{readme.hasInstallation ? "Yes" : "Missing"}</strong></li>
              <li>Environment Variable Docs: <strong className="text-foreground">{readme.hasEnvDocs ? "Yes" : "Missing"}</strong></li>
              <li>API Documentation: <strong className="text-foreground">{readme.hasApiDocs ? "Yes" : "Not detected"}</strong></li>
              <li>Contributing Guidelines: <strong className="text-foreground">{readme.hasContributing ? "Yes" : "No"}</strong></li>
              <li>Security Policy: <strong className="text-foreground">{readme.hasSecurityPolicy ? "Yes" : "No"}</strong></li>
            </ul>
          </div>
        </div>
      )}

      {activeTab === "skills" && (
        <div className="grid sm:grid-cols-2 gap-4">
          {(scan.skillEvidence || []).map((item) => (
            <div key={item.skill} className="p-4 rounded-2xl bg-card border border-border space-y-2">
              <p className="font-bold text-sm text-primary">{item.skill}</p>
              <ul className="text-xs font-mono text-muted-foreground space-y-1">
                {item.evidenceFiles.map((fp) => (
                  <li key={fp} className="truncate">• {fp}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {activeTab === "interview" && (
        <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
          <h3 className="font-bold text-base">Repository-Grounded Interview Questions</h3>
          <ol className="list-decimal pl-5 space-y-3 text-sm text-muted-foreground">
            {(scan.interviewQuestions || []).map((q, idx) => (
              <li key={idx} className="leading-relaxed text-foreground">{q}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
