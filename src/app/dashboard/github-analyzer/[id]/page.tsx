"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { RepositoryDetailView } from "@/components/github/RepositoryDetailView";
import type { RepoDetailScan } from "@/components/github/types";

export default function GitHubScanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [scan, setScan] = useState<RepoDetailScan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/github/scans/${id}`, { cache: "no-store" });
        const data = (await res.json()) as { scan?: RepoDetailScan; error?: string };
        if (!res.ok || !data.scan) {
          throw new Error(data.error || "Repository scan not found.");
        }
        if (active) setScan(data.scan);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load scan.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="p-8 text-sm text-muted-foreground">
        Loading repository intelligence report...
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="p-8 rounded-2xl bg-card border border-border space-y-4">
        <p className="text-sm text-destructive">{error || "Scan not found."}</p>
        <Link
          href="/dashboard/github-analyzer"
          className="text-sm font-semibold text-primary hover:underline"
        >
          ← Back to GitHub Portfolio
        </Link>
      </div>
    );
  }

  const cleanRepoUrl = scan.repoUrl.replace(/\/+$/, "");
  const encodedBranch = encodeURIComponent(scan.defaultBranch || "main");

  return (
    <RepositoryDetailView
      repository={{
        owner: scan.owner,
        repo: scan.repo,
        fullName: `${scan.owner}/${scan.repo}`,
        repoUrl: scan.repoUrl,
        description: null,
        defaultBranch: scan.defaultBranch,
        visibility: scan.visibility,
        primaryLanguage: scan.primaryLanguage,
        stars: scan.stars,
        forks: scan.forks,
        openIssues: scan.openIssues,
        license: scan.license,
      }}
      initialScan={scan}
      links={{
        repository: cleanRepoUrl,
        defaultBranch: `${cleanRepoUrl}/tree/${encodedBranch}`,
        readme: `${cleanRepoUrl}/blob/${encodedBranch}/README.md`,
        issues: `${cleanRepoUrl}/issues`,
        pullRequests: `${cleanRepoUrl}/pulls`,
        actions: `${cleanRepoUrl}/actions`,
      }}
    />
  );
}
