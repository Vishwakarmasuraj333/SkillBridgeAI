"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";
import { GitCompare, Radar as RadarIcon, AlertCircle } from "lucide-react";
import { ANALYTICS_TOOLTIP_STYLE } from "@/components/dashboard/analytics-types";
import type { PortfolioChartsPayload } from "./types";

const COMPARE_COLORS = ["#10b981", "#06b6d4", "#f59e0b", "#f97316", "#f43f5e"];

export function QualityComparisonPanel({
  charts,
  selectedCompareKeys,
  onToggleCompareKey,
}: {
  charts: PortfolioChartsPayload;
  selectedCompareKeys: string[];
  onToggleCompareKey: (key: string) => void;
}) {
  const allRepos = charts.chartB_qualityComparison.repositories;
  const assessedRepos = useMemo(() => allRepos.filter((r) => r.assessed), [allRepos]);

  const effectiveCompareKeys = useMemo(() => {
    if (selectedCompareKeys.length > 0) return selectedCompareKeys.slice(0, 5);
    return assessedRepos.slice(0, 3).map((r) => r.key);
  }, [selectedCompareKeys, assessedRepos]);

  const [radarKey, setRadarKey] = useState<string>("");
  const activeRadarKey =
    radarKey && allRepos.some((r) => r.key === radarKey)
      ? radarKey
      : assessedRepos[0]?.key || allRepos[0]?.key || "";

  const selectedCompareRepos = useMemo(
    () => allRepos.filter((r) => effectiveCompareKeys.includes(r.key)),
    [allRepos, effectiveCompareKeys]
  );

  const comparisonChartData = useMemo(() => {
    const dimensions = [
      { key: "documentation", label: "Documentation (22%)" },
      { key: "engineering", label: "Engineering & CI (25%)" },
      { key: "testing", label: "Testing Presence (20%)" },
      { key: "security", label: "Security Hygiene (23%)" },
      { key: "structure", label: "Structure (10%)" },
    ] as const;

    return dimensions.map((dim) => {
      const row: Record<string, string | number | null> = { dimension: dim.label };
      for (const repo of selectedCompareRepos) {
        row[repo.repo] = repo.assessed ? repo[dim.key] : null;
      }
      return row;
    });
  }, [selectedCompareRepos]);

  const radarRepo = allRepos.find((r) => r.key === activeRadarKey) || null;
  const radarData = useMemo(() => {
    if (!radarRepo || !radarRepo.assessed) return [];
    return [
      { axis: "Documentation", score: radarRepo.documentation ?? 0, fullMark: 100 },
      { axis: "Engineering", score: radarRepo.engineering ?? 0, fullMark: 100 },
      { axis: "Testing", score: radarRepo.testing ?? 0, fullMark: 100 },
      { axis: "Security", score: radarRepo.security ?? 0, fullMark: 100 },
      { axis: "Structure", score: radarRepo.structure ?? 0, fullMark: 100 },
    ];
  }, [radarRepo]);

  return (
    <div className="space-y-6">
      {/* Multi-repo picker */}
      <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Select Repositories to Compare (up to 5)</h3>
            <p className="text-[11px] text-muted-foreground">
              Comparable rubric version: v{charts.chartB_qualityComparison.rubricVersion}. Unassessed repositories appear as &ldquo;Unavailable&rdquo; rather than 0.
            </p>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            {effectiveCompareKeys.length} selected
          </span>
        </div>

        <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
          {allRepos.map((r) => {
            const active = effectiveCompareKeys.includes(r.key);
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => onToggleCompareKey(r.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-secondary/40 border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {r.repo}{" "}
                <span className="font-mono text-[10px] opacity-80">
                  {r.assessed && r.overallScore !== null ? `(${r.overallScore})` : "(Unassessed)"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CHART B: Repository Quality Comparison */}
        <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-cyan-500" />
              <span>Chart B — Repository Quality Comparison</span>
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Grouped horizontal comparison across the 5 rubric dimensions (0–100 scale).
            </p>
          </div>

          {selectedCompareRepos.length === 0 ||
          selectedCompareRepos.every((r) => !r.assessed) ? (
            <div className="h-64 flex flex-col items-center justify-center border border-dashed border-border rounded-xl p-4 text-xs text-muted-foreground text-center">
              No assessed repositories in the current comparison selection. Run Analyze on selected repositories to compare quality dimensions.
            </div>
          ) : (
            <div className="h-72 w-full" aria-label="Grouped horizontal bar chart comparing repository quality scores">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonChartData}
                  layout="vertical"
                  margin={{ top: 6, right: 18, left: 32, bottom: 6 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="dimension" width={135} tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={ANALYTICS_TOOLTIP_STYLE}
                    formatter={(val, name) => [
                      val === null || val === undefined ? "Unavailable" : `${val}/100`,
                      String(name),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  {selectedCompareRepos
                    .filter((r) => r.assessed)
                    .map((repo, idx) => (
                      <Bar
                        key={repo.key}
                        dataKey={repo.repo}
                        fill={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                        radius={[0, 4, 4, 0]}
                      />
                    ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Metadata & Unassessed Disclosure Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-1.5 pr-2">Repository</th>
                  <th className="py-1.5 px-2">Rubric</th>
                  <th className="py-1.5 px-2">Assessed At</th>
                  <th className="py-1.5 pl-2 text-right">Overall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {selectedCompareRepos.map((r) => (
                  <tr key={r.key}>
                    <td className="py-1.5 pr-2 font-semibold">{r.repo}</td>
                    <td className="py-1.5 px-2 font-mono">
                      {r.rubricVersion ? `v${r.rubricVersion}` : "Unavailable"}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-muted-foreground">
                      {r.scannedAt ? new Date(r.scannedAt).toLocaleString() : "Unavailable"}
                    </td>
                    <td className="py-1.5 pl-2 text-right font-mono font-bold">
                      {r.assessed && r.overallScore !== null ? `${r.overallScore}/100` : "Unavailable"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* CHART C: Engineering Profile Radar */}
        <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <RadarIcon className="h-4 w-4 text-emerald-500" />
                <span>Chart C — Engineering Profile Radar</span>
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Consistent 0–100 scale across all 5 weighted rubric dimensions.
              </p>
            </div>
            <select
              aria-label="Select repository for radar chart"
              value={activeRadarKey}
              onChange={(e) => setRadarKey(e.target.value)}
              className="h-8 px-2.5 rounded-xl border border-input bg-background text-xs font-medium max-w-[200px]"
            >
              {allRepos.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.repo} {r.assessed ? `(${r.overallScore}/100)` : "(Unassessed)"}
                </option>
              ))}
            </select>
          </div>

          {!radarRepo || !radarRepo.assessed ? (
            <div className="h-64 flex flex-col items-center justify-center border border-dashed border-border rounded-xl p-5 text-center space-y-2">
              <AlertCircle className="h-6 w-6 text-amber-500" />
              <p className="text-xs font-semibold text-foreground">
                Engineering Profile Unavailable
              </p>
              <p className="text-xs text-muted-foreground max-w-sm">
                {radarRepo
                  ? `"${radarRepo.repo}" has status ${radarRepo.scanStatus} and no valid rubric scores yet.`
                  : "Select or analyze a repository to view its 5-axis engineering profile."}
              </p>
            </div>
          ) : (
            <div className="h-72 w-full" aria-label={`Engineering profile radar chart for ${radarRepo.repo}`}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="74%" data={radarData}>
                  <PolarGrid stroke="rgba(148,163,184,0.28)" />
                  <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11 }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 9 }} />
                  <Tooltip
                    contentStyle={ANALYTICS_TOOLTIP_STYLE}
                    formatter={(val) => [`${val}/100`, radarRepo.repo]}
                  />
                  <Radar
                    name={radarRepo.repo}
                    dataKey="score"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.28}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="space-y-1.5">
            {charts.chartC_engineeringProfile.definitions.map((def) => (
              <div
                key={def.dimension}
                className="p-2 rounded-xl bg-secondary/35 border border-border/70 text-[11px]"
              >
                <span className="font-semibold text-foreground">
                  {def.label} ({def.weightPct}%):{" "}
                </span>
                <span className="text-muted-foreground">{def.description}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
