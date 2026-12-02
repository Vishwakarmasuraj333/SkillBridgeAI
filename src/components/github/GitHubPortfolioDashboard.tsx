"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  GitBranch,
  RefreshCw,
  Search,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Play,
  Square,
  RotateCcw,
  Download,
  ShieldCheck,
  Star,
  GitFork,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  Globe,
  BarChart3,
  GitCompare,
  FolderGit2,
} from "lucide-react";
import { DashboardCardSkeleton } from "@/components/ui/Skeleton";
import { PortfolioSummaryCards } from "./PortfolioSummaryCards";
import { PortfolioChartsGrid } from "./PortfolioChartsGrid";
import { QualityComparisonPanel } from "./QualityComparisonPanel";
import type {
  CanonicalFindingSeverity,
  NormalizedPortfolioRepo,
  PortfolioApiResponse,
  RepoScanStatus,
  ScanJobRecord,
} from "./types";

const DEFAULT_USERNAME = "";

function extractGitHubInputTarget(
  raw: string
):
  | { kind: "user"; owner: string }
  | { kind: "repo"; owner: string; repo: string; repoUrl: string }
  | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  const noAt = cleaned.replace(/^@+/, "");
  if (/^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(noAt)) {
    return { kind: "user", owner: noAt };
  }

  let candidate = noAt;
  if (!candidate.startsWith("http://") && !candidate.startsWith("https://")) {
    if (candidate.startsWith("github.com/") || candidate.startsWith("www.github.com/")) {
      candidate = `https://${candidate}`;
    } else if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?$/.test(candidate)) {
      candidate = `https://github.com/${candidate}`;
    } else {
      return null;
    }
  }

  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") return null;
    const segments = parsed.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
    if (segments.length === 1) {
      return { kind: "user", owner: segments[0].replace(/^@+/, "") };
    }
    if (segments.length >= 2) {
      const owner = segments[0];
      const repo = segments[1].replace(/\.git$/i, "");
      return {
        kind: "repo",
        owner,
        repo,
        repoUrl: `https://github.com/${owner}/${repo}`,
      };
    }
  } catch {
    return null;
  }

  return null;
}

function getStatusBadgeClass(status: RepoScanStatus) {
  switch (status) {
    case "COMPLETED":
      return "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
    case "RUNNING":
    case "QUEUED":
      return "bg-cyan-500/10 text-cyan-500 border-cyan-500/20";
    case "FAILED":
      return "bg-rose-500/10 text-rose-500 border-rose-500/20";
    case "SKIPPED":
    case "UNAVAILABLE":
    case "CANCELLED":
      return "bg-amber-500/10 text-amber-500 border-amber-500/20";
    default:
      return "bg-secondary text-muted-foreground border-border";
  }
}

