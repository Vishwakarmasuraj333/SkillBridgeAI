"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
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
  FileCode2,
  FlaskConical,
  Layers,
  Award,
  FileText,
} from "lucide-react";
import { ANALYTICS_TOOLTIP_STYLE } from "@/components/dashboard/analytics-types";
import { normalizeFindingSeverity } from "@/lib/github/rubric";
import type { RepoDetailFinding, RepoDetailScan } from "./types";

interface RepoMetadata {
  owner: string;
  repo: string;
  fullName: string;
  repoUrl: string;
  description: string | null;
  defaultBranch: string;
  visibility: string;
  isPrivate?: boolean;
  isFork?: boolean;
  isArchived?: boolean;
  primaryLanguage: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  sizeKb?: number | null;
  license: string | null;
  topics?: unknown[];
}

interface Props {
  repository: RepoMetadata;
  initialScan: RepoDetailScan | null;
  scanHistory?: Array<{
    id: string;
    status: string;
    overallScore: number;
    rubricVersion: string;
    createdAt: string;
    errorMessage: string | null;
  }>;
  links: {
    repository: string;
    defaultBranch: string;
    readme: string;
    issues: string;
    pullRequests: string;
    actions: string;
  };
}

export function RepositoryDetailView({
  repository,
  initialScan,
  scanHistory = [],
  links,
}: Props) {
  const router = useRouter();
  const [scan, setScan] = useState<RepoDetailScan | null>(initialScan);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<
    "overview" | "codebase" | "quality" | "security" | "testing" | "architecture"
  >("overview");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const branch = scan?.defaultBranch || repository.defaultBranch || "main";
  const baseRepoUrl = (scan?.repoUrl || repository.repoUrl).replace(/\/+$/, "");

  const buildBlobUrl = (filePath: string, lineNumber?: number | null) => {
    const cleanPath = filePath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const lineAnchor = lineNumber ? `#L${lineNumber}` : "";
    return `${baseRepoUrl}/blob/${encodeURIComponent(branch)}/${cleanPath}${lineAnchor}`;
  };

  const handleRunOrRescan = async () => {
    setScanning(true);
    setError("");
    try {
      const endpoint = scan ? `/api/github/scans/${scan.id}/rescan` : "/api/github/scans";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: scan ? undefined : JSON.stringify({ repoUrl: baseRepoUrl, forceRescan: true }),
      });
      const data = (await res.json()) as { scan?: RepoDetailScan; error?: string };
      if (!res.ok) throw new Error(data.error || "Repository scan failed.");
      if (data.scan) {
        setScan(data.scan);
        router.replace(`/dashboard/github-analyzer/${data.scan.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setScanning(false);
    }
  };

  const handleReviewFinding = async (
    finding: RepoDetailFinding,
    reviewStatus: "OPEN" | "CONFIRMED" | "FALSE_POSITIVE" | "RESOLVED"
  ) => {
    setReviewingId(finding.id);
    try {
      const res = await fetch(`/api/github/findings/${finding.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewStatus }),
      });
      const data = (await res.json()) as { finding?: RepoDetailFinding; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to update finding.");
      // Refresh scan from server so recalculated security score is reflected
      if (scan) {
        const refreshed = await fetch(`/api/github/scans/${scan.id}`, { cache: "no-store" });
        const refreshedData = (await refreshed.json()) as { scan?: RepoDetailScan };
        if (refreshed.ok && refreshedData.scan) {
          setScan(refreshedData.scan);
        } else if (data.finding) {
          setScan({
            ...scan,
            findings: scan.findings.map((f) => (f.id === finding.id ? data.finding! : f)),
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update finding.");
    } finally {
      setReviewingId(null);
    }
  };

  const normalizedFindings = useMemo(() => {
    if (!scan) return [];
    const q = searchQuery.trim().toLowerCase();
    return scan.findings
      .map((f) => ({
        ...f,
        canonicalSeverity: normalizeFindingSeverity(f.severity),
      }))
      .filter((f) => {
        const sevOk = severityFilter === "ALL" || f.canonicalSeverity === severityFilter;
        const textOk =
          !q ||
          f.title.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          (f.filePath || "").toLowerCase().includes(q);
        return sevOk && textOk;
      });
  }, [scan, severityFilter, searchQuery]);

  const metrics = (scan?.codebaseMetrics || {}) as Record<string, unknown>;
  const readme = (scan?.readmeReview || {}) as Record<string, unknown>;
  const categories = useMemo(
    () => (scan?.categoryScores || {}) as Record<string, number>,
    [scan?.categoryScores]
  );
  const isCompleted = scan?.status === "COMPLETED";

  const radarData = useMemo(() => {
    if (!isCompleted || !scan?.categoryScores) return [];
    return [
      { axis: "Documentation", score: categories.documentation ?? 0 },
      { axis: "Engineering", score: categories.engineering ?? 0 },
      { axis: "Testing", score: categories.testing ?? 0 },
      { axis: "Security", score: categories.security ?? 0 },
      { axis: "Structure", score: categories.structure ?? 0 },
    ];
  }, [isCompleted, scan?.categoryScores, categories]);

  const extEntries = Object.entries(
    (metrics.fileExtensions as Record<string, number>) || {}
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15);

  const langFileEntries = Object.entries(
    (metrics.languageFileCounts as Record<string, number>) || {}
  ).sort((a, b) => b[1] - a[1]);

  const dirDist = Array.isArray(metrics.directoryDistribution)
    ? (metrics.directoryDistribution as Array<{ directory: string; count: number }>)
    : [];

  const testFilesList = Array.isArray(metrics.testFiles)
    ? (metrics.testFiles as string[])
    : [];
  const docFilesList = Array.isArray(metrics.docFiles)
    ? (metrics.docFiles as string[])
    : [];
  const ciWorkflowsList = Array.isArray(metrics.ciWorkflows)
    ? (metrics.ciWorkflows as string[])
    : [];
  const manifestsDetected = Array.isArray(metrics.manifestsDetected)
    ? (metrics.manifestsDetected as string[])
    : [];
  const frameworksDetected = Array.isArray(metrics.frameworksDetected)
    ? (metrics.frameworksDetected as string[])
    : [];
  const databasesDetected = Array.isArray(metrics.databasesDetected)
    ? (metrics.databasesDetected as string[])
    : [];
  const apiBoundaries = Array.isArray(metrics.apiBoundariesDetected)
    ? (metrics.apiBoundariesDetected as string[])
    : [];
  const frontendBoundaries = Array.isArray(metrics.frontendBoundariesDetected)
    ? (metrics.frontendBoundariesDetected as string[])
    : [];
  const mermaidDiagram =
    typeof metrics.architectureDiagramMermaid === "string"
      ? metrics.architectureDiagramMermaid
      : null;

  return (
    <div className="space-y-7 text-foreground print:space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/dashboard/github-analyzer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline print:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to GitHub Portfolio</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {repository.owner}/{repository.repo}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-secondary border border-border">
              {repository.visibility}
            </span>
            {isCompleted && scan ? (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                Rubric Score: {scan.overallScore}/100 (v{scan.rubricVersion || "2.0.0"})
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                Status: {scan?.status || "UNSCANNED"}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Branch: <strong className="text-foreground">{branch}</strong> &bull; Primary Language:{" "}
            <strong className="text-foreground">{repository.primaryLanguage || "Unclassified"}</strong>{" "}
            &bull; ★ {repository.stars} &bull; Forks: {repository.forks} &bull; Open Issues:{" "}
            {repository.openIssues} &bull; License: {repository.license || "None detected"}
          </p>
        </div>

        {/* Actions & Exports */}
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={handleRunOrRescan}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {scanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            <span>{scanning ? "Scanning..." : scan ? "Re-scan" : "Analyze Now"}</span>
          </button>

          {scan && (
            <>
              <a
                href={`/api/github/export?format=json&scanId=${encodeURIComponent(scan.id)}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5 text-cyan-500" />
                <span>JSON</span>
              </a>
              <a
                href={`/api/github/export?format=csv&scanId=${encodeURIComponent(scan.id)}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5 text-emerald-500" />
                <span>CSV</span>
              </a>
              <a
                href={`/api/github/export?format=pdf&scanId=${encodeURIComponent(scan.id)}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold"
              >
                <FileText className="h-3.5 w-3.5 text-orange-500" />
                <span>PDF</span>
              </a>
            </>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Real GitHub Repository Links */}
      <div className="flex flex-wrap gap-2">
        {[
          { label: "GitHub Repository", href: links.repository },
          { label: `Branch (${branch})`, href: links.defaultBranch },
          { label: "README", href: links.readme },
          { label: "Issues", href: links.issues },
          { label: "Pull Requests", href: links.pullRequests },
          { label: "Actions / Workflows", href: links.actions },
        ].map((lnk) => (
          <a
            key={lnk.label}
            href={lnk.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-secondary text-[11px] font-semibold text-foreground"
          >
            <ExternalLink className="h-3 w-3 text-primary" />
            <span>{lnk.label}</span>
          </a>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Repository detail sections"
        className="flex flex-wrap gap-2 border-b border-border pb-3 print:hidden"
      >
        {[
          { id: "overview", label: "Overview", icon: Info },
          { id: "codebase", label: "Codebase", icon: FileCode2 },
          { id: "quality", label: "Quality", icon: Award },
          { id: "security", label: `Security (${scan?.findings.length ?? 0})`, icon: ShieldAlert },
          { id: "testing", label: "Testing & CI", icon: FlaskConical },
          { id: "architecture", label: "Architecture", icon: Layers },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                activeTab === t.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {!scan ? (
            <div className="p-8 rounded-2xl bg-card border border-dashed border-border text-center space-y-3">
              <p className="text-sm font-bold">No Completed Scan Saved Yet</p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Click &ldquo;Analyze Now&rdquo; above to inspect {repository.fullName} safely via the official GitHub REST API and evaluate the weighted rubric.
              </p>
            </div>
          ) : (
            <>
              <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold">Executive Summary</h2>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    Scanned: {new Date(scan.scannedAt || scan.createdAt).toLocaleString()} &bull; AI Enrichment:{" "}
                    {scan.aiStatus === "COMPLETED" && scan.aiModel ? scan.aiModel : "Unavailable (Deterministic only)"}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {scan.summary || scan.errorMessage || "No summary recorded."}
                </p>
                {scan.architectureNotes && (
                  <p className="text-xs text-muted-foreground bg-secondary/40 p-3 rounded-xl border border-border">
                    <strong className="text-foreground">Architecture:</strong> {scan.architectureNotes}
                  </p>
                )}
              </div>

              {scan.skillEvidence && scan.skillEvidence.length > 0 && (
                <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
                  <h2 className="text-sm font-bold">Detected Technologies &amp; Skill Evidence</h2>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {scan.skillEvidence.map((item) => (
                      <div key={item.skill} className="p-3 rounded-xl bg-secondary/35 border border-border space-y-1">
                        <p className="font-bold text-xs text-primary">{item.skill}</p>
                        <ul className="text-[11px] font-mono text-muted-foreground space-y-0.5">
                          {item.evidenceFiles.map((fp) => (
                            <li key={fp} className="truncate">
                              &bull; {fp}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {scanHistory.length > 1 && (
                <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
                  <h2 className="text-sm font-bold">Scan History</h2>
                  <div className="space-y-1.5 text-xs">
                    {scanHistory.map((h) => (
                      <Link
                        key={h.id}
                        href={`/dashboard/github-analyzer/${h.id}`}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-secondary/30 hover:bg-secondary border border-border"
                      >
                        <span className="font-mono">
                          {new Date(h.createdAt).toLocaleString()} &bull; {h.status}
                        </span>
                        <span className="font-mono font-bold text-primary">
                          {h.status === "COMPLETED" ? `${h.overallScore}/100` : "—"}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* CODEBASE TAB */}
      {activeTab === "codebase" && (
        <div className="space-y-6">
          {!isCompleted ? (
            <div className="p-6 rounded-2xl bg-card border border-border text-xs text-muted-foreground">
              Codebase file inventory requires a completed repository scan.
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-xl bg-card border border-border">
                  <p className="text-[11px] text-muted-foreground">Total Discovered Paths</p>
                  <p className="text-xl font-bold mt-1">{String(metrics.totalFiles ?? 0)}</p>
                </div>
                <div className="p-4 rounded-xl bg-card border border-border">
                  <p className="text-[11px] text-muted-foreground">Applicable Source/Config</p>
                  <p className="text-xl font-bold mt-1 text-emerald-500">
                    {String(metrics.applicableFilesCount ?? metrics.totalFiles ?? 0)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-card border border-border">
                  <p className="text-[11px] text-muted-foreground">Excluded Generated/Ignored</p>
                  <p className="text-xl font-bold mt-1 text-muted-foreground">
                    {String(metrics.excludedFilesCount ?? 0)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-card border border-border">
                  <p className="text-[11px] text-muted-foreground">Directories Indexed</p>
                  <p className="text-xl font-bold mt-1">{String(metrics.totalDirectories ?? 0)}</p>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
                  <h3 className="text-sm font-bold">Directory Distribution</h3>
                  {dirDist.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No directory breakdown available.</p>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dirDist.slice(0, 10)} layout="vertical" margin={{ left: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="directory" width={95} tick={{ fontSize: 10 }} />
                          <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                          <Bar dataKey="count" name="Files" fill="#06b6d4" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
                  <div>
                    <h3 className="text-sm font-bold">File Counts by Language &amp; Extension</h3>
                    <p className="text-[11px] text-muted-foreground">
                      Computed from applicable repository paths (excluding node_modules, dist, .next, .venv).
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="font-semibold mb-1.5">By Language</p>
                      <ul className="space-y-1 text-muted-foreground">
                        {langFileEntries.map(([lang, count]) => (
                          <li key={lang} className="flex justify-between">
                            <span>{lang}</span>
                            <span className="font-mono text-foreground">{count}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold mb-1.5">Top Extensions</p>
                      <ul className="space-y-1 text-muted-foreground">
                        {extEntries.map(([ext, count]) => (
                          <li key={ext} className="flex justify-between">
                            <span className="font-mono">{ext}</span>
                            <span className="font-mono text-foreground">{count}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl bg-card border border-border space-y-2.5">
                  <h3 className="text-sm font-bold">Documentation Files ({docFilesList.length})</h3>
                  <p className="text-xs text-muted-foreground">
                    README words: {String(readme.wordCount ?? 0)} &bull; Install docs:{" "}
                    {readme.hasInstallation ? "Yes" : "No"} &bull; Env docs:{" "}
                    {readme.hasEnvDocs ? "Yes" : "No"}
                  </p>
                  <ul className="text-xs font-mono space-y-1 max-h-44 overflow-y-auto">
                    {docFilesList.map((fp) => (
                      <li key={fp}>
                        <a
                          href={buildBlobUrl(fp)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          {fp}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-5 rounded-2xl bg-card border border-border space-y-2.5">
                  <h3 className="text-sm font-bold">Detected Test Files ({testFilesList.length})</h3>
                  <ul className="text-xs font-mono space-y-1 max-h-44 overflow-y-auto">
                    {testFilesList.length === 0 ? (
                      <li className="text-muted-foreground font-sans">No test files matched conventions.</li>
                    ) : (
                      testFilesList.map((fp) => (
                        <li key={fp}>
                          <a
                            href={buildBlobUrl(fp)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                          >
                            {fp}
                          </a>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* QUALITY TAB */}
      {activeTab === "quality" && (
        <div className="space-y-6">
          {!isCompleted || !scan?.categoryScores ? (
            <div className="p-6 rounded-2xl bg-card border border-border text-xs text-muted-foreground">
              Quality metrics are unavailable until a scan completes.
            </div>
          ) : (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
                <h3 className="text-sm font-bold">Engineering Profile Radar (v{scan.rubricVersion || "2.0.0"})</h3>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="74%" data={radarData}>
                      <PolarGrid stroke="rgba(148,163,184,0.28)" />
                      <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11 }} />
                      <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 9 }} />
                      <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                      <Radar
                        name={scan.repo}
                        dataKey="score"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.28}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="space-y-3">
                {(scan.methodology?.dimensions ||
                  Object.entries(categories).map(([k, v]) => ({
                    dimension: k,
                    label: k,
                    score: v,
                    weightPct:
                      k === "documentation"
                        ? 22
                        : k === "engineering"
                        ? 25
                        : k === "testing"
                        ? 20
                        : k === "security"
                        ? 23
                        : 10,
                    assessed: true,
                    evidence: [],
                    limitations: "",
                  }))).map((dim) => (
                  <div key={dim.dimension} className="p-4 rounded-2xl bg-card border border-border space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="capitalize">
                        {dim.label} ({dim.weightPct}% weight)
                      </span>
                      <span className="font-mono text-primary">{dim.score}/100</span>
                    </div>
                    <div className="h-2 rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.min(100, dim.score)}%` }}
                      />
                    </div>
                    {dim.evidence.length > 0 && (
                      <ul className="text-[11px] text-muted-foreground space-y-0.5">
                        {dim.evidence.map((ev, i) => (
                          <li key={i}>&bull; {ev}</li>
                        ))}
                      </ul>
                    )}
                    {dim.limitations && (
                      <p className="text-[10px] text-muted-foreground italic">{dim.limitations}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECURITY & FINDINGS TAB */}
      {activeTab === "security" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter findings by path or keyword..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-input bg-card text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO", "POSITIVE"].map((sev) => (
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
            {normalizedFindings.length === 0 ? (
              <div className="p-8 rounded-2xl bg-card border border-dashed border-border text-center text-xs text-muted-foreground">
                No findings matched your active filters.
              </div>
            ) : (
              normalizedFindings.map((f) => {
                const sev = f.canonicalSeverity;
                return (
                  <div key={f.id} className="p-4 rounded-2xl bg-card border border-border space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sm flex items-center gap-2">
                        {sev === "CRITICAL" || sev === "HIGH" ? (
                          <ShieldAlert className="h-4 w-4 text-rose-500" />
                        ) : sev === "MEDIUM" ? (
                          <AlertTriangle className="h-4 w-4 text-amber-500" />
                        ) : sev === "POSITIVE" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Info className="h-4 w-4 text-cyan-500" />
                        )}
                        <span>{f.title}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        <span className="px-2 py-0.5 rounded bg-secondary">
                          {f.category} &bull; {sev}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-secondary">
                          Source: {f.source || "DETERMINISTIC"}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-secondary">
                          Confidence: {f.confidence || "HIGH"}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-primary/10 text-primary">
                          Review: {f.reviewStatus || "OPEN"}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">{f.description}</p>

                    {f.redactedExcerpt && (
                      <pre className="p-2.5 rounded-lg bg-background border border-border text-[11px] font-mono overflow-x-auto text-amber-400">
                        {f.redactedExcerpt}
                      </pre>
                    )}

                    {f.filePath && (
                      <p className="text-[11px] font-mono">
                        File:{" "}
                        <a
                          href={buildBlobUrl(f.filePath, f.lineNumber)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          {f.filePath}
                          {f.lineNumber ? `:${f.lineNumber}` : ""}
                        </a>
                      </p>
                    )}

                    {f.remediation && (
                      <p className="text-xs text-foreground bg-secondary/40 p-2.5 rounded-lg">
                        <strong>Remediation:</strong> {f.remediation}
                      </p>
                    )}

                    {(sev === "CRITICAL" || sev === "HIGH" || sev === "MEDIUM" || sev === "LOW") && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
                        <span className="text-[11px] text-muted-foreground">Review Controls:</span>
                        {(["CONFIRMED", "FALSE_POSITIVE", "RESOLVED", "OPEN"] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={reviewingId === f.id || f.reviewStatus === st}
                            onClick={() => void handleReviewFinding(f, st)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer disabled:opacity-50 ${
                              f.reviewStatus === st
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-secondary/50 border-border hover:bg-secondary"
                            }`}
                          >
                            {st.replace("_", " ")}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TESTING & CI TAB */}
      {activeTab === "testing" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
            <h3 className="text-sm font-bold">Test Execution &amp; Coverage Status</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-secondary/40">
                <p className="text-[10px] text-muted-foreground">Passed</p>
                <p className="font-mono font-bold mt-0.5">
                  {scan?.testExecution?.passed ?? "Not measured"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-secondary/40">
                <p className="text-[10px] text-muted-foreground">Failed</p>
                <p className="font-mono font-bold mt-0.5">
                  {scan?.testExecution?.failed ?? "Not measured"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-secondary/40">
                <p className="text-[10px] text-muted-foreground">Skipped</p>
                <p className="font-mono font-bold mt-0.5">
                  {scan?.testExecution?.skipped ?? "Not measured"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-secondary/40">
                <p className="text-[10px] text-muted-foreground">Coverage</p>
                <p className="font-mono font-bold mt-0.5">
                  {scan?.testExecution?.coverageMeasured &&
                  scan?.testExecution?.coveragePct !== null
                    ? `${scan.testExecution.coveragePct}%`
                    : "Not measured"}
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {scan?.testExecution?.note ||
                "Detected test files reflect static file presence only; coverage and per-test counts are never fabricated."}
            </p>
            {scan?.testExecution?.latestRun && (
              <div className="p-3 rounded-xl bg-secondary/35 border border-border text-xs space-y-1">
                <p className="font-semibold">
                  Latest GitHub Actions Run: {scan.testExecution.latestRun.name}
                </p>
                <p className="text-muted-foreground font-mono">
                  Status: {scan.testExecution.latestRun.status} &bull; Conclusion:{" "}
                  {scan.testExecution.latestRun.conclusion || "pending"}
                </p>
                <a
                  href={scan.testExecution.latestRun.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  <span>View Workflow Run on GitHub</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
            <h3 className="text-sm font-bold">
              Detected Test Files ({testFilesList.length}) &amp; CI Workflows ({ciWorkflowsList.length})
            </h3>
            <div className="space-y-2 text-xs font-mono">
              {ciWorkflowsList.map((wf) => (
                <div key={wf} className="p-2 rounded-lg bg-secondary/35 flex justify-between">
                  <a
                    href={buildBlobUrl(wf)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline truncate"
                  >
                    {wf}
                  </a>
                  <span className="text-[10px] text-muted-foreground">CI Workflow</span>
                </div>
              ))}
              {testFilesList.slice(0, 12).map((tf) => (
                <div key={tf} className="p-2 rounded-lg bg-secondary/20 flex justify-between">
                  <a
                    href={buildBlobUrl(tf)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline truncate"
                  >
                    {tf}
                  </a>
                  <span className="text-[10px] text-muted-foreground">Test File</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ARCHITECTURE TAB */}
      {activeTab === "architecture" && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-card border border-border space-y-2">
              <h3 className="text-xs font-bold uppercase text-muted-foreground">Frameworks</h3>
              <p className="text-xs">
                {frameworksDetected.length > 0 ? frameworksDetected.join(", ") : "None detected from manifests"}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-card border border-border space-y-2">
              <h3 className="text-xs font-bold uppercase text-muted-foreground">Databases / ORMs</h3>
              <p className="text-xs">
                {databasesDetected.length > 0 ? databasesDetected.join(", ") : "None detected from manifests"}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-card border border-border space-y-2">
              <h3 className="text-xs font-bold uppercase text-muted-foreground">Dependency Manifests</h3>
              <ul className="text-xs font-mono space-y-0.5">
                {manifestsDetected.length > 0 ? (
                  manifestsDetected.map((m) => (
                    <li key={m}>
                      <a href={buildBlobUrl(m)} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                        {m}
                      </a>
                    </li>
                  ))
                ) : (
                  <li className="font-sans text-muted-foreground">None detected</li>
                )}
              </ul>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl bg-card border border-border space-y-2">
              <h3 className="text-sm font-bold">Detected Frontend &amp; UI Boundaries</h3>
              {frontendBoundaries.length === 0 ? (
                <p className="text-xs text-muted-foreground">No separate frontend directory boundary detected.</p>
              ) : (
                <ul className="text-xs font-mono space-y-1">
                  {frontendBoundaries.map((p) => (
                    <li key={p}>&bull; {p}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="p-5 rounded-2xl bg-card border border-border space-y-2">
              <h3 className="text-sm font-bold">Detected API &amp; Backend Boundaries</h3>
              {apiBoundaries.length === 0 ? (
                <p className="text-xs text-muted-foreground">No separate API/route directory boundary detected.</p>
              ) : (
                <ul className="text-xs font-mono space-y-1">
                  {apiBoundaries.map((p) => (
                    <li key={p}>&bull; {p}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {mermaidDiagram ? (
            <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
              <h3 className="text-sm font-bold">Grounded Architecture Diagram (Mermaid)</h3>
              <p className="text-[11px] text-muted-foreground">
                Every node and edge below is generated strictly from verified repository manifests, directories, and workflow files.
              </p>
              <pre className="p-4 rounded-xl bg-background border border-border text-xs font-mono overflow-x-auto text-emerald-400">
                {mermaidDiagram}
              </pre>
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-card border border-dashed border-border text-xs text-muted-foreground">
              Mermaid diagram omitted because fewer than two grounded architectural layers were detected in this repository.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
