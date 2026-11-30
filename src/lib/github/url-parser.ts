export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  canonicalUrl: string;
}

const OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/;

export function parseGitHubRepoUrl(rawUrl: string): ParsedGitHubRepo {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new Error("Repository URL is required.");
  }

  let normalized = rawUrl.trim();
  if (normalized.includes("..")) {
    throw new Error("Invalid path characters in repository URL.");
  }
  if (!normalized.startsWith("http://") && !normalized.startsWith("https://")) {
    if (normalized.startsWith("github.com/")) {
      normalized = `https://${normalized}`;
    } else if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(normalized)) {
      normalized = `https://github.com/${normalized}`;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error("Invalid URL format. Provide a valid GitHub URL like https://github.com/owner/repository.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Only HTTPS GitHub URLs are allowed.");
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== "github.com" && hostname !== "www.github.com") {
    throw new Error("URL must point directly to github.com.");
  }

  const segments = parsed.pathname
    .replace(/\/+$/, "")
    .split("/")
    .filter(Boolean);

  if (segments.length < 2) {
    throw new Error("URL must include both owner and repository name (e.g. https://github.com/owner/repo).");
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");

  if (owner.includes("..") || repo.includes("..") || repo === "." || repo === "..") {
    throw new Error("Invalid path characters in repository URL.");
  }

  if (!OWNER_REGEX.test(owner)) {
    throw new Error("Invalid GitHub owner name.");
  }

  if (!REPO_REGEX.test(repo)) {
    throw new Error("Invalid GitHub repository name.");
  }

  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  };
}
