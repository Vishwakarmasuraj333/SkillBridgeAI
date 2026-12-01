"use client";

import Link from "next/link";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Briefcase, Calendar, Filter, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import {
  ANALYTICS_TOOLTIP_STYLE,
  type PipelineAnalyticsResponse,
} from "./analytics-types";

export function PipelineAnalyticsPanel({
  data,
  onPageChange,
}: {
  data: PipelineAnalyticsResponse;
  onPageChange: (nextPage: number) => void;
}) {
  const { summary, charts, recentApplications, pagination, canonicalStatusMapping } = data;
  const nonZeroDistribution = charts.statusDistribution.filter((s) => s.count > 0);
  const hasAnyApplications = summary.totalApplications > 0;
  const hasTimeSeries = charts.applicationsOverTime.length > 0;
  const outcomes = summary.interviewAndOfferOutcomes;

  return (
    <div className="space-y-6">
      {/* Section A: Canonical Stage Summary Strip */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
          {charts.statusDistribution.map((stage) => (
            <div
              key={stage.status}
              className="p-3 rounded-xl bg-card border border-border flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: stage.color }}
                />
                <span className="text-[10px] font-mono text-muted-foreground truncate">
                  {stage.status}
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground">{stage.count}</p>
              <p className="text-[10px] text-muted-foreground truncate" title={stage.label}>
                {stage.label}
              </p>
            </div>
          ))}
        </div>
        <details className="text-[11px] text-muted-foreground">
          <summary className="cursor-pointer hover:text-foreground">
            Canonical Status Mapping ({canonicalStatusMapping.length} statuses)
          </summary>
          <p className="mt-1">
            {canonicalStatusMapping.map((m) => `${m.status} → ${m.label}`).join(" • ")}
          </p>
        </details>
      </div>

      {/* Section B & C: Pipeline Funnel + Donut Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Filter className="h-4 w-4 text-teal-500" />
                <span>Application Pipeline Funnel</span>
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Cumulative stage progression across {summary.totalApplications} total records
              </p>
            </div>
            <Link
              href="/dashboard/job-matcher"
              className="text-[11px] font-semibold text-primary hover:underline shrink-0"
            >
              Manage CRM →
            </Link>
          </div>

          {!hasAnyApplications ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">
                No job applications recorded yet. Start tracking roles in Job Application CRM.
              </p>
              <Link
                href="/dashboard/job-matcher"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Open CRM →
              </Link>
            </div>
          ) : (
            <div className="h-56 w-full" aria-label="Horizontal funnel chart of application pipeline stages">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.funnelStages}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 24, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                  <YAxis
                    type="category"
                    dataKey="stage"
                    width={108}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="Applications" radius={[0, 5, 5, 0]}>
                    {charts.funnelStages.map((entry) => (
                      <Cell key={entry.stage} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Briefcase className="h-4 w-4 text-cyan-500" />
              <span>Application Status Distribution</span>
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Percentage breakdown of current application statuses
            </p>
          </div>

          {!hasAnyApplications ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4">
              <p className="text-xs text-muted-foreground">
                Status donut chart populates once applications are saved.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div className="h-52 w-full" aria-label="Donut chart of application status distribution">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroDistribution}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {nonZeroDistribution.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={ANALYTICS_TOOLTIP_STYLE}
                      formatter={(val, name) => [`${val} applications`, String(name)]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {charts.statusDistribution.map((s) => (
                  <div
                    key={s.status}
                    className="flex items-center justify-between text-xs px-2 py-1 rounded-lg bg-secondary/40"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate">{s.label}</span>
                    </span>
                    <span className="font-mono text-[11px] shrink-0">
                      {s.count} ({s.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section D & E: Applications Over Time + Conversion Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-emerald-500" />
              <span>Application Activity Over Time ({data.granularity})</span>
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Filtered records matching current window &amp; status filter ({summary.filteredCount} matching)
            </p>
          </div>

          {!hasTimeSeries ? (
            <div className="h-52 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4">
              <p className="text-xs text-muted-foreground">
                No applications matched the selected date window and status filter.
              </p>
            </div>
          ) : (
            <div className="h-52 w-full" aria-label="Area chart of applications created over time">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={charts.applicationsOverTime}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Applications"
                    stroke="#14b8a6"
                    strokeWidth={2.2}
                    fill="rgba(20, 184, 166, 0.18)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Conversion Analytics + Interview & Offer Outcomes */}
        <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
          <div>
            <h3 className="text-sm font-bold">Stage Conversion Analytics</h3>
            <p className="text-[11px] text-muted-foreground">
              Zero denominators explicitly report N/A instead of dividing by zero
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {charts.conversions.map((conv) => (
              <div
                key={conv.id}
                className="p-3 rounded-xl bg-secondary/40 border border-border space-y-1"
                title={conv.formula}
              >
                <p className="text-[11px] font-semibold text-foreground">{conv.label}</p>
                <p className="text-lg font-bold font-mono text-primary">
                  {conv.rate !== null ? `${conv.rate}%` : "N/A"}
                </p>
                <p className="text-[10px] font-mono text-muted-foreground">
                  {conv.numerator}/{conv.denominator} &bull; {conv.formula}
                </p>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-xl bg-secondary/25 border border-border space-y-2">
            <p className="text-xs font-bold">Interview &amp; Offer Outcomes</p>
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span>Active Interviews: <strong className="text-amber-500">{outcomes.activeInterviews}</strong></span>
              <span>Offers: <strong className="text-emerald-500">{outcomes.offersPending}</strong></span>
              <span>Hired: <strong className="text-emerald-600">{outcomes.hiredCount}</strong></span>
              <span>Upcoming Deadlines: <strong className="text-cyan-500">{outcomes.upcomingDeadlinesCount}</strong></span>
            </div>
          </div>
        </div>
      </div>

      {/* Section G: Paginated Recent Application Activity Table */}
      <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Recent Application Activity</h3>
            <p className="text-[11px] text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} matching record(s))
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-background text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-background text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {recentApplications.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-border rounded-xl text-xs text-muted-foreground">
            No applications match your active filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Company</th>
                  <th className="py-2 px-3">Role</th>
                  <th className="py-2 px-3">Updated</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Next Action</th>
                  <th className="py-2 pl-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {recentApplications.map((app) => (
                  <tr key={app.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="py-2.5 pr-3 font-semibold">{app.company}</td>
                    <td className="py-2.5 px-3">{app.roleTitle}</td>
                    <td className="py-2.5 px-3 font-mono text-muted-foreground">
                      {app.updatedAt.slice(0, 10)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-md border border-border bg-secondary/60 text-[10px] font-bold">
                        {app.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground">{app.nextAction}</td>
                    <td className="py-2.5 pl-3 text-right">
                      <Link
                        href="/dashboard/job-matcher"
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
