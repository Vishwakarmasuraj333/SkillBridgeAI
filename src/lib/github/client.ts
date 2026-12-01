const GITHUB_API_BASE = "https://api.github.com";
const REQUEST_TIMEOUT_MS = 12000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes safe metadata cache

export interface GitHubRateLimitInfo {
  limit: number | null;
  remaining: number | null;
  resetAt: string | null;
  authenticated: boolean;
}

export interface GitHubRepoApiRecord {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description: string | null;
  fork: boolean;
  archived: boolean;
  disabled: boolean;
  default_branch: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  size: number; // GitHub-reported repository size in KB
  topics?: string[];
  license: { spdx_id?: string | null; name?: string | null } | null;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
  owner: {
    login: string;
    avatar_url?: string;
    html_url?: string;
  };
}

export interface GitHubCommitRecord {
  sha: string;
  commit: {
    message: string;
    author: {
      name?: string;
      date?: string;
    } | null;
  };
}

export interface GitHubActionRunRecord {
  id: number;
  name: string | null;
  status: string | null;
  conclusion: string | null;
  html_url: string;
  created_at: string;
  updated_at: string;
  head_branch: string | null;
}

export class GitHubApiError extends Error {
  status: number;
  rateLimited: boolean;
  resetAt: string | null;

  constructor(message: string, status: number, rateLimited = false, resetAt: string | null = null) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
    this.rateLimited = rateLimited;
    this.resetAt = resetAt;
  }
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const globalForGitHubCache = globalThis as unknown as {
  __skillbridgeGitHubCache?: Map<string, CacheEntry<unknown>>;
  __skillbridgeGitHubRateLimit?: GitHubRateLimitInfo;
};

const apiCache =
  globalForGitHubCache.__skillbridgeGitHubCache ?? new Map<string, CacheEntry<unknown>>();
if (!globalForGitHubCache.__skillbridgeGitHubCache) {
  globalForGitHubCache.__skillbridgeGitHubCache = apiCache;
}

export function getLastRateLimitInfo(): GitHubRateLimitInfo {
  return (
    globalForGitHubCache.__skillbridgeGitHubRateLimit ?? {
      limit: null,
      remaining: null,
      resetAt: null,
      authenticated: !!process.env.GITHUB_TOKEN?.trim(),
    }
  );
}

function updateRateLimitFromHeaders(headers: Headers, authenticated: boolean) {
  const limitRaw = headers.get("x-ratelimit-limit");
  const remainingRaw = headers.get("x-ratelimit-remaining");
  const resetRaw = headers.get("x-ratelimit-reset");

  const limit = limitRaw !== null && !Number.isNaN(Number(limitRaw)) ? Number(limitRaw) : null;
  const remaining =
    remainingRaw !== null && !Number.isNaN(Number(remainingRaw)) ? Number(remainingRaw) : null;
  const resetAt =
    resetRaw !== null && !Number.isNaN(Number(resetRaw))
      ? new Date(Number(resetRaw) * 1000).toISOString()
      : null;

  globalForGitHubCache.__skillbridgeGitHubRateLimit = {
    limit,
    remaining,
    resetAt,
    authenticated,
  };
}

export function hasServerGitHubToken(): boolean {
  return !!process.env.GITHUB_TOKEN?.trim();
}

