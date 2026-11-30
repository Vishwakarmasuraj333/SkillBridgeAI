"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, CheckCircle2, XCircle, ArrowRight } from "lucide-react";

interface AssessmentData {
  role: string;
  availableRoles: string[];
  coveragePercentage: number;
  verifiedCount: number;
  totalBenchmarkSkills: number;
  evidence: Array<{ skill: string; verified: boolean; sources: string[] }>;
  dataSourcesCount: { resumes: number; analyses: number; githubScans: number };
}

export default function SkillAssessmentPage() {
  const [role, setRole] = useState("Full Stack Software Developer");
  const [data, setData] = useState<AssessmentData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/skill-assessment?role=${encodeURIComponent(role)}`);
        const json = (await res.json()) as AssessmentData;
        if (active && res.ok) setData(json);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [role]);

  return (
    <div className="space-y-8 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Award className="h-7 w-7 text-primary" />
            <span>Evidence-Based Skill Assessment</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Cross-references target role competencies against your uploaded resumes, AI analyses, and GitHub scans.
          </p>
        </div>

        <select
          aria-label="Target role benchmark"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="h-10 px-3.5 rounded-xl border border-input bg-card text-sm font-medium"
        >
          {(data?.availableRoles || [
            "Full Stack Software Developer",
            "Backend & API Engineer",
            "ML / Data Science Engineer",
            "Frontend React Engineer",
          ]).map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="p-8 rounded-2xl bg-card border border-border text-sm text-muted-foreground">
          Evaluating skill evidence...
        </div>
      ) : data ? (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-card border border-border space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">Role Coverage</p>
                <p className="text-3xl font-extrabold text-primary">{data.coveragePercentage}%</p>
              </div>
              <p className="text-xs text-muted-foreground">
                Verified {data.verifiedCount} / {data.totalBenchmarkSkills} benchmark skills across {data.dataSourcesCount.resumes} resume(s) and {data.dataSourcesCount.githubScans} GitHub scan(s).
              </p>
            </div>
            <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
              <div className="h-full bg-primary rounded-full" style={{ width: `${data.coveragePercentage}%` }} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {data.evidence.map((item) => (
              <div key={item.skill} className="p-4 rounded-2xl bg-card border border-border flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm">{item.skill}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {item.verified ? `Evidence: ${item.sources.join(", ")}` : "Not yet detected in stored resumes or GitHub scans."}
                  </p>
                </div>
                {item.verified ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="h-5 w-5 text-muted-foreground shrink-0" />
                )}
              </div>
            ))}
          </div>

          <Link
            href="/dashboard/career-roadmap"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
          >
            <span>Build Career Roadmap From Gaps</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
