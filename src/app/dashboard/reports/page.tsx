import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FileSpreadsheet, GitBranch, FileText, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function ReportsPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const decoded = token ? verifyToken(token) : null;
  if (!decoded) redirect("/login");

  const [analyses, scans, builderDocs] = await Promise.all([
    prisma.resumeAnalysis.findMany({
      where: { userId: decoded.userId },
      include: { resume: { select: { title: true, fileName: true } } },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.repositoryScan.findMany({
      where: { userId: decoded.userId },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.resumeBuilderDocument.findMany({
      where: { userId: decoded.userId },
      orderBy: { updatedAt: "desc" },
      take: 25,
    }),
  ]);

  return (
    <div className="space-y-8 text-foreground">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <FileSpreadsheet className="h-7 w-7 text-primary" />
          <span>Reports &amp; Exports</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Access downloadable PDFs, GitHub scan JSON/print reports, and historical analysis summaries.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
          <h2 className="font-bold flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <span>Resume Builder PDFs ({builderDocs.length})</span>
          </h2>
          {builderDocs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No resume builder documents saved yet.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {builderDocs.map((doc) => (
                <li key={doc.id} className="p-3 rounded-xl bg-secondary/40 border border-border flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">{doc.title}</span>
                  <a
                    href={`/api/resume-builder/${doc.id}/download`}
                    className="text-primary font-semibold hover:underline shrink-0"
                  >
                    Download PDF
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
          <h2 className="font-bold flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-primary" />
            <span>GitHub Audit Reports ({scans.length})</span>
          </h2>
          {scans.length === 0 ? (
            <p className="text-xs text-muted-foreground">No GitHub repository scans saved yet.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {scans.map((scan) => (
                <li key={scan.id} className="p-3 rounded-xl bg-secondary/40 border border-border flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">
                    {scan.owner}/{scan.repo} ({scan.overallScore}/100)
                  </span>
                  <Link href={`/dashboard/github-analyzer/${scan.id}`} className="text-primary font-semibold hover:underline shrink-0">
                    Open →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
          <h2 className="font-bold">Resume &amp; Match Reports ({analyses.length})</h2>
          {analyses.length === 0 ? (
            <p className="text-xs text-muted-foreground">No resume analyses saved yet.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {analyses.slice(0, 10).map((a) => (
                <li key={a.id} className="p-3 rounded-xl bg-secondary/40 border border-border flex items-center justify-between gap-2">
                  <span className="truncate">
                    {a.resume?.title || a.resume?.fileName || "Resume"} • {a.type}
                  </span>
                  <span className="font-mono font-bold text-primary">{a.score ?? a.matchPercentage ?? 0}%</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/dashboard/history" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            <span>Manage in History</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
