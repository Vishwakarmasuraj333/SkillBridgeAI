import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { BarChart3 } from "lucide-react";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function SettingsUsagePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const decoded = token ? verifyToken(token) : null;
  if (!decoded) redirect("/login");

  const [records, resumesCount, scansCount] = await Promise.all([
    prisma.usageRecord.findMany({
      where: { userId: decoded.userId },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.resume.count({ where: { userId: decoded.userId } }),
    prisma.repositoryScan.count({ where: { userId: decoded.userId } }),
  ]);

  return (
    <div className="space-y-6 text-foreground max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            <span>Usage &amp; Quotas</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Real tracked AI calls, stored resumes, and GitHub repository scans.
          </p>
        </div>
        <Link href="/dashboard/settings" className="text-xs font-semibold text-primary hover:underline">
          ← Back to Settings
        </Link>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-card border border-border">
          <p className="text-xs text-muted-foreground">Tracked AI Calls</p>
          <p className="text-2xl font-bold mt-1">{records.length}</p>
        </div>
        <div className="p-5 rounded-2xl bg-card border border-border">
          <p className="text-xs text-muted-foreground">Stored Resumes</p>
          <p className="text-2xl font-bold mt-1">{resumesCount}</p>
        </div>
        <div className="p-5 rounded-2xl bg-card border border-border">
          <p className="text-xs text-muted-foreground">GitHub Scans</p>
          <p className="text-2xl font-bold mt-1">{scansCount}</p>
        </div>
      </div>

      <div className="p-6 rounded-2xl bg-card border border-border space-y-3">
        <h2 className="font-bold text-sm">Recent AI Usage Log</h2>
        {records.length === 0 ? (
          <p className="text-xs text-muted-foreground">No AI calls recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-4">Feature</th>
                  <th className="py-2 px-3">Provider</th>
                  <th className="py-2 px-3">Model</th>
                  <th className="py-2 pl-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-4 font-semibold">{r.feature}</td>
                    <td className="py-2 px-3">{r.provider}</td>
                    <td className="py-2 px-3 font-mono">{r.model || "default"}</td>
                    <td className="py-2 pl-3 text-muted-foreground">
                      {new Date(r.createdAt).toLocaleString()}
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
