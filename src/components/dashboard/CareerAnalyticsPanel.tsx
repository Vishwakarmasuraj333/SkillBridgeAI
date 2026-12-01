"use client";

import Link from "next/link";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Award, Compass, Activity, GitCompare, Wrench } from "lucide-react";
import {
  ANALYTICS_TOOLTIP_STYLE,
  type CareerAnalyticsResponse,
} from "./analytics-types";

export function CareerAnalyticsPanel({
  data,
  onRoleChange,
}: {
  data: CareerAnalyticsResponse;
  onRoleChange: (nextRole: string) => void;
}) {
  const { overview, charts, recentActivity } = data;
  const hasTrends =
    charts.assessmentTrends.length > 0 || charts.interviewScoreTrend.length > 0;
  const hasSkillEvidence = charts.skillProficiency.some((s) => s.verified);
  const hasGapComparisons = charts.skillsGapComparisons.length > 0;

  // Combine assessment + interview score series into unified timeline rows cleanly
  const combinedTrendRows = [
    ...charts.assessmentTrends.map((item) => ({
      date: item.date,
      atsOrMatchScore: item.score,
      interviewScore: null as number | null,
      sourceLabel: item.type,
    })),
    ...charts.interviewScoreTrend.map((item) => ({
      date: item.date,
      atsOrMatchScore: null as number | null,
      interviewScore: item.score,
      sourceLabel: `Interview ${item.label}`,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const gapChartData = charts.skillsGapComparisons.slice(0, 5).map((item) => ({
    label:
      item.jobTitle.length > 18 ? `${item.jobTitle.slice(0, 18)}…` : item.jobTitle,
    fullTitle: item.company ? `${item.jobTitle} (${item.company})` : item.jobTitle,
    Matched: item.matchedCount,
    Partial: item.partialCount,
    Missing: item.missingCount,
    analysisId: item.analysisId,
  }));

  return (
    <div className="space-y-6">
      {/* Section A: Career Overview KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">
            Completed Analyses
          </p>
          <p className="mt-1 text-xl font-bold text-foreground">
            {overview.totalCompletedAnalyses}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {overview.latestAnalysis
              ? `Latest: ${overview.latestAnalysis.score}% (${overview.latestAnalysis.type})`
              : "No assessments yet"}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">
            Career Readiness
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-500">
            {overview.readiness.score !== null
              ? `${overview.readiness.score}/100`
              : "N/A"}
          </p>
          <p
            className="text-[10px] text-muted-foreground mt-0.5 truncate"
            title={overview.readiness.formula}
          >
            {overview.readiness.componentsUsed.length > 0
              ? `${overview.readiness.componentsUsed.length} verified signals`
              : "Awaiting records"}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">
            Benchmark Coverage
          </p>
          <p className="mt-1 text-xl font-bold text-teal-500">
            {overview.skillCoveragePct !== null
              ? `${overview.skillCoveragePct}%`
              : "N/A"}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {overview.verifiedSkillCount}/{overview.totalBenchmarkSkills} verified skills
          </p>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">
            Resume ATS Avg
          </p>
          <p className="mt-1 text-xl font-bold text-cyan-500">
            {overview.resumeAtsAvg !== null ? `${overview.resumeAtsAvg}%` : "—"}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {overview.totalResumes} saved resume(s)
          </p>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">
            Mock Interviews
          </p>
          <p className="mt-1 text-xl font-bold text-amber-500">
            {overview.totalInterviewSessions}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {overview.interviewRubricAvg !== null
              ? `Avg rubric: ${overview.interviewRubricAvg}/100`
              : "No scored answers"}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[11px] font-medium text-muted-foreground">
            Roadmap Progress
          </p>
          <p className="mt-1 text-xl font-bold text-foreground">
            {overview.roadmapCompletion.total > 0
              ? `${overview.roadmapCompletion.percentage}%`
              : "—"}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {overview.roadmapCompletion.completed}/{overview.roadmapCompletion.total} milestones
          </p>
        </div>
      </div>

      {/* Documented Career Readiness Formula Note */}
      <div className="px-4 py-2.5 rounded-xl bg-secondary/40 border border-border text-[11px] text-muted-foreground flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-foreground">Readiness Formula:</strong>{" "}
          {overview.readiness.formula}
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor="career-benchmark-role" className="font-semibold text-foreground">
            Benchmark Role:
          </label>
          <select
            id="career-benchmark-role"
            value={data.role}
            onChange={(e) => onRoleChange(e.target.value)}
            className="h-8 px-2.5 rounded-lg border border-input bg-background text-xs text-foreground"
          >
            {data.availableRoles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 1: Assessment Trends Line Chart + Skill Proficiency Horizontal Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Award className="h-4 w-4 text-cyan-500" />
                <span>Career Assessment Trends</span>
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Scale: 0–100 (Heuristic/AI % &amp; Interview Rubric Score) &bull; Filtered window
              </p>
            </div>
            <Link
              href="/dashboard/resume-analyzer"
              className="text-[11px] font-semibold text-primary hover:underline shrink-0"
            >
              Run Scan →
            </Link>
          </div>

          {!hasTrends ? (
            <div className="h-60 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">
                No resume analyses, job matches, or evaluated interview answers in this date window.
              </p>
              <Link
                href="/dashboard/resume-analyzer"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Analyze Resume →
              </Link>
            </div>
          ) : (
            <>
              <div className="h-60 w-full" aria-label="Line chart of career assessment scores over time">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={combinedTrendRows}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Line
                      type="monotone"
                      dataKey="atsOrMatchScore"
                      name="Resume ATS / Match (%)"
                      stroke="#06b6d4"
                      strokeWidth={2.2}
                      connectNulls
                      dot={{ r: 3.5, fill: "#06b6d4" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="interviewScore"
                      name="Interview Rubric (0-100)"
                      stroke="#f59e0b"
                      strokeWidth={2.2}
                      connectNulls
                      dot={{ r: 3.5, fill: "#f59e0b" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <details className="text-[11px] text-muted-foreground">
                <summary className="cursor-pointer hover:text-foreground">
                  View Accessible Assessment Table
                </summary>
                <table className="w-full mt-2 text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="py-1">Date</th>
                      <th className="py-1">Metric Source</th>
                      <th className="py-1 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combinedTrendRows.map((row, idx) => (
                      <tr key={idx} className="border-b border-border/40">
                        <td className="py-1 font-mono">{row.date}</td>
                        <td className="py-1">{row.sourceLabel}</td>
                        <td className="py-1 text-right font-mono">
                          {row.atsOrMatchScore ?? row.interviewScore}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </div>

        {/* Horizontal Bar Chart: Skill Proficiency (Measured Artifact Evidence vs Unverified) */}
        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Wrench className="h-4 w-4 text-emerald-500" />
                <span>Skill Evidence Benchmark ({data.role})</span>
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Measured artifact count (Resume + AI Scan + GitHub); unverified = 0 citations (never fabricated)
              </p>
            </div>
            <Link
              href="/dashboard/skill-assessment"
              className="text-[11px] font-semibold text-primary hover:underline shrink-0"
            >
              Details →
            </Link>
          </div>

          {!hasSkillEvidence ? (
            <div className="h-60 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">
                Upload a resume or scan a GitHub repository to measure evidence against {data.role} skills.
              </p>
              <Link
                href="/dashboard/resume-upload"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Upload Resume →
              </Link>
            </div>
          ) : (
            <>
              <div className="h-64 w-full" aria-label="Horizontal bar chart of verified skill evidence counts">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={charts.skillProficiency}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 28, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                    <YAxis
                      type="category"
                      dataKey="skill"
                      width={110}
                      tick={{ fontSize: 10 }}
                    />
                    <Tooltip
                      contentStyle={ANALYTICS_TOOLTIP_STYLE}
                      formatter={(value) => [`${value} source(s)`, "Artifact Evidence"]}
                    />
                    <Bar dataKey="evidenceCount" name="Evidence Sources" radius={[0, 4, 4, 0]}>
                      {charts.skillProficiency.map((item) => (
                        <Cell
                          key={item.skill}
                          fill={item.verified ? "#10b981" : "#64748b"}
                          fillOpacity={item.verified ? 0.92 : 0.35}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <details className="text-[11px] text-muted-foreground">
                <summary className="cursor-pointer hover:text-foreground">
                  View Verified vs Missing Skill Sources
                </summary>
                <table className="w-full mt-2 text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="py-1">Skill</th>
                      <th className="py-1">Status</th>
                      <th className="py-1">Sources</th>
                    </tr>
                  </thead>
                  <tbody>
                    {charts.skillProficiency.map((item) => (
                      <tr key={item.skill} className="border-b border-border/40">
                        <td className="py-1 font-medium">{item.skill}</td>
                        <td className="py-1">
                          {item.verified ? "Artifact-Verified" : "Unverified (0)"}
                        </td>
                        <td className="py-1">{item.sources.join(", ") || "None"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Skills Gap Analysis + Career Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <GitCompare className="h-4 w-4 text-teal-500" />
                <span>Skills Gap Analysis (Job Match Records)</span>
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Compares matched skills, partial/recommended keywords, and missing requirements
              </p>
            </div>
            <Link
              href="/dashboard/job-matcher"
              className="text-[11px] font-semibold text-primary hover:underline shrink-0"
            >
              Match JD →
            </Link>
          </div>

          {!hasGapComparisons ? (
            <div className="h-52 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">
                No resume-vs-job comparison records found yet. Paste a target job description to analyze skill gaps.
              </p>
              <Link
                href="/dashboard/job-matcher"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Open Job Matcher →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-48 w-full" aria-label="Stacked bar chart of matched, partial, and missing skills by job description">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={gapChartData}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="Matched" stackId="gap" fill="#10b981" />
                    <Bar dataKey="Partial" stackId="gap" fill="#f59e0b" />
                    <Bar dataKey="Missing" stackId="gap" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {charts.skillsGapComparisons.slice(0, 2).map((jm) => (
                  <div
                    key={jm.analysisId}
                    className="p-2.5 rounded-xl bg-secondary/40 border border-border flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {jm.jobTitle}
                        {jm.company ? ` — ${jm.company}` : ""}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        Matched: {jm.matchedCount} &bull; Partial: {jm.partialCount} &bull; Missing:{" "}
                        {jm.missingCount}
                      </p>
                    </div>
                    <Link
                      href="/dashboard/job-matcher"
                      className="text-[11px] font-semibold text-primary hover:underline shrink-0"
                    >
                      {jm.matchPercentage !== null ? `${jm.matchPercentage}% View` : "View"}
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-amber-500" />
                <span>Career Activity Log</span>
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Source: Prisma <code>ActivityLog</code> &bull; Real workspace events
              </p>
            </div>
            <Link
              href="/dashboard/history"
              className="text-[11px] font-semibold text-primary hover:underline shrink-0"
            >
              All History →
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <div className="h-52 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
              <p className="text-xs text-muted-foreground">
                No career activities logged during this date window.
              </p>
              <Link
                href="/dashboard/career-roadmap"
                className="text-xs font-semibold text-primary hover:underline"
              >
                <Compass className="inline h-3.5 w-3.5 mr-1" />
                Explore Career Roadmap →
              </Link>
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {recentActivity.map((act) => (
                <div
                  key={act.id}
                  className="p-2.5 rounded-xl bg-secondary/35 border border-border/70 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">{act.message}</p>
                    <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
                      {act.action}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                    {act.createdAt.slice(0, 10)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Section D: Persisted Career Intelligence & Roadmap Execution Charts */}
      {data.careerIntelligence && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Skill Assessments & Learning Hours</h3>
                <p className="text-[11px] text-muted-foreground">
                  Real persisted quiz scores and logged weekly roadmap hours (empty when unrecorded)
                </p>
              </div>
              <Link
                href="/dashboard/skill-assessment"
                className="text-[11px] font-semibold text-primary hover:underline shrink-0"
              >
                Assessments →
              </Link>
            </div>

            {data.careerIntelligence.skillAssessmentTrend.length === 0 &&
            data.careerIntelligence.weeklyLearningActivity.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
                <p className="text-xs text-muted-foreground">
                  Complete a skill assessment or log roadmap task hours to visualize score trends and learning activity.
                </p>
                <Link
                  href="/dashboard/skill-assessment"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Take First Assessment →
                </Link>
              </div>
            ) : (
              <div className="h-56 w-full" aria-label="Bar chart of skill assessment scores">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={
                      data.careerIntelligence.skillAssessmentTrend.length > 0
                        ? data.careerIntelligence.skillAssessmentTrend.map((s) => ({
                            label: `${s.skillSlug} (${s.date.slice(5)})`,
                            value: s.scorePct,
                          }))
                        : data.careerIntelligence.weeklyLearningActivity.map((w) => ({
                            label: w.weekStart,
                            value: w.hours,
                          }))
                    }
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                    <Bar
                      dataKey="value"
                      name={
                        data.careerIntelligence.skillAssessmentTrend.length > 0
                          ? "Score (%)"
                          : "Logged Hours"
                      }
                      fill="#14b8a6"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Roadmap Task Execution & Growth</h3>
                <p className="text-[11px] text-muted-foreground">
                  Persisted task status counts and repeat assessment before/after score deltas
                </p>
              </div>
              <Link
                href="/dashboard/career-roadmap"
                className="text-[11px] font-semibold text-primary hover:underline shrink-0"
              >
                Roadmaps →
              </Link>
            </div>

            {data.careerIntelligence.taskStatusDistribution.every((t) => t.count === 0) ? (
              <div className="h-48 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl p-4 space-y-2">
                <p className="text-xs text-muted-foreground">
                  No roadmap tasks created yet. Generate a roadmap to track task completion and hours.
                </p>
                <Link
                  href="/dashboard/career-roadmap"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Create Career Roadmap →
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="h-44 w-full" aria-label="Task status distribution bar chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.careerIntelligence.taskStatusDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                      <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                      <Tooltip contentStyle={ANALYTICS_TOOLTIP_STYLE} />
                      <Bar dataKey="count" name="Tasks" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {data.careerIntelligence.beforeAfterSkills.length > 0 && (
                  <div className="border-t border-border pt-2 space-y-1 text-xs">
                    <p className="font-semibold text-[11px] text-muted-foreground uppercase">
                      Comparable Re-Assessment Progress
                    </p>
                    {data.careerIntelligence.beforeAfterSkills.map((item) => (
                      <div key={item.skillSlug} className="flex justify-between">
                        <span>{item.skillSlug} ({item.attempts} attempts)</span>
                        <span className="font-mono font-semibold text-emerald-600">
                          {item.initialScore}% → {item.latestScore}% ({item.delta >= 0 ? `+${item.delta}` : item.delta}%)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
