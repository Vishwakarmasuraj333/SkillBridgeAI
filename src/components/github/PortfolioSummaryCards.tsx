"use client";

import {
  FolderGit2,
  Star,
  GitFork,
  Code2,
  ShieldAlert,
  CheckCircle2,
  Activity,
  Award,
  AlertCircle,
} from "lucide-react";
import type { PortfolioAnalyticsSummary } from "./types";

export function PortfolioSummaryCards({
  summary,
}: {
  summary: PortfolioAnalyticsSummary;
}) {
  return (
    <section aria-label="Portfolio Analytics Summary" className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* 1. Total Discovered & Visibility */}
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Repositories</span>
            <FolderGit2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold tracking-tight">{summary.totalDiscovered}</p>
          <p className="text-[11px] text-muted-foreground">
            {summary.publicCount} public &bull; {summary.privateCount} private
          </p>
          <p className="text-[10px] text-muted-foreground">
            {summary.originalCount} original &bull; {summary.forkCount} forks
          </p>
        </div>

        {/* 2. Stars, Forks & Issues */}
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Community Signals</span>
            <Star className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold tracking-tight">
            {summary.totalStars} <span className="text-xs font-normal text-muted-foreground">stars</span>
          </p>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1">
            <GitFork className="h-3 w-3" />
            <span>{summary.totalForks} total forks</span>
          </p>
          <p className="text-[10px] text-muted-foreground">
            Open issues:{" "}
            {summary.totalOpenIssues !== null
              ? `${summary.totalOpenIssues} (${summary.openIssuesAvailableCount} repos)`
              : "Unavailable"}
          </p>
        </div>

        {/* 3. Scan Progress */}
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Scan Coverage</span>
            <CheckCircle2 className="h-4 w-4 text-cyan-500" />
          </div>
          <p className="text-2xl font-bold tracking-tight">
            {summary.analyzedCount}
            <span className="text-sm font-normal text-muted-foreground">
              /{summary.totalDiscovered}
            </span>
          </p>
          <p className="text-[11px] text-muted-foreground">
            {summary.pendingCount} pending &bull; {summary.failedCount} failed
          </p>
          <p className="text-[10px] text-muted-foreground">
            {summary.skippedOrUnavailableCount} skipped/unavailable
          </p>
        </div>

        {/* 4. Average Rubric Score */}
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Avg Rubric Score</span>
            <Award className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-emerald-500">
            {summary.averageRubricScore !== null ? `${summary.averageRubricScore}/100` : "N/A"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Denominator: {summary.averageRubricDenominator} completed scan(s)
          </p>
          <p className="text-[10px] text-muted-foreground">
            {summary.excludedFromAverageCount} unscanned/failed excluded
          </p>
        </div>

        {/* 5. Languages, High Findings & Activity */}
        <div className="p-4 rounded-2xl bg-card border border-border space-y-1 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Risk &amp; Activity</span>
            {summary.reposWithHighPriorityFindings > 0 ? (
              <ShieldAlert className="h-4 w-4 text-rose-500" />
            ) : (
              <Activity className="h-4 w-4 text-emerald-500" />
            )}
          </div>
          <p className="text-2xl font-bold tracking-tight">
            {summary.reposWithHighPriorityFindings}{" "}
            <span className="text-xs font-normal text-muted-foreground">high-risk repos</span>
          </p>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1">
            <Code2 className="h-3 w-3" />
            <span>{summary.uniqueLanguageCount} unique primary languages</span>
          </p>
          <p className="text-[10px] text-muted-foreground">
            {summary.recentCommitsReposAvailable > 0
              ? `${summary.recentCommitsCount} commits (${summary.recentCommitsReposAvailable} scanned repos)`
              : "Commit activity awaiting scans"}
          </p>
        </div>
      </div>

      <div className="px-3.5 py-2 rounded-xl bg-secondary/40 border border-border text-[11px] text-muted-foreground flex items-start gap-2">
        <AlertCircle className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
        <span>{summary.scopeNote}</span>
      </div>
    </section>
  );
}