export function GitHubPortfolioDashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL-persisted filter state (no localStorage)
  const username = searchParams.get("username") || DEFAULT_USERNAME;
  const includePrivate = searchParams.get("includePrivate") === "true";
  const activeTab =
    (searchParams.get("tab") as "repositories" | "analytics" | "comparison") || "repositories";
  const search = searchParams.get("search") || "";
  const language = searchParams.get("language") || "ALL";
  const visibility = searchParams.get("visibility") || "ALL";
  const archived = searchParams.get("archived") || "ALL";
  const fork = searchParams.get("fork") || "ALL";
  const scanStatus = searchParams.get("scanStatus") || "ALL";
  const severity = searchParams.get("severity") || "ALL";
  const minScore = searchParams.get("minScore") || "";
  const maxScore = searchParams.get("maxScore") || "";
  const dateRangeDays = searchParams.get("dateRangeDays") || "90";
  const sortBy = searchParams.get("sortBy") || "updated";
  const sortDir = searchParams.get("sortDir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const activityGranularity =
    searchParams.get("activityGranularity") === "daily" ? "daily" : "weekly";

  const [usernameDraft, setUsernameDraft] = useState<{ base: string; value: string } | null>(null);
  const [searchDraft, setSearchDraft] = useState<{ base: string; value: string } | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingDefault, setSavingDefault] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [activeJob, setActiveJob] = useState<ScanJobRecord | null>(null);
  const [scanningKeys, setScanningKeys] = useState<Set<string>>(new Set());
  const [compareKeys, setCompareKeys] = useState<string[]>([]);

  const effectiveUsername = username || portfolio?.username || "";
  const usernameInput =
    usernameDraft && usernameDraft.base === effectiveUsername
      ? usernameDraft.value
      : effectiveUsername;
  const searchInput =
    searchDraft && searchDraft.base === search ? searchDraft.value : search;

  // Single repository quick URL scanner (preserves existing analyzer workflow)
  const [repoUrl, setRepoUrl] = useState("");
  const [validatingUrl, setValidatingUrl] = useState(false);
  const [scanningUrl, setScanningUrl] = useState(false);
  const [validatedRepo, setValidatedRepo] = useState<{
    owner: string;
    repo: string;
    description: string | null;
    primaryLanguage: string | null;
    stars: number;
    visibility: string;
  } | null>(null);
  const [urlError, setUrlError] = useState("");

  const updateQueryParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === "" || v === "ALL") {
          next.delete(k);
        } else {
          next.set(k, v);
        }
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const buildPortfolioQueryString = useCallback(
    (forceRefresh = false) =>
      new URLSearchParams({
        username,
        includePrivate: String(includePrivate),
        search,
        language,
        visibility,
        archived,
        fork,
        scanStatus,
        severity,
        minScore,
        maxScore,
        dateRangeDays,
        sortBy,
        sortDir,
        page: String(page),
        pageSize: "10",
        activityGranularity,
        ...(forceRefresh ? { refresh: "true" } : {}),
      }).toString(),
    [
      username,
      includePrivate,
      search,
      language,
      visibility,
      archived,
      fork,
      scanStatus,
      severity,
      minScore,
      maxScore,
      dateRangeDays,
      sortBy,
      sortDir,
      page,
      activityGranularity,
    ]
  );

  const loadPortfolio = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const res = await fetch(
          `/api/github/portfolio?${buildPortfolioQueryString(forceRefresh)}`,
          { cache: "no-store" }
        );
        const data = (await res.json()) as PortfolioApiResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || "Failed to load GitHub portfolio.");
        }
        setPortfolio(data);
        setActiveJob(data.latestJob || null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load GitHub portfolio.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [buildPortfolioQueryString]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(
          `/api/github/portfolio?${buildPortfolioQueryString(false)}`,
          { cache: "no-store" }
        );
        const data = (await res.json()) as PortfolioApiResponse & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Failed to load GitHub portfolio.");
          setPortfolio(null);
        } else {
          setError("");
          setPortfolio(data);
          setActiveJob(data.latestJob || null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load GitHub portfolio.");
          setPortfolio(null);
        }
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [buildPortfolioQueryString]);

  // Poll running bulk scan job
  useEffect(() => {
    if (!activeJob || (activeJob.status !== "RUNNING" && activeJob.status !== "QUEUED")) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/github/jobs/${activeJob.id}/step`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { job?: ScanJobRecord };
        if (data.job) {
          setActiveJob(data.job);
          if (data.job.status !== "RUNNING" && data.job.status !== "QUEUED") {
            void loadPortfolio(false);
          }
        }
      } catch {
        // Ignore transient polling hiccup
      }
    }, 2200);
    return () => clearInterval(timer);
  }, [activeJob, loadPortfolio]);

  const handleAnalyzeRepo = async (repo: NormalizedPortfolioRepo, forceRescan = false) => {
    setScanningKeys((prev) => new Set(prev).add(repo.key));
    setError("");
    try {
      const res = await fetch("/api/github/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: repo.repoUrl, forceRescan }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Repository scan failed.");
      await loadPortfolio(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Repository scan failed.");
    } finally {
      setScanningKeys((prev) => {
        const next = new Set(prev);
        next.delete(repo.key);
        return next;
      });
    }
  };

  const handleSaveDefaultUsername = async () => {
    if (!effectiveUsername) return;
    setSavingDefault(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/career-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learningPreferences: { githubUsername: effectiveUsername },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save default GitHub username.");
      setPortfolio((prev) =>
        prev ? { ...prev, savedDefaultUsername: effectiveUsername } : prev
      );
      setNotice(`Saved @${effectiveUsername} as your personal default GitHub profile.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save default GitHub username.");
    } finally {
      setSavingDefault(false);
    }
  };

  const handleStartBulkScan = async (forceRescan = false) => {
    if (!effectiveUsername) {
      setError("Load a GitHub username first before starting a portfolio scan.");
      return;
    }
    setError("");
    try {
      const res = await fetch("/api/github/portfolio/analyze-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: effectiveUsername,
          includePrivate,
          forceRescan,
          concurrency: 2,
        }),
      });
      const data = (await res.json()) as { job?: ScanJobRecord; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to start bulk scan.");
      if (data.job) setActiveJob(data.job);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk scan failed.");
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob) return;
    await fetch(`/api/github/jobs/${activeJob.id}/cancel`, { method: "POST" });
    const res = await fetch(`/api/github/jobs/${activeJob.id}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { job?: ScanJobRecord };
      if (data.job) setActiveJob(data.job);
    }
  };

  const handleRetryJob = async () => {
    if (!activeJob) return;
    const res = await fetch(`/api/github/jobs/${activeJob.id}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ forceRescan: false }),
    });
    if (res.ok) {
      const data = (await res.json()) as { job?: ScanJobRecord };
      if (data.job) setActiveJob(data.job);
    }
  };

  const handleValidateUrl = async () => {
    setUrlError("");
    setValidatedRepo(null);
    const target = extractGitHubInputTarget(repoUrl);
    if (!target) {
      setUrlError("Enter a GitHub username, profile URL, or repository URL (e.g. octocat or https://github.com/owner/repo).");
      return;
    }
    if (target.kind === "user") {
      setNotice(`Loaded @${target.owner}'s public repositories. Click any repository below to inspect or scan it.`);
      setLoading(true);
      setUsernameDraft(null);
      updateQueryParams({ username: target.owner, page: "1" });
      return;
    }
    setValidatingUrl(true);
    try {
      const res = await fetch("/api/github/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: target.repoUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid repository URL.");
      setValidatedRepo(data.repository);
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : "Validation failed.");
    } finally {
      setValidatingUrl(false);
    }
  };

  const handleScanUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError("");
    const target = extractGitHubInputTarget(repoUrl);
    if (!target) {
      setUrlError("Enter a GitHub username, profile URL, or repository URL (e.g. octocat or https://github.com/owner/repo).");
      return;
    }
    if (target.kind === "user") {
      setNotice(`Loaded @${target.owner}'s public repositories. Select a repository or click Scan All Public Repos.`);
      setLoading(true);
      setUsernameDraft(null);
      updateQueryParams({ username: target.owner, page: "1" });
      return;
    }
    setScanningUrl(true);
    try {
      const res = await fetch("/api/github/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: target.repoUrl, forceRescan: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Repository scan failed.");
      router.push(`/dashboard/github-analyzer/${data.scan.id}`);
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setScanningUrl(false);
    }
  };

  const toggleCompareKey = (key: string) => {
    setCompareKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= 5) return [...prev.slice(1), key];
      return [...prev, key];
    });
  };

  const openRepoDetail = (repo: Pick<NormalizedPortfolioRepo, "owner" | "repo" | "latestScanId">) => {
    if (repo.latestScanId) {
      router.push(`/dashboard/github-analyzer/${repo.latestScanId}`);
    } else {
      router.push(
        `/dashboard/github-analyzer/repo/${encodeURIComponent(repo.owner)}/${encodeURIComponent(
          repo.repo
        )}`
      );
    }
  };

  const languageOptions = useMemo(() => {
    if (!portfolio) return [];
    const set = new Set<string>(portfolio.summary.uniqueLanguages);
    if (portfolio.charts.chartA_languages.byPrimaryLanguage.some((l) => !l.confirmed)) {
      set.add("Unclassified / None");
    }
    return Array.from(set);
  }, [portfolio]);

  const isJobRunning =
    activeJob?.status === "RUNNING" || activeJob?.status === "QUEUED";

  return (
    <div className="space-y-7 text-foreground">
      {/* Top Header & Discovery Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <GitBranch className="h-7 w-7 text-primary" />
            <span>GitHub Portfolio Intelligence</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Repository quality scoring, security hygiene checks, and portfolio analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setNotice("");
              const target = extractGitHubInputTarget(usernameInput);
              const resolvedOwner = target ? target.owner : usernameInput.trim().replace(/^@+/, "");
              if (resolvedOwner) {
                setLoading(true);
                setUsernameDraft(null);
                updateQueryParams({ username: resolvedOwner, page: "1" });
              }
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              aria-label="GitHub username"
              value={usernameInput}
              onChange={(e) =>
                setUsernameDraft({ base: effectiveUsername, value: e.target.value })
              }
              placeholder="Enter GitHub username"
              className="h-9 w-40 sm:w-44 px-3 rounded-xl border border-input bg-card text-xs font-mono"
            />
            <button
              type="submit"
              disabled={loading || !usernameInput.trim()}
              className="h-9 px-3 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Load User
            </button>
          </form>

          {effectiveUsername && (
            <button
              type="button"
              onClick={() => void handleSaveDefaultUsername()}
              disabled={
                savingDefault ||
                portfolio?.savedDefaultUsername?.toLowerCase() === effectiveUsername.toLowerCase()
              }
              className={`h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                portfolio?.savedDefaultUsername?.toLowerCase() === effectiveUsername.toLowerCase()
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                  : "bg-card border-border text-muted-foreground hover:text-foreground"
              }`}
              title="Remember this GitHub username for your account"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {savingDefault
                  ? "Saving..."
                  : portfolio?.savedDefaultUsername?.toLowerCase() ===
                    effectiveUsername.toLowerCase()
                  ? "My Default"
                  : "Save as Mine"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              updateQueryParams({
                includePrivate: includePrivate ? null : "true",
                page: "1",
              })
            }
            className={`h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${includePrivate
                ? "bg-primary/15 border-primary/40 text-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
              }`}
            title="Enable private repository discovery when server GITHUB_TOKEN is authorized"
          >
            {includePrivate ? <Lock className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
            <span>{includePrivate ? "Public + Private" : "Public Only"}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadPortfolio(true)}
            disabled={refreshing}
            className="h-9 px-3.5 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>

          <a
            href={`/api/github/export?format=json&username=${encodeURIComponent(
              effectiveUsername
            )}&includePrivate=${includePrivate}`}
            className={`h-9 px-3 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold inline-flex items-center gap-1.5 ${
              !effectiveUsername ? "pointer-events-none opacity-45" : ""
            }`}
          >
            <Download className="h-3.5 w-3.5 text-cyan-500" />
            <span>JSON</span>
          </a>
          <a
            href={`/api/github/export?format=csv&username=${encodeURIComponent(
              effectiveUsername
            )}&includePrivate=${includePrivate}`}
            className={`h-9 px-3 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold inline-flex items-center gap-1.5 ${
              !effectiveUsername ? "pointer-events-none opacity-45" : ""
            }`}
          >
            <Download className="h-3.5 w-3.5 text-emerald-500" />
            <span>CSV</span>
          </a>
        </div>
      </div>

      {/* Sync / Rate-Limit / Private Access Status Strip */}
      {portfolio && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-card border border-border text-[11px] text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Last fetched:{" "}
              <strong className="text-foreground font-mono">
                {portfolio.fetchedAt
                  ? new Date(portfolio.fetchedAt).toLocaleString()
                  : "Cached snapshot"}
              </strong>
            </span>
            <span>&bull;</span>
            <span>API pages fetched: {portfolio.pagesFetched}</span>
            {portfolio.privateAccessReason && (
              <>
                <span>&bull;</span>
                <span className="text-amber-500">{portfolio.privateAccessReason}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 font-mono">
            <span>
              GitHub Rate Limit:{" "}
              {portfolio.rateLimit.remaining !== null && portfolio.rateLimit.limit !== null
                ? `${portfolio.rateLimit.remaining}/${portfolio.rateLimit.limit}`
                : portfolio.hasServerToken
                  ? "Token configured"
                  : "Unauthenticated (60/hr)"}
            </span>
          </div>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-500 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {(error || portfolio?.apiWarning) && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-xs sm:text-sm text-destructive flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error || portfolio?.apiWarning}</span>
        </div>
      )}

      {/* Bulk Scan Control & Progress Banner */}
      {portfolio && (
        <div className="p-4 rounded-2xl bg-card border border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Bounded-Concurrency Portfolio Scanner (max 2 parallel workers)</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              Safe static GitHub API inspection: never clones or executes untrusted repository scripts, and reuses valid cached scans unless force-rescanned.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isJobRunning ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleStartBulkScan(false)}
                  disabled={portfolio.summary.totalDiscovered === 0}
                  className="h-9 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Analyze All ({portfolio.summary.totalDiscovered})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleStartBulkScan(true)}
                  disabled={portfolio.summary.totalDiscovered === 0}
                  className="h-9 px-3.5 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Force Rescan All</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleCancelJob()}
                className="h-9 px-4 rounded-xl bg-destructive text-destructive-foreground text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Cancel Bulk Scan</span>
              </button>
            )}

            {activeJob &&
              !isJobRunning &&
              (activeJob.failedCount > 0 || activeJob.skippedCount > 0) && (
                <button
                  type="button"
                  onClick={() => void handleRetryJob()}
                  className="h-9 px-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-500 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Retry Failed/Skipped</span>
                </button>
              )}
          </div>
        </div>
      )}

      {activeJob && (activeJob.status === "RUNNING" || activeJob.status === "QUEUED" || activeJob.status === "PARTIAL" || activeJob.status === "CANCELLED") && (
        <div className="p-4 rounded-2xl bg-secondary/40 border border-border space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold flex items-center gap-2">
              {isJobRunning && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
              <span>
                Bulk Job Status: <strong className="font-mono">{activeJob.status}</strong>
              </span>
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              Completed: {activeJob.completedCount}/{activeJob.totalRepos} &bull; Running:{" "}
              {activeJob.runningCount} &bull; Queued: {activeJob.queuedCount} &bull; Failed:{" "}
              {activeJob.failedCount} &bull; Skipped: {activeJob.skippedCount}
            </span>
          </div>
          <div className="h-2 rounded-full bg-background overflow-hidden border border-border">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{
                width: `${activeJob.totalRepos > 0
                    ? Math.round(
                      ((activeJob.completedCount + activeJob.failedCount + activeJob.skippedCount) /
                        activeJob.totalRepos) *
                      100
                    )
                    : 0
                  }%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Top Analytics Summary */}
      {loading && !portfolio ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <DashboardCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        portfolio && <PortfolioSummaryCards summary={portfolio.summary} />
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="GitHub portfolio workspace tabs"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3"
      >
        <div className="flex flex-wrap gap-2">
          {[
            { id: "repositories", label: "Repositories Inventory", icon: FolderGit2 },
            { id: "analytics", label: "Portfolio Analytics (Charts A, D–H)", icon: BarChart3 },
            { id: "comparison", label: "Quality & Comparison (Charts B & C)", icon: GitCompare },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => updateQueryParams({ tab: tab.id })}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${active
                    ? "bg-primary text-primary-foreground"
                    : "bg-card border border-border text-muted-foreground hover:text-foreground"
                  }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">Activity Window:</span>
          {(["7", "30", "90", "365", "ALL"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => updateQueryParams({ dateRangeDays: d === "90" ? null : d, page: "1" })}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] cursor-pointer ${dateRangeDays === d
                  ? "bg-primary text-primary-foreground font-bold"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground"
                }`}
            >
              {d === "ALL" ? "All" : `${d}D`}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: REPOSITORIES INVENTORY */}
      {activeTab === "repositories" && (
        <div className="space-y-6">
          {/* Quick Single Repository URL Analyzer (preserves existing feature) */}
          <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
            <form onSubmit={handleScanUrl} className="space-y-2.5">
              <label
                htmlFor="github-url"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Analyze Any Specific GitHub Repository URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="github-url"
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo or https://github.com/username"
                  className="flex-1 h-10 px-3.5 rounded-xl border border-input bg-background text-xs sm:text-sm"
                />
                <button
                  type="button"
                  onClick={handleValidateUrl}
                  disabled={validatingUrl || scanningUrl}
                  className="px-4 h-10 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {validatingUrl ? "Checking..." : "Validate URL"}
                </button>
                <button
                  type="submit"
                  disabled={scanningUrl}
                  className="inline-flex items-center justify-center gap-2 px-5 h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-50"
                >
                  {scanningUrl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                  <span>{scanningUrl ? "Scanning..." : "Run Analysis"}</span>
                </button>
              </div>
            </form>

            {urlError && (
              <p className="text-xs text-destructive flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{urlError}</span>
              </p>
            )}

            {validatedRepo && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>
                  <strong>
                    {validatedRepo.owner}/{validatedRepo.repo}
                  </strong>{" "}
                  ({validatedRepo.visibility}) &bull; {validatedRepo.primaryLanguage || "Unclassified"} &bull; ★{" "}
                  {validatedRepo.stars}
                </span>
              </div>
            )}
          </div>

          {/* Search & Multi-Facet Filter Bar */}
          <div className="p-4 rounded-2xl bg-card border border-border space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
              <div className="relative sm:col-span-2">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  aria-label="Search repositories"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchDraft({ base: search, value: e.target.value });
                    updateQueryParams({ search: e.target.value || null, page: "1" });
                  }}
                  placeholder="Search name or description..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-input bg-background text-xs"
                />
              </div>

              <select
                aria-label="Filter by language"
                value={language}
                onChange={(e) => updateQueryParams({ language: e.target.value, page: "1" })}
                className="h-9 px-2.5 rounded-xl border border-input bg-background text-xs"
              >
                <option value="ALL">All Languages</option>
                {languageOptions.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by visibility"
                value={visibility}
                onChange={(e) => updateQueryParams({ visibility: e.target.value, page: "1" })}
                className="h-9 px-2.5 rounded-xl border border-input bg-background text-xs"
              >
                <option value="ALL">All Visibility</option>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>

              <select
                aria-label="Filter by scan status"
                value={scanStatus}
                onChange={(e) => updateQueryParams({ scanStatus: e.target.value, page: "1" })}
                className="h-9 px-2.5 rounded-xl border border-input bg-background text-xs"
              >
                <option value="ALL">All Scan Statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="UNSCANNED">Pending / Unscanned</option>
                <option value="RUNNING">Running</option>
                <option value="FAILED">Failed</option>
                <option value="SKIPPED">Skipped</option>
              </select>

              <select
                aria-label="Filter by finding severity"
                value={severity}
                onChange={(e) => updateQueryParams({ severity: e.target.value, page: "1" })}
                className="h-9 px-2.5 rounded-xl border border-input bg-background text-xs"
              >
                <option value="ALL">All Finding Severities</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
                <option value="INFO">Info</option>
                <option value="POSITIVE">Positive</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  aria-label="Filter by fork status"
                  value={fork}
                  onChange={(e) => updateQueryParams({ fork: e.target.value, page: "1" })}
                  className="h-8 px-2.5 rounded-lg border border-input bg-background text-xs"
                >
                  <option value="ALL">Originals + Forks</option>
                  <option value="original">Original Only</option>
                  <option value="fork">Forks Only</option>
                </select>

                <select
                  aria-label="Filter by archive status"
                  value={archived}
                  onChange={(e) => updateQueryParams({ archived: e.target.value, page: "1" })}
                  className="h-8 px-2.5 rounded-lg border border-input bg-background text-xs"
                >
                  <option value="ALL">Active + Archived</option>
                  <option value="active">Active Only</option>
                  <option value="archived">Archived Only</option>
                </select>

                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Min score"
                  value={minScore}
                  onChange={(e) =>
                    updateQueryParams({ minScore: e.target.value || null, page: "1" })
                  }
                  className="h-8 w-24 px-2 rounded-lg border border-input bg-background text-xs"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Max score"
                  value={maxScore}
                  onChange={(e) =>
                    updateQueryParams({ maxScore: e.target.value || null, page: "1" })
                  }
                  className="h-8 w-24 px-2 rounded-lg border border-input bg-background text-xs"
                />

                {(search ||
                  language !== "ALL" ||
                  visibility !== "ALL" ||
                  archived !== "ALL" ||
                  fork !== "ALL" ||
                  scanStatus !== "ALL" ||
                  severity !== "ALL" ||
                  minScore ||
                  maxScore) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchDraft(null);
                        updateQueryParams({
                          search: null,
                          language: null,
                          visibility: null,
                          archived: null,
                          fork: null,
                          scanStatus: null,
                          severity: null,
                          minScore: null,
                          maxScore: null,
                          page: "1",
                        });
                      }}
                      className="h-8 px-2.5 rounded-lg border border-border text-xs font-semibold text-primary hover:bg-secondary cursor-pointer"
                    >
                      Clear Filters
                    </button>
                  )}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <select
                  aria-label="Sort repositories by"
                  value={sortBy}
                  onChange={(e) => updateQueryParams({ sortBy: e.target.value, page: "1" })}
                  className="h-8 px-2.5 rounded-lg border border-input bg-background text-xs"
                >
                  <option value="updated">Recently Updated</option>
                  <option value="stars">Stars</option>
                  <option value="forks">Forks</option>
                  <option value="name">Name</option>
                  <option value="created">Creation Date</option>
                  <option value="score">Rubric Score</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateQueryParams({
                      sortDir: sortDir === "desc" ? "asc" : "desc",
                    })
                  }
                  className="h-8 px-2.5 rounded-lg border border-border bg-secondary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpDown className="h-3 w-3" />
                  <span>{sortDir.toUpperCase()}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Compare selected bar */}
          {compareKeys.length > 0 && (
            <div className="px-4 py-2.5 rounded-xl bg-primary/10 border border-primary/20 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                <strong>{compareKeys.length}</strong> repository(s) selected for comparison
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateQueryParams({ tab: "comparison" })}
                  className="px-3 py-1 rounded-lg bg-primary text-primary-foreground font-semibold cursor-pointer"
                >
                  Open Comparison Charts →
                </button>
                <button
                  type="button"
                  onClick={() => setCompareKeys([])}
                  className="px-2.5 py-1 rounded-lg border border-border bg-card text-muted-foreground cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Repository Table */}
          {loading ? (
            <div className="p-10 rounded-2xl bg-card border border-border text-center text-sm text-muted-foreground space-y-2">
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
              <p className="font-semibold text-foreground">
                {effectiveUsername
                  ? `Loading GitHub repositories for @${effectiveUsername}...`
                  : "Loading GitHub workspace..."}
              </p>
              <p className="text-xs">Fetching repository metadata and cached scan reports.</p>
            </div>
          ) : error && !portfolio ? (
            <div className="p-10 rounded-2xl bg-card border border-destructive/30 text-center text-sm text-muted-foreground space-y-3">
              <p className="font-semibold text-destructive">Unable to Load GitHub Repositories</p>
              <p className="text-xs">{error}</p>
              <button
                type="button"
                onClick={() => void loadPortfolio(true)}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : portfolio?.requiresUsername || !effectiveUsername ? (
            <div className="p-10 rounded-2xl bg-card border border-dashed border-border text-center text-sm text-muted-foreground space-y-3">
              <p className="font-semibold text-foreground">Search Any GitHub Username</p>
              <p className="text-xs max-w-lg mx-auto">
                Enter your GitHub username (or any public GitHub profile) in the top-right box and click{" "}
                <strong>Load User</strong> to analyze repositories, or paste a repository URL above. You can also click{" "}
                <strong>Save as Mine</strong> to remember your personal GitHub handle for future logins.
              </p>
            </div>
          ) : !portfolio || portfolio.repositories.length === 0 ? (
            <div className="p-10 rounded-2xl bg-card border border-dashed border-border text-center text-sm text-muted-foreground space-y-2">
              <p className="font-semibold text-foreground">No Repositories Matched</p>
              <p className="text-xs">
                {portfolio?.summary.totalDiscovered === 0
                  ? `No public repositories were returned for @${effectiveUsername}.`
                  : "Adjust or clear your active filters to view repositories."}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-card border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-secondary/35 text-muted-foreground">
                      <th className="py-3 pl-4 pr-2 w-8">Cmp</th>
                      <th className="py-3 px-3">Repository</th>
                      <th className="py-3 px-3">Language</th>
                      <th className="py-3 px-3">Metrics</th>
                      <th className="py-3 px-3">Scan Status</th>
                      <th className="py-3 px-3">Rubric</th>
                      <th className="py-3 px-3">Updated</th>
                      <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {portfolio.repositories.map((repo) => {
                      const isScanning = scanningKeys.has(repo.key);
                      const isCompared = compareKeys.includes(repo.key);
                      return (
                        <tr
                          key={repo.key}
                          onClick={() => openRepoDetail(repo)}
                          className="hover:bg-secondary/25 transition-colors cursor-pointer"
                        >
                          <td
                            className="py-3 pl-4 pr-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              aria-label={`Select ${repo.repo} for comparison`}
                              checked={isCompared}
                              onChange={() => toggleCompareKey(repo.key)}
                              className="cursor-pointer accent-emerald-500"
                            />
                          </td>
                          <td className="py-3 px-3 max-w-xs">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-foreground hover:text-primary">
                                {repo.owner}/{repo.repo}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-secondary text-[10px] font-mono">
                                {repo.visibility}
                              </span>
                              {repo.isFork && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 text-[10px]">
                                  fork
                                </span>
                              )}
                              {repo.isArchived && (
                                <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground text-[10px]">
                                  archived
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                              {repo.description || "No description"}
                            </p>
                            <p className="text-[10px] font-mono text-muted-foreground truncate">
                              Branch: {repo.defaultBranch} &bull; {repo.repoUrl}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-medium">
                            {repo.primaryLanguage || (
                              <span className="text-muted-foreground">Unclassified</span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex items-center gap-1">
                                <Star className="h-3 w-3 text-amber-500" />
                                {repo.stars}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <GitFork className="h-3 w-3 text-cyan-500" />
                                {repo.forks}
                              </span>
                              {repo.openIssues !== null && (
                                <span className="text-muted-foreground">
                                  {repo.openIssues} iss
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeClass(
                                isScanning ? "RUNNING" : repo.scanStatus
                              )}`}
                            >
                              {isScanning ? "RUNNING" : repo.scanStatus}
                            </span>
                            {repo.scanStatus === "COMPLETED" &&
                              repo.findingsSummary.activeRiskCount > 0 && (
                                <p className="text-[10px] text-rose-500 mt-0.5 font-mono">
                                  {repo.findingsSummary.critical}C / {repo.findingsSummary.high}H /{" "}
                                  {repo.findingsSummary.medium}M
                                </p>
                              )}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold">
                            {repo.scanStatus === "COMPLETED" && repo.overallScore !== null ? (
                              <span className="text-emerald-500">{repo.overallScore}/100</span>
                            ) : (
                              <span className="text-muted-foreground font-normal">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                            {repo.repoUpdatedAt ? repo.repoUpdatedAt.slice(0, 10) : "—"}
                          </td>
                          <td
                            className="py-3 pl-3 pr-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isScanning}
                                onClick={() =>
                                  void handleAnalyzeRepo(repo, repo.scanStatus === "COMPLETED")
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {isScanning
                                  ? "Scanning..."
                                  : repo.scanStatus === "COMPLETED"
                                    ? "Rescan"
                                    : "Analyze"}
                              </button>
                              <Link
                                href={
                                  repo.latestScanId
                                    ? `/dashboard/github-analyzer/${repo.latestScanId}`
                                    : `/dashboard/github-analyzer/repo/${encodeURIComponent(
                                      repo.owner
                                    )}/${encodeURIComponent(repo.repo)}`
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-border bg-secondary hover:bg-muted text-[11px] font-semibold"
                              >
                                Details
                              </Link>
                              <a
                                href={repo.repoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${repo.repo} on GitHub`}
                                className="p-1.5 rounded-lg border border-border hover:bg-secondary text-muted-foreground"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-border bg-secondary/20 text-xs">
                <span className="text-muted-foreground">
                  Showing page <strong>{portfolio.pagination.page}</strong> of{" "}
                  <strong>{portfolio.pagination.totalPages}</strong> ({portfolio.pagination.total}{" "}
                  matching repositories)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={portfolio.pagination.page <= 1}
                    onClick={() =>
                      updateQueryParams({ page: String(portfolio.pagination.page - 1) })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-card font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={portfolio.pagination.page >= portfolio.pagination.totalPages}
                    onClick={() =>
                      updateQueryParams({ page: String(portfolio.pagination.page + 1) })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-card font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PORTFOLIO ANALYTICS CHARTS */}
      {activeTab === "analytics" && portfolio && (
        <PortfolioChartsGrid
          charts={portfolio.charts}
          activityGranularity={activityGranularity}
          onGranularityChange={(g) => updateQueryParams({ activityGranularity: g })}
          onFilterByLanguage={(lang) =>
            updateQueryParams({ language: lang, tab: "repositories", page: "1" })
          }
          onFilterBySeverity={(sev: CanonicalFindingSeverity) =>
            updateQueryParams({ severity: sev, tab: "repositories", page: "1" })
          }
          onFilterByScoreBand={(min, max) =>
            updateQueryParams({
              minScore: String(min),
              maxScore: String(max),
              tab: "repositories",
              page: "1",
            })
          }
          onOpenRepo={(key, scanId) => {
            if (scanId) {
              router.push(`/dashboard/github-analyzer/${scanId}`);
            } else {
              const [o, r] = key.split("/");
              if (o && r) {
                router.push(
                  `/dashboard/github-analyzer/repo/${encodeURIComponent(o)}/${encodeURIComponent(r)}`
                );
              }
            }
          }}
        />
      )}

      {/* TAB 3: QUALITY & COMPARISON (CHARTS B & C) */}
      {activeTab === "comparison" && portfolio && (
        <QualityComparisonPanel
          charts={portfolio.charts}
          selectedCompareKeys={compareKeys}
          onToggleCompareKey={toggleCompareKey}
        />
      )}
    </div>
  );
}
