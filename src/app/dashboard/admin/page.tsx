"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, AlertCircle, Database, FlaskConical, Users, Activity } from "lucide-react";

interface AdminOverviewData {
  totals: {
    users: number;
    resumes: number;
    analyses: number;
    jobApplications: number;
    repositoryScans: number;
    interviews: number;
    chatConversations: number;
  };
  mlExperiments: Array<{
    id: string;
    modelName: string;
    version: string;
    datasetName: string;
    datasetSize: number;
    createdAt: string;
  }>;
  recentContactSubmissions: Array<{
    id: string;
    subject: string;
    status: string;
    createdAt: string;
  }>;
  usageBreakdown: Array<{
    feature: string;
    provider: string;
    status: string;
    count: number;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/overview");
        const json = (await res.json()) as AdminOverviewData & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Administrator access is required.");
        } else {
          setData(json);
        }
      } catch {
        if (active) setError("Unable to load administrator telemetry.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 bg-secondary/50 animate-pulse rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-secondary/50 animate-pulse rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl p-6 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive flex items-start gap-3">
        <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
        <div className="space-y-1 text-sm">
          <p className="font-bold">Access Restricted</p>
          <p>{error || "Administrator role verification failed."}</p>
        </div>
      </div>
    );
  }

  const statCards = [
    { label: "Total Users", value: data.totals.users, icon: Users },
    { label: "Saved Resumes", value: data.totals.resumes, icon: Database },
    { label: "Job Applications", value: data.totals.jobApplications, icon: Activity },
    { label: "AI Chats", value: data.totals.chatConversations, icon: ShieldCheck },
  ];

  return (
    <div className="space-y-8 text-foreground">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <ShieldCheck className="h-7 w-7 text-primary" />
          <span>Administrator Console</span>
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Server-verified aggregate telemetry. Private user resumes, analyses, and chat contents remain isolated.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="p-5 rounded-2xl bg-card border border-border space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                <span>{card.label}</span>
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <p className="text-3xl font-bold font-mono">{card.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <span>API & AI Usage Breakdown</span>
          </h2>
          {data.usageBreakdown.length === 0 ? (
            <p className="text-xs text-muted-foreground">No recorded feature usage events yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-left">
                    <th className="py-2 pr-3">Feature</th>
                    <th className="py-2 pr-3">Provider</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {data.usageBreakdown.map((u, idx) => (
                    <tr key={idx} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium">{u.feature}</td>
                      <td className="py-2 pr-3">{u.provider}</td>
                      <td className="py-2 pr-3">{u.status}</td>
                      <td className="py-2 text-right font-mono">{u.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-primary" />
            <span>Registered ML Experiments</span>
          </h2>
          {data.mlExperiments.length === 0 ? (
            <p className="text-xs text-muted-foreground">No ML experiments stored in database yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.mlExperiments.map((exp) => (
                <div key={exp.id} className="p-3 rounded-xl bg-secondary/40 border border-border text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>
                      {exp.modelName} ({exp.version})
                    </span>
                    <span className="font-mono">{exp.datasetSize} rows</span>
                  </div>
                  <p className="text-muted-foreground mt-0.5">{exp.datasetName}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
