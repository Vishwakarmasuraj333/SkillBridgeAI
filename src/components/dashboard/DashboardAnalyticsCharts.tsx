"use client";

import { useEffect, useState } from "react";
import { BarChart3, AlertCircle, RefreshCw, Download } from "lucide-react";
import { CareerAnalyticsPanel } from "./CareerAnalyticsPanel";
import { PipelineAnalyticsPanel } from "./PipelineAnalyticsPanel";
import type {
  CareerAnalyticsResponse,
  PipelineAnalyticsResponse,
} from "./analytics-types";

const STATUS_FILTER_OPTIONS = [
  "ALL",
  "SAVED",
  "APPLIED",
  "ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export default function DashboardAnalyticsCharts() {
  const [view, setView] = useState<"all" | "career" | "pipeline">("all");
  const [days, setDays] = useState<"7" | "30" | "90" | "all">("30");
  const [granularity, setGranularity] = useState<"daily" | "weekly" | "monthly">("daily");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedRole, setSelectedRole] = useState<string>("");
  const [page, setPage] = useState(1);

  const [careerData, setCareerData] = useState<CareerAnalyticsResponse | null>(null);
  const [pipelineData, setPipelineData] = useState<PipelineAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const careerParams = new URLSearchParams({ days });
        if (selectedRole) careerParams.set("role", selectedRole);

        const pipelineParams = new URLSearchParams({
          days,
          granularity,
          status: statusFilter,
          page: String(page),
          pageSize: "6",
        });

        const [careerRes, pipelineRes] = await Promise.all([
          fetch(`/api/analytics/career?${careerParams.toString()}`, { cache: "no-store" }),
          fetch(`/api/analytics/pipeline?${pipelineParams.toString()}`, { cache: "no-store" }),
        ]);

        const [careerJson, pipelineJson] = await Promise.all([
          careerRes.json(),
          pipelineRes.json(),
        ]);

        if (!active) return;

        if (!careerRes.ok || !pipelineRes.ok) {
          setError(
            careerJson.error ||
              pipelineJson.error ||
              "Unable to load analytics metrics."
          );
        } else {
          setError("");
          setCareerData(careerJson as CareerAnalyticsResponse);
          setPipelineData(pipelineJson as PipelineAnalyticsResponse);
        }
      } catch {
        if (active) setError("Network failure loading analytics metrics.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [days, granularity, statusFilter, selectedRole, page, reloadNonce]);

  const handleDaysChange = (next: "7" | "30" | "90" | "all") => {
    setLoading(true);
    setPage(1);
    setDays(next);
  };

  const handleGranularityChange = (next: "daily" | "weekly" | "monthly") => {
    setLoading(true);
    setGranularity(next);
  };

  const handleStatusChange = (next: string) => {
    setLoading(true);
    setPage(1);
    setStatusFilter(next);
  };

  const handleRoleChange = (nextRole: string) => {
    setLoading(true);
    setSelectedRole(nextRole);
  };

  const handlePageChange = (nextPage: number) => {
    setLoading(true);
    setPage(nextPage);
  };

  if (loading && !careerData && !pipelineData) {
    return (
      <div className="space-y-4" aria-label="Loading analytics dashboard">
        <div className="h-12 rounded-xl bg-card border border-border animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="h-64 rounded-2xl bg-card border border-border p-5 animate-pulse space-y-4"
            >
              <div className="h-4 w-48 bg-secondary rounded" />
              <div className="h-44 w-full bg-secondary/50 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !careerData || !pipelineData) {
    return (
      <div className="p-5 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-between gap-4 text-sm text-destructive">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error || "Analytics data unavailable."}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setReloadNonce((n) => n + 1);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-border text-foreground text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const pipelineExportUrl = `/api/analytics/export?scope=pipeline&days=${days}&status=${encodeURIComponent(
    statusFilter
  )}`;
  const careerExportUrl = `/api/analytics/export?scope=career&days=${days}`;

  return (
    <section aria-label="Career and Pipeline Analytics" className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <span>Career &amp; Pipeline Analytics</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Server-aggregated user-scoped metrics ({careerData.timezone}) &bull;{" "}
            {careerData.windowStartUtc
              ? `Since ${careerData.windowStartUtc.slice(0, 10)}`
              : "All-time records"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Tabs */}
          <div
            className="inline-flex rounded-xl bg-secondary/60 p-1 border border-border"
            role="tablist"
            aria-label="Analytics section view"
          >
            {(
              [
                { id: "all", label: "Combined" },
                { id: "career", label: "Career" },
                { id: "pipeline", label: "Pipeline" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={view === tab.id}
                onClick={() => setView(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  view === tab.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Date Range Filter */}
          <div
            className="inline-flex rounded-xl bg-secondary/60 p-1 border border-border"
            role="group"
            aria-label="Analytics date range"
          >
            {(["7", "30", "90", "all"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleDaysChange(opt)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  days === opt
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt === "all" ? "All" : `${opt}D`}
              </button>
            ))}
          </div>

          {/* Trend Granularity */}
          <select
            aria-label="Trend time grouping"
            value={granularity}
            onChange={(e) =>
              handleGranularityChange(e.target.value as "daily" | "weekly" | "monthly")
            }
            className="h-8 px-2.5 rounded-xl border border-input bg-card text-xs font-medium"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>

          {/* Pipeline Status Filter */}
          <select
            aria-label="Filter pipeline status"
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="h-8 px-2.5 rounded-xl border border-input bg-card text-xs font-medium"
          >
            {STATUS_FILTER_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st === "ALL" ? "All Statuses" : st}
              </option>
            ))}
          </select>

          {/* CSV Exports */}
          <a
            href={careerExportUrl}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-cyan-500" />
            <span>Career CSV</span>
          </a>
          <a
            href={pipelineExportUrl}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-emerald-500" />
            <span>Pipeline CSV</span>
          </a>
        </div>
      </div>

      {(view === "all" || view === "career") && (
        <CareerAnalyticsPanel data={careerData} onRoleChange={handleRoleChange} />
      )}

      {(view === "all" || view === "pipeline") && (
        <PipelineAnalyticsPanel data={pipelineData} onPageChange={handlePageChange} />
      )}
    </section>
  );
}
