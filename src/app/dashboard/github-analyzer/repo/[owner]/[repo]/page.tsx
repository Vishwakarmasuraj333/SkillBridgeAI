"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { RepositoryDetailView } from "@/components/github/RepositoryDetailView";
import type { RepoDetailScan } from "@/components/github/types";

interface RepoDetailApiResponse {
  repository: {
    owner: string;
    repo: string;
    fullName: string;
    repoUrl: string;
    description: string | null;
    defaultBranch: string;
    visibility: string;
    isPrivate: boolean;
    isFork: boolean;
    isArchived: boolean;
    primaryLanguage: string | null;
    stars: number;
    forks: number;
    openIssues: number;
    sizeKb: number | null;
    license: string | null;
    topics: unknown[];
  };
  latestScan: RepoDetailScan | null;
  scanHistory: Array<{
    id: string;
    status: string;
    overallScore: number;
    rubricVersion: string;
    createdAt: string;
    errorMessage: string | null;
  }>;
  links: {
    repository: string;
    defaultBranch: string;
    readme: string;
    issues: string;
    pullRequests: string;
    actions: string;
  };
  error?: string;
}

export default function GitHubRepoDetailPage({
  params,
}: {
  params: Promise<{ owner: string; repo: string }>;
}) {
  const { owner, repo } = use(params);
  const [data, setData] = useState<RepoDetailApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
          { cache: "no-store" }
        );
        const json = (await res.json()) as RepoDetailApiResponse;
        if (!res.ok) {
          throw new Error(json.error || "Unable to load repository details.");
        }
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load repository.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [owner, repo]);

  if (loading) {
    return (
      <div className="p-8 text-sm text-muted-foreground">
        Loading repository intelligence view...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 rounded-2xl bg-card border border-border space-y-4">
        <p className="text-sm text-destructive">{error || "Repository not found."}</p>
        <Link
          href="/dashboard/github-analyzer"
          className="text-sm font-semibold text-primary hover:underline"
        >
          ← Back to GitHub Portfolio
        </Link>
      </div>
    );
  }

  return (
    <RepositoryDetailView
      repository={data.repository}
      initialScan={data.latestScan}
      scanHistory={data.scanHistory}
      links={data.links}
    />
  );
}
