/**
 * Sanitizes client-side post-authentication redirect targets to local dashboard paths.
 * Rejects protocol-relative URLs (//), backslashes, and external URLs to prevent open redirects.
 */
export function resolveSafeRedirect(rawTarget: string | null | undefined, fallback = "/dashboard"): string {
  if (!rawTarget) return fallback;
  const trimmed = rawTarget.trim();
  if (!trimmed) return fallback;
  if (trimmed === "resume-upload") return "/dashboard/resume-upload";
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}