export function getGitHubHeaders(useToken = true): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillBridge-AI-Repo-Intelligence/2.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = useToken ? process.env.GITHUB_TOKEN?.trim() : "";
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchGitHubJson<T>(
  apiPath: string,
  options?: { bypassCache?: boolean; ttlMs?: number; useToken?: boolean }
): Promise<{ data: T; headers: Headers; cached: boolean }> {
  const useToken = options?.useToken ?? true;
  const cacheKey = `${useToken && hasServerGitHubToken() ? "auth" : "anon"}:${apiPath}`;

  if (!options?.bypassCache) {
    const existing = apiCache.get(cacheKey);
    if (existing && existing.expiresAt > Date.now()) {
      return {
        data: existing.data as T,
        headers: new Headers(),
        cached: true,
      };
    }
  }

  let res: Response;
  try {
    res = await fetch(`${GITHUB_API_BASE}${apiPath}`, {
      headers: getGitHubHeaders(useToken),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error reaching GitHub API.";
    throw new GitHubApiError(`GitHub API network error: ${msg}`, 503, false, null);
  }

  const authenticated = useToken && hasServerGitHubToken();
  updateRateLimitFromHeaders(res.headers, authenticated);

  if (res.status === 401) {
    throw new GitHubApiError(
      "GitHub API authentication failed (401). Verify server GITHUB_TOKEN configuration.",
      401
    );
  }
  if (res.status === 404) {
    throw new GitHubApiError(
      "Repository or GitHub resource not found (or it is private and requires GitHub authorization).",
      404
    );
  }
  if (res.status === 409) {
    throw new GitHubApiError("Git repository is empty (no commits yet).", 409);
  }
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get("x-ratelimit-remaining");
    const resetRaw = res.headers.get("x-ratelimit-reset");
    const resetAt =
      resetRaw && !Number.isNaN(Number(resetRaw))
        ? new Date(Number(resetRaw) * 1000).toISOString()
        : null;
    if (remaining === "0" || res.status === 429) {
      throw new GitHubApiError(
        "GitHub API rate limit exceeded. Configure GITHUB_TOKEN in .env or wait until the rate-limit reset window.",
        429,
        true,
        resetAt
      );
    }
    throw new GitHubApiError(`GitHub API access denied (${res.status}).`, res.status);
  }
  if (!res.ok) {
    throw new GitHubApiError(`GitHub API request failed with status ${res.status}.`, res.status);
  }

  const data = (await res.json()) as T;
  const ttl = options?.ttlMs ?? CACHE_TTL_MS;
  if (ttl > 0) {
    apiCache.set(cacheKey, { expiresAt: Date.now() + ttl, data });
    if (apiCache.size > 400) {
      const oldestKey = apiCache.keys().next().value;
      if (oldestKey) apiCache.delete(oldestKey);
    }
  }

  return { data, headers: res.headers, cached: false };
}

function hasNextPage(linkHeader: string | null): boolean {
  if (!linkHeader) return false;
  return /<[^>]+>;\s*rel="next"/i.test(linkHeader);
}

/**
 * Fetches all pages of repositories for a GitHub username via official REST pagination.
 * Deduplicates by canonical owner/repo (lowercase).
 */
export async function discoverGitHubRepositories(params: {
  username: string;
  includePrivate?: boolean;
  bypassCache?: boolean;
}): Promise<{
  username: string;
  repositories: GitHubRepoApiRecord[];
  pagesFetched: number;
  privateAccessActive: boolean;
  privateAccessReason: string | null;
  rateLimit: GitHubRateLimitInfo;
  fetchedAt: string;
}> {
  const cleanUser = params.username.trim();
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(cleanUser)) {
    throw new GitHubApiError("Invalid GitHub username format.", 400);
  }

  const dedup = new Map<string, GitHubRepoApiRecord>();
  let pagesFetched = 0;
  const maxPages = 20;

  // 1. Public user repositories (paginated 100 per page)
  for (let page = 1; page <= maxPages; page++) {
    const { data, headers } = await fetchGitHubJson<GitHubRepoApiRecord[]>(
      `/users/${encodeURIComponent(cleanUser)}/repos?per_page=100&page=${page}&type=owner&sort=updated`,
      { bypassCache: params.bypassCache }
    );
    pagesFetched++;

    for (const repo of data) {
      const key = repo.full_name.toLowerCase();
      if (!dedup.has(key)) {
        dedup.set(key, repo);
      }
    }

    if (data.length < 100 && !hasNextPage(headers.get("link"))) {
      break;
    }
  }

  // 2. Authorized private repositories ONLY when explicitly enabled and server token belongs to or can access user
  let privateAccessActive = false;
  let privateAccessReason: string | null = null;

  if (params.includePrivate) {
    if (!hasServerGitHubToken()) {
      privateAccessReason =
        "Private repository discovery requires a server-side GITHUB_TOKEN with repo scope.";
    } else {
      try {
        const { data: authUser } = await fetchGitHubJson<{ login: string }>("/user", {
          bypassCache: params.bypassCache,
        });

        if (authUser.login.toLowerCase() !== cleanUser.toLowerCase()) {
          privateAccessReason = `Authenticated token belongs to "${authUser.login}", not "${cleanUser}". Private repositories for other accounts are withheld.`;
        } else {
          privateAccessActive = true;
          for (let page = 1; page <= maxPages; page++) {
            const { data, headers } = await fetchGitHubJson<GitHubRepoApiRecord[]>(
              `/user/repos?visibility=private&affiliation=owner&per_page=100&page=${page}&sort=updated`,
              { bypassCache: params.bypassCache }
            );
            pagesFetched++;

            for (const repo of data) {
              if (repo.owner.login.toLowerCase() !== cleanUser.toLowerCase()) continue;
              const key = repo.full_name.toLowerCase();
              if (!dedup.has(key)) {
                dedup.set(key, repo);
              }
            }

            if (data.length < 100 && !hasNextPage(headers.get("link"))) {
              break;
            }
          }
        }
      } catch (err) {
        privateAccessReason =
          err instanceof Error
            ? err.message
            : "Unable to verify authenticated GitHub permissions for private repositories.";
      }
    }
  }

  return {
    username: cleanUser,
    repositories: Array.from(dedup.values()),
    pagesFetched,
    privateAccessActive,
    privateAccessReason,
    rateLimit: getLastRateLimitInfo(),
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchRepositoryCommits(
  owner: string,
  repo: string,
  options?: { sinceIso?: string; bypassCache?: boolean }
): Promise<{
  available: boolean;
  reason?: string;
  commits: Array<{ sha: string; timestamp: string; message: string; author: string }>;
}> {
  try {
    const sinceQuery = options?.sinceIso
      ? `&since=${encodeURIComponent(options.sinceIso)}`
      : "";
    const { data } = await fetchGitHubJson<GitHubCommitRecord[]>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=60${sinceQuery}`,
      { bypassCache: options?.bypassCache }
    );
    const commits = data
      .filter((c) => !!c.commit?.author?.date)
      .map((c) => ({
        sha: c.sha.slice(0, 7),
        timestamp: c.commit.author!.date!,
        message: (c.commit.message || "").split("\n")[0].slice(0, 120),
        author: c.commit.author?.name || "Unknown",
      }));
    return { available: true, commits };
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : "Commit history unavailable from GitHub API.";
    return { available: false, reason, commits: [] };
  }
}

export async function fetchRepositoryLatestWorkflowRun(
  owner: string,
  repo: string,
  options?: { bypassCache?: boolean }
): Promise<{
  available: boolean;
  reason?: string;
  latestRun: {
    name: string;
    status: string;
    conclusion: string | null;
    htmlUrl: string;
    updatedAt: string;
    headBranch: string | null;
  } | null;
}> {
  try {
    const { data } = await fetchGitHubJson<{
      total_count: number;
      workflow_runs: GitHubActionRunRecord[];
    }>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs?per_page=5`,
      { bypassCache: options?.bypassCache }
    );
    const run = data.workflow_runs?.[0];
    if (!run) {
      return {
        available: true,
        latestRun: null,
        reason: "No GitHub Actions workflow runs recorded.",
      };
    }
    return {
      available: true,
      latestRun: {
        name: run.name || "CI Workflow",
        status: run.status || "unknown",
        conclusion: run.conclusion,
        htmlUrl: run.html_url,
        updatedAt: run.updated_at,
        headBranch: run.head_branch,
      },
    };
  } catch (err) {
    return {
      available: false,
      latestRun: null,
      reason: err instanceof Error ? err.message : "Actions run status unavailable.",
    };
  }
}

export function clearGitHubApiCache() {
  apiCache.clear();
}
