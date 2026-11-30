"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { BarChart3, AlertCircle, RefreshCw, Compass, Briefcase, GraduationCap, Calendar } from "lucide-react";

interface DashboardAnalyticsPayload {
  rangeDays: number;
  windowStartUtc: string;
  timezone: string;
  stats: {
    totalApplications: number;
    roadmapCompletion: { completed: number; total: number; percentage: number };
  };
  charts: {
    applicationStatusSeries: Array<{ status: string; count: number }>;
    applicationsOverTime: Array<{ date: string; count: number }>;
    analysisScoreTrend: Array<{ date: string; score: number; type: string }>;
    interviewScoreTrend: Array<{ label: string; date: string; score: number }>;
  };
}

export default function DashboardAnalyticsCharts() {
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const [data, setData] = useState<DashboardAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/dashboard/stats?days=${days}`, { cache: "no-store" });
        const json = (await res.json()) as DashboardAnalyticsPayload & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Unable to load analytics metrics.");
        } else {
          setError("");
          setData(json);
        }
      } catch {
        if (active) setError("Network failure loading dashboard analytics.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [days, reloadNonce]);

  const handleRangeChange = (nextDays: "7" | "30" | "90") => {
    if (nextDays === days) return;
    setLoading(true);
    setDays(nextDays);
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" aria-label="Loading analytics charts">
        {[1, 2].map((idx) => (
          <div key={idx} className="h-72 rounded-2xl bg-card border border-border p-5 animate-pulse space-y-4">
            <div className="h-4 w-48 bg-secondary rounded" />
            <div className="h-48 w-full bg-secondary/50 rounded-xl" />
          </div>
        ))}
      </div>
    );
  }

  if (error || !data) {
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

  const hasApplications = data.charts.applicationStatusSeries.some((s) => s.count > 0);
  const hasAppsOverTime = data.charts.applicationsOverTime.length > 0;
  const hasAnalysisTrend = data.charts.analysisScoreTrend.length > 0;
  const hasInterviewTrend = data.charts.interviewScoreTrend.length > 0;
  const roadmap = data.stats.roadmapCompletion;

  return (
    <section aria-label="Workspace Career Analytics" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <span>Career &amp; Pipeline Analytics</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Real user-scoped database metrics &bull; Window: Last {data.rangeDays} days ({data.timezone}, since{" "}
            {data.windowStartUtc.slice(0, 10)})
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-secondary/60 p-1 border border-border" role="group" aria-label="Analytics time range">
          {(["7", "30", "90"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => handleRangeChange(opt)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                days === opt
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt}D
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Resume & Job Match Score Trend */}
        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div>
            <h3 className="text-sm font-bold">Resume ATS &amp; Job Match History</h3>
            <p className="text-[11px] text-muted-foreground">
              Unit: Heuristic/AI Score (0–100%) &bull; Source: Prisma <code>ResumeAnalysis</code>
            </p>
          </div>

          {!hasAnalysisTrend ? (
            <div className="h-52 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">
                No resume analyses or job matches recorded in the last {data.rangeDays} days.
              </p>
              <Link href="/dashboard/resume-analyzer" className="text-xs font-semibold text-primary hover:underline">
                Run Resume Scan →
              </Link>
            </div>
          ) : (
            <>
              <div className="h-52 w-full" aria-label="Line chart of resume and job match scores over time">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.charts.analysisScoreTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="score"
                      name="Score (%)"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <details className="text-[11px] text-muted-foreground">
                <summary className="cursor-pointer hover:text-foreground">View Accessible Data Table</summary>
                <table className="w-full mt-2 text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="py-1">Date</th>
                      <th className="py-1">Type</th>
                      <th className="py-1 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.charts.analysisScoreTrend.map((pt, idx) => (
                      <tr key={idx} className="border-b border-border/40">
                        <td className="py-1 font-mono">{pt.date}</td>
                        <td className="py-1">{pt.type}</td>
                        <td className="py-1 text-right font-mono">{pt.score}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </div>

        {/* Chart 2: Application CRM Status Distribution */}
        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-primary" />
              <span>Application Pipeline Distribution</span>
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Unit: Count of Applications &bull; Source: Prisma <code>JobApplication</code> ({data.stats.totalApplications} total)
            </p>
          </div>

          {!hasApplications ? (
            <div className="h-52 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">No tracked job applications stored yet.</p>
              <Link href="/dashboard/job-matcher" className="text-xs font-semibold text-primary hover:underline">
                Open Job Application CRM →
              </Link>
            </div>
          ) : (
            <>
              <div className="h-52 w-full" aria-label="Bar chart of job applications by pipeline status">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.applicationStatusSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="status" tick={{ fontSize: 9 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Applications" fill="#087f5b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <details className="text-[11px] text-muted-foreground">
                <summary className="cursor-pointer hover:text-foreground">View Accessible Data Table</summary>
                <table className="w-full mt-2 text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="py-1">Status</th>
                      <th className="py-1 text-right">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.charts.applicationStatusSeries.map((row) => (
                      <tr key={row.status} className="border-b border-border/40">
                        <td className="py-1">{row.status}</td>
                        <td className="py-1 text-right font-mono">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Applications Over Time + Interview Practice Scores + Learning Roadmap */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span>Applications Logged Over Time</span>
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Unit: Applications Created/Day &bull; Source: Prisma <code>JobApplication</code> (Last {data.rangeDays}D)
            </p>
          </div>
          {!hasAppsOverTime ? (
            <div className="h-44 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">No applications logged in the last {data.rangeDays} days.</p>
              <Link href="/dashboard/job-matcher" className="text-xs font-semibold text-primary hover:underline">
                Track First Application →
              </Link>
            </div>
          ) : (
            <div className="h-44 w-full" aria-label="Area chart of applications created over time">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.charts.applicationsOverTime} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="count" name="Applications" stroke="#10b981" fill="rgba(16,185,129,0.22)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <GraduationCap className="h-3.5 w-3.5 text-primary" />
              <span>Mock Interview Practice Scores</span>
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Unit: Advisory Rubric Estimate (0–100) &bull; Source: Prisma <code>InterviewAnswer</code> (Last {data.rangeDays}D)
            </p>
          </div>
          {!hasInterviewTrend ? (
            <div className="h-44 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">No evaluated interview answers in this window.</p>
              <Link href="/dashboard/interview-coach" className="text-xs font-semibold text-primary hover:underline">
                Practice Mock Interview →
              </Link>
            </div>
          ) : (
            <div className="h-44 w-full" aria-label="Bar chart of interview rubric scores">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.interviewScoreTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="score" name="Rubric Score" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-card border border-border flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 text-primary" />
              <span>Roadmap Milestone Completion</span>
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Source: Prisma <code>CareerMilestone</code> &bull; {roadmap.completed} of {roadmap.total} completed
            </p>
          </div>

          {roadmap.total === 0 ? (
            <div className="p-6 border border-dashed border-border rounded-xl text-center space-y-2">
              <p className="text-xs text-muted-foreground">No career roadmap milestones created yet.</p>
              <Link href="/dashboard/career-roadmap" className="text-xs font-semibold text-primary hover:underline">
                Generate Career Roadmap →
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span>Completion Progress</span>
                <span className="font-mono text-primary">{roadmap.percentage}%</span>
              </div>
              <div className="h-3 w-full rounded-full bg-secondary overflow-hidden" role="progressbar" aria-valuenow={roadmap.percentage} aria-valuemin={0} aria-valuemax={100}>
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${roadmap.percentage}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
