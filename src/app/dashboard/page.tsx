import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  FileText,
  Award,
  GraduationCap,
  FileCode,
  ArrowRight,
  TrendingUp,
  Clock,
  Cpu,
  GitBranch,
  FlaskConical,
  Compass,
} from "lucide-react";
import DashboardAnalyticsSection from "@/components/dashboard/DashboardAnalyticsSection";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function DashboardOverview() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) redirect("/login");

  const decoded = verifyToken(token);
  if (!decoded) redirect("/login");

  const userId = decoded.userId;

  const [
    totalResumes,
    totalInterviews,
    totalCoverLetters,
    totalJobMatches,
    totalBuilderDocs,
    totalGitHubScans,
    totalRoadmaps,
    totalUsageCalls,
    avgScoreResult,
    fullUser,
    recentAnalyses,
    recentScans,
    recentLogs,
  ] = await Promise.all([
    prisma.resume.count({ where: { userId } }),
    prisma.interviewQuestion.count({ where: { userId } }),
    prisma.coverLetter.count({ where: { userId } }),
    prisma.resumeAnalysis.count({ where: { userId, type: "JOB_MATCH" } }),
    prisma.resumeBuilderDocument.count({ where: { userId } }),
    prisma.repositoryScan.count({ where: { userId } }),
    prisma.careerRoadmap.count({ where: { userId } }),
    prisma.usageRecord.count({ where: { userId } }),
    prisma.resumeAnalysis.aggregate({
      where: { userId, type: "RESUME_ANALYSIS", score: { not: null } },
      _avg: { score: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { isPremium: true, premiumUntil: true, name: true },
    }),
    prisma.resumeAnalysis.findMany({
      where: { userId },
      include: {
        resume: { select: { fileName: true, title: true } },
        jobDescription: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.repositoryScan.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  const avgScore = avgScoreResult._avg.score ? Math.round(avgScoreResult._avg.score) : 0;
  const isPremiumActive = !!(
    fullUser?.isPremium &&
    (!fullUser.premiumUntil || new Date(fullUser.premiumUntil) > new Date())
  );

  const hasAnyWorkspaceData =
    totalResumes > 0 || totalGitHubScans > 0 || totalBuilderDocs > 0 || totalRoadmaps > 0;

  return (
    <div className="space-y-8 text-foreground">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Workspace Overview</h1>
            <span
              className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${
                isPremiumActive
                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                  : "bg-secondary text-muted-foreground border-border"
              }`}
            >
              {isPremiumActive ? "PRO ACCESS" : "STANDARD PLAN"}
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Welcome back, {fullUser?.name || decoded.name}. All metrics below reflect real records stored in your account.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/dashboard/resume-analyzer"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-card border border-border hover:bg-secondary transition-all"
          >
            <FileText className="h-4 w-4 text-primary" />
            <span>Analyze Resume</span>
          </Link>
          <Link
            href="/dashboard/github-analyzer"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-card border border-border hover:bg-secondary transition-all"
          >
            <GitBranch className="h-4 w-4 text-primary" />
            <span>Scan GitHub Repo</span>
          </Link>
        </div>
      </div>

      {/* Real Database Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
        {[
          { label: "Resumes", value: totalResumes, icon: FileText },
          { label: "Builder Docs", value: totalBuilderDocs, icon: Cpu },
          { label: "Avg ATS Est.", value: avgScore > 0 ? `${avgScore}%` : "—", icon: Award },
          { label: "Job Matches", value: totalJobMatches, icon: TrendingUp },
          { label: "GitHub Scans", value: totalGitHubScans, icon: GitBranch },
          { label: "Interviews", value: totalInterviews, icon: GraduationCap },
          { label: "Cover Letters", value: totalCoverLetters, icon: FileCode },
          { label: "AI Actions", value: totalUsageCalls, icon: FlaskConical },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="p-4 rounded-2xl bg-card border border-border space-y-2">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-[11px] font-semibold">{stat.label}</span>
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <p className="text-2xl font-bold">{stat.value}</p>
            </div>
          );
        })}
      </div>

      {!hasAnyWorkspaceData && (
        <div className="p-8 rounded-2xl border border-dashed border-border bg-card text-center space-y-4">
          <h2 className="text-xl font-bold">Get Started With SkillBridge AI 2.0</h2>
          <p className="text-sm text-muted-foreground max-w-xl mx-auto">
            Your workspace currently has zero stored resumes or repository scans. Use Upload Resume in the top bar or choose a workflow below to generate real database-backed insights.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/dashboard/resume-analyzer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground"
            >
              <FileText className="h-4 w-4" />
              <span>Analyze Resume</span>
            </Link>
            <Link
              href="/dashboard/github-analyzer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl border border-border bg-secondary"
            >
              <GitBranch className="h-4 w-4" />
              <span>Analyze a Public GitHub Repo</span>
            </Link>
            <Link
              href="/dashboard/ml-insights"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl border border-border bg-secondary"
            >
              <FlaskConical className="h-4 w-4" />
              <span>Explore ML Research Hub</span>
            </Link>
          </div>
        </div>
      )}

      <DashboardAnalyticsSection />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Recent Analyses */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <span>Recent Resume Analyses &amp; Job Matches</span>
              </h2>
              <Link href="/dashboard/history" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                <span>View All</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              {recentAnalyses.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  No resume analyses or job matches recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border bg-secondary/40 text-xs text-muted-foreground">
                        <th className="p-3.5 pl-5">Resume</th>
                        <th className="p-3.5">Type</th>
                        <th className="p-3.5 text-center">Score</th>
                        <th className="p-3.5 text-right pr-5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {recentAnalyses.map((item) => (
                        <tr key={item.id} className="hover:bg-secondary/20">
                          <td className="p-3.5 pl-5 font-medium truncate max-w-[200px]">
                            {item.resume?.fileName || item.resume?.title || "Resume"}
                          </td>
                          <td className="p-3.5 text-xs">
                            {item.type === "JOB_MATCH"
                              ? `Job Match: ${item.jobDescription?.title || "Role"}`
                              : "ATS Rubric + AI Review"}
                          </td>
                          <td className="p-3.5 text-center font-semibold">
                            {item.score ?? item.matchPercentage ?? 0}%
                          </td>
                          <td className="p-3.5 text-right pr-5 text-xs text-muted-foreground font-mono">
                            {new Date(item.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Recent GitHub Scans */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-primary" />
                <span>Recent GitHub Repository Scans</span>
              </h2>
              <Link href="/dashboard/github-analyzer" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                <span>Open Analyzer</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {recentScans.length === 0 ? (
                <div className="sm:col-span-2 p-8 bg-card border border-border rounded-2xl text-center text-sm text-muted-foreground">
                  No repositories scanned yet. Submit any public GitHub URL in the GitHub Analyzer.
                </div>
              ) : (
                recentScans.map((scan) => (
                  <Link
                    key={scan.id}
                    href={`/dashboard/github-analyzer/${scan.id}`}
                    className="p-4 rounded-2xl bg-card border border-border hover:border-primary/40 transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm truncate">
                        {scan.owner}/{scan.repo}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-primary/10 text-primary">
                        {scan.overallScore}/100
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {scan.primaryLanguage || "Mixed"} • {new Date(scan.createdAt).toLocaleDateString()}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              <span>Recent Activity</span>
            </h2>
            {recentLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No activity logged yet.</p>
            ) : (
              <div className="border-l border-border pl-4 space-y-4">
                {recentLogs.map((log) => (
                  <div key={log.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                    <p className="text-xs font-semibold">{log.action}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{log.message || log.details}</p>
                    <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-primary/5 border border-primary/20 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Compass className="h-4 w-4 text-primary" />
              <span>Career Roadmap &amp; ML Hub</span>
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Active roadmaps: <strong>{totalRoadmaps}</strong>. Combine skill gap checks with our Python ML Job Risk &amp; Similarity Engine.
            </p>
            <div className="flex gap-2">
              <Link href="/dashboard/career-roadmap" className="text-xs font-semibold text-primary hover:underline">
                Roadmap →
              </Link>
              <Link href="/dashboard/ml-insights" className="text-xs font-semibold text-primary hover:underline">
                ML Insights →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
