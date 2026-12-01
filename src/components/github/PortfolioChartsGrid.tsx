"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
  Treemap,
  Legend,
} from "recharts";
import {
  Code2,
  Activity,
  HardDrive,
  ShieldAlert,
  FlaskConical,
  HeartPulse,
  Info,
} from "lucide-react";
import { ANALYTICS_TOOLTIP_STYLE } from "@/components/dashboard/analytics-types";
import type { CanonicalFindingSeverity, PortfolioChartsPayload } from "./types";

interface Props {
  charts: PortfolioChartsPayload;
  activityGranularity: "daily" | "weekly";
  onGranularityChange: (g: "daily" | "weekly") => void;
  onFilterByLanguage: (lang: string) => void;
  onFilterBySeverity: (sev: CanonicalFindingSeverity) => void;
  onFilterByScoreBand: (min: number, max: number) => void;
  onOpenRepo: (ownerRepoKey: string, scanId: string | null) => void;
}

export function PortfolioChartsGrid({
  charts,
  activityGranularity,
  onGranularityChange,
  onFilterByLanguage,
  onFilterBySeverity,
  onFilterByScoreBand,
  onOpenRepo,
}: Props) {
  const [langMode, setLangMode] = useState<"primary" | "bytes">("primary");
  const [footprintMode, setFootprintMode] = useState<"size" | "language">("size");
  const [findingsView, setFindingsView] = useState<"donut" | "stacked">("donut");

  const activeLangData =
    langMode === "primary"
      ? charts.chartA_languages.byPrimaryLanguage.map((item) => ({
          name: item.language,
          value: item.count,
          pct: item.percentage,
          color: item.color,
        }))
      : charts.chartA_languages.byCodeBytes.map((item) => ({
          name: item.language,
          value: item.bytes,
          pct: item.percentage,
          color: item.color,
        }));

  const activeFindingsTotals = charts.chartF_findingsSeverity.totals.filter(
    (t) => t.count > 0
  );

  const treemapData =
    footprintMode === "size"
      ? charts.chartE_footprint.bySizeKb.map((item) => ({
          name: item.name,
          size: item.sizeKb,
          fullName: item.fullName,
          language: item.language,
          fill: item.color,
          scanId: item.scanId,
        }))
      : charts.chartE_footprint.byLanguageCount.map((item) => ({
          name: item.name,
          size: item.count,
          fullName: `${item.name} (${item.count} repos)`,
          language: item.name,
          fill: item.color,
          scanId: null,
        }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* CHART A: Programming Language Distribution */}
      <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Code2 className="h-4 w-4 text-cyan-500" />
              <span>Chart A — Programming Language Distribution</span>
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Click any slice to filter the repository inventory by language.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-secondary/60 p-1 border border-border text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setLangMode("primary")}
              className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                langMode === "primary" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Primary Language
            </button>
            <button
              type="button"
              onClick={() => setLangMode("bytes")}
              className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                langMode === "bytes" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Code Bytes ({charts.chartA_languages.scannedReposWithBytes} scanned)
            </button>
          </div>
        </div>

        {activeLangData.length === 0 ? (
          <div className="h-56 flex items-center justify-center border border-dashed border-border rounded-xl p-4 text-xs text-muted-foreground text-center">
            {langMode === "bytes"
              ? "Run repository scans to collect full multi-language byte breakdowns."
              : "No language metadata discovered yet."}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4 items-center">
            <div className="h-56 w-full" aria-label="Programming language distribution donut chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={activeLangData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={2}
                    onClick={(entry) => {
                      if (entry?.name) onFilterByLanguage(String(entry.name));
                    }}
                    className="cursor-pointer"
                  >
                    {activeLangData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={ANALYTICS_TOOLTIP_STYLE}
                    formatter={(val, name, item) => [
                      langMode === "primary"
                        ? `${val} repo(s) (${item?.payload?.pct ?? 0}%)`
                        : `${Number(val).toLocaleString()} bytes (${item?.payload?.pct ?? 0}%)`,
                      String(name),
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {activeLangData.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => onFilterByLanguage(item.name)}
                  className="w-full flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-secondary/40 hover:bg-secondary cursor-pointer transition-colors"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="font-mono text-[11px] shrink-0">
                    {langMode === "primary"
                      ? `${item.value} (${item.pct}%)`
                      : `${item.pct}%`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-cyan-500" />
          <span>{charts.chartA_languages.note}</span>
        </p>

        <details className="text-[11px] text-muted-foreground">
          <summary className="cursor-pointer hover:text-foreground">View Accessible Language Table</summary>
          <table className="w-full mt-2 text-left border-collapse">
            <thead>
              <tr className="border-b border-border">
                <th className="py-1">Language</th>
                <th className="py-1 text-right">{langMode === "primary" ? "Repos" : "Bytes"}</th>
                <th className="py-1 text-right">Share</th>
              </tr>
            </thead>
            <tbody>
              {activeLangData.map((r) => (
                <tr key={r.name} className="border-b border-border/40">
                  <td className="py-1">{r.name}</td>
                  <td className="py-1 text-right font-mono">{r.value.toLocaleString()}</td>
                  <td className="py-1 text-right font-mono">{r.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>

      {/* CHART D: Development Activity Timeline */}
      <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-500" />
              <span>Chart D — Development Activity Timeline</span>
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {charts.chartD_activityTimeline.periodLabel} &bull; Timezone:{" "}
              {charts.chartD_activityTimeline.timezone} &bull;{" "}
              {charts.chartD_activityTimeline.totalCommitsInWindow} commits observed
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-secondary/60 p-1 border border-border text-[11px] font-semibold">
            {(["daily", "weekly"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onGranularityChange(g)}
                className={`px-2.5 py-1 rounded-lg capitalize cursor-pointer ${
                  activityGranularity === g
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {charts.chartD_activityTimeline.historyAvailableRepos === 0 ||
        charts.chartD_activityTimeline.series.length === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center border border-dashed border-border rounded-xl p-4 text-xs text-muted-foreground text-center space-y-1.5">
            <p className="font-semibold text-foreground">Commit History Unavailable in Current View</p>
            <p>
              Analyze repositories to fetch real commit timestamps from the GitHub Commits API. Missing history is never plotted as zero activity.
            </p>
          </div>
        ) : (
          <div className="h-56 w-full" aria-label="Development commit activity area chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={charts.chartD_activityTimeline.series}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="commits"
                  name="Commits (UTC)"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="rgba(16, 185, 129, 0.2)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-500" />
          <span>{charts.chartD_activityTimeline.note}</span>
        </p>

        {charts.chartD_activityTimeline.series.length > 0 && (
          <details className="text-[11px] text-muted-foreground">
            <summary className="cursor-pointer hover:text-foreground">View Accessible Activity Table</summary>
            <table className="w-full mt-2 text-left border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-1">Period ({charts.chartD_activityTimeline.timezone})</th>
                  <th className="py-1 text-right">Commits</th>
                </tr>
              </thead>
              <tbody>
                {charts.chartD_activityTimeline.series.map((s) => (
                  <tr key={s.date} className="border-b border-border/40">
                    <td className="py-1 font-mono">{s.date}</td>
                    <td className="py-1 text-right font-mono">{s.commits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </div>

      {/* CHART E: Repository Footprint (Treemap) */}
      <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-orange-500" />
              <span>Chart E — Repository Footprint</span>
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Compare relative repository footprint by GitHub size (KB) or language count.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-secondary/60 p-1 border border-border text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setFootprintMode("size")}
              className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                footprintMode === "size" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Repo Size (KB)
            </button>
            <button
              type="button"
              onClick={() => setFootprintMode("language")}
              className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                footprintMode === "language" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Count by Language
            </button>
          </div>
        </div>

        {treemapData.length === 0 ? (
          <div className="h-56 flex items-center justify-center border border-dashed border-border rounded-xl p-4 text-xs text-muted-foreground">
            No reliable size data available for discovered repositories.
          </div>
        ) : (
          <div className="h-56 w-full" aria-label="Repository footprint treemap">
            <ResponsiveContainer width="100%" height="100%">
              <Treemap
                data={treemapData}
                dataKey="size"
                nameKey="name"
                stroke="var(--background)"
                onClick={(node) => {
                  const full = (node as { fullName?: string; scanId?: string | null })?.fullName;
                  const scanId = (node as { scanId?: string | null })?.scanId ?? null;
                  if (footprintMode === "size" && full) {
                    onOpenRepo(full.toLowerCase(), scanId);
                  } else if (footprintMode === "language" && node?.name) {
                    onFilterByLanguage(String(node.name));
                  }
                }}
              >
                <Tooltip
                  contentStyle={ANALYTICS_TOOLTIP_STYLE}
                  formatter={(val, _name, item) => [
                    footprintMode === "size"
                      ? `${Number(val).toLocaleString()} KB (${item?.payload?.language || ""})`
                      : `${val} repo(s)`,
                    item?.payload?.fullName || item?.payload?.name || "",
                  ]}
                />
              </Treemap>
            </ResponsiveContainer>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-orange-500" />
          <span>{charts.chartE_footprint.sizeUnitNote}</span>
        </p>

        <details className="text-[11px] text-muted-foreground">
          <summary className="cursor-pointer hover:text-foreground">View Accessible Footprint Table</summary>
          <table className="w-full mt-2 text-left border-collapse">
            <thead>
              <tr className="border-b border-border">
                <th className="py-1">Item</th>
                <th className="py-1 text-right">{footprintMode === "size" ? "Size (KB)" : "Repos"}</th>
              </tr>
            </thead>
            <tbody>
              {treemapData.map((t) => (
                <tr key={t.name} className="border-b border-border/40">
                  <td className="py-1">{t.fullName}</td>
                  <td className="py-1 text-right font-mono">{t.size.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>

      {/* CHART F: Findings Severity */}
      <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-500" />
              <span>Chart F — Findings Severity Breakdown</span>
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Click any severity to filter repositories with active findings.
              {charts.chartF_findingsSeverity.falsePositiveCount > 0 &&
                ` (${charts.chartF_findingsSeverity.falsePositiveCount} false positive(s) excluded)`}
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-secondary/60 p-1 border border-border text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setFindingsView("donut")}
              className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                findingsView === "donut" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Totals Donut
            </button>
            <button
              type="button"
              onClick={() => setFindingsView("stacked")}
              className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                findingsView === "stacked" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              By Repository
            </button>
          </div>
        </div>

        {activeFindingsTotals.length === 0 ? (
          <div className="h-56 flex items-center justify-center border border-dashed border-border rounded-xl p-4 text-xs text-muted-foreground text-center">
            No completed repository scans with findings yet. Run Analyze on one or more repositories.
          </div>
        ) : findingsView === "donut" ? (
          <div className="grid sm:grid-cols-2 gap-4 items-center">
            <div className="h-56 w-full" aria-label="Findings severity donut chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={activeFindingsTotals}
                    dataKey="count"
                    nameKey="severity"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={2}
                    onClick={(entry) => {
                      const sev =
                        entry?.name ||
                        (entry as { payload?: { severity?: string } })?.payload?.severity;
                      if (sev) {
                        onFilterBySeverity(sev as CanonicalFindingSeverity);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    {activeFindingsTotals.map((entry) => (
                      <Cell key={entry.severity} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5">
              {charts.chartF_findingsSeverity.totals.map((t) => (
                <button
                  key={t.severity}
                  type="button"
                  onClick={() => onFilterBySeverity(t.severity)}
                  className="w-full flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-secondary/40 hover:bg-secondary cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <span className="font-semibold">{t.severity}</span>
                  </span>
                  <span className="font-mono">{t.count}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="h-56 w-full" aria-label="Findings by repository stacked bar chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.chartF_findingsSeverity.byRepository.slice(0, 10)}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="repo" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: "10px" }} />
                <Bar dataKey="CRITICAL" stackId="sev" fill="#ef4444" />
                <Bar dataKey="HIGH" stackId="sev" fill="#f97316" />
                <Bar dataKey="MEDIUM" stackId="sev" fill="#f59e0b" />
                <Bar dataKey="LOW" stackId="sev" fill="#06b6d4" />
                <Bar dataKey="INFO" stackId="sev" fill="#64748b" />
                <Bar dataKey="POSITIVE" stackId="sev" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-500" />
          <span>{charts.chartF_findingsSeverity.disclaimer}</span>
        </p>
      </div>

      {/* CHART G: Testing & CI Coverage */}
      <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-cyan-500" />
            <span>Chart G — Testing &amp; CI Presence</span>
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Distinguishes detected test/CI files from verified GitHub Actions pass runs.
          </p>
        </div>

        {charts.chartG_testingAndCi.repositories.length === 0 ? (
          <div className="h-56 flex items-center justify-center border border-dashed border-border rounded-xl p-4 text-xs text-muted-foreground text-center">
            Run repository scans to inspect test files, workflow configs, and Actions run status.
          </div>
        ) : (
          <div className="h-56 w-full" aria-label="Testing and CI grouped bar chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.chartG_testingAndCi.repositories.slice(0, 8)}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="repo" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: "10px" }} />
                <Bar dataKey="testFilesDetected" name="Test Files Detected" fill="#06b6d4" radius={[3, 3, 0, 0]} />
                <Bar dataKey="ciWorkflowsDetected" name="CI Workflows" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="verifiedPassedRuns" name="Verified CI Pass (0/1)" fill="#10b981" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-cyan-500" />
          <span>{charts.chartG_testingAndCi.disclaimer}</span>
        </p>
      </div>

      {/* CHART H: Repository Health Distribution */}
      <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-emerald-500" />
            <span>Chart H — Repository Health Distribution</span>
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Eligible completed scans: {charts.chartH_healthDistribution.eligibleCount} &bull; Unscanned:{" "}
            {charts.chartH_healthDistribution.unscannedCount} &bull; Failed/Skipped:{" "}
            {charts.chartH_healthDistribution.failedOrSkippedCount}
          </p>
        </div>

        {charts.chartH_healthDistribution.eligibleCount === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center border border-dashed border-border rounded-xl p-4 text-xs text-muted-foreground text-center space-y-1">
            <p className="font-semibold text-foreground">No Completed Scans Scored Yet</p>
            <p>
              {charts.chartH_healthDistribution.unscannedCount} unscanned repository(s) are tracked separately and never plotted as score 0.
            </p>
          </div>
        ) : (
          <div className="h-56 w-full" aria-label="Repository health score bands bar chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.chartH_healthDistribution.bands}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                <Bar
                  dataKey="count"
                  name="Repositories"
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const b = entry as unknown as { min?: number; max?: number };
                    if (typeof b.min === "number" && typeof b.max === "number") {
                      onFilterByScoreBand(b.min, b.max);
                    }
                  }}
                >
                  {charts.chartH_healthDistribution.bands.map((b) => (
                    <Cell key={b.bandId} fill={b.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {charts.chartH_healthDistribution.bands.map((b) => (
            <button
              key={b.bandId}
              type="button"
              onClick={() => onFilterByScoreBand(b.min, b.max)}
              className="p-2 rounded-xl bg-secondary/40 hover:bg-secondary border border-border text-left cursor-pointer"
            >
              <p className="text-[10px] font-mono text-muted-foreground">
                Band {b.min}–{b.max}
              </p>
              <p className="text-sm font-bold" style={{ color: b.color }}>
                {b.count} repo(s)
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
