import test from "node:test";
import assert from "node:assert/strict";

import { evaluateDeterministicAtsRubric } from "../src/lib/ats/rubric.ts";
import { parseGitHubRepoUrl } from "../src/lib/github/url-parser.ts";
import { redactSecretsInText, scanFileForSecrets } from "../src/lib/github/secret-scanner.ts";
import { escapeHtml } from "../src/lib/security/html-escape.ts";
import { parseCookieHeader, sanitizeRedirectPath } from "../src/lib/security/http-utils.ts";
import { checkRateLimit } from "../src/lib/rate-limit.ts";

test("ATS rubric evaluates sections, metrics, links, and includes disclaimer", () => {
  const sampleResume = [
    "Alex Rivera | alex@example.com | https://github.com/alex-dev",
    "EXPERIENCE",
    "- Built REST APIs with TypeScript and reduced query latency by 35%.",
    "- Designed automated integration tests covering 120 endpoints.",
    "- Implemented CI/CD pipelines and led code reviews across 4 projects.",
    "- Optimized React rendering performance by 25% for 5000 users.",
    "SKILLS: TypeScript, React, Next.js, MySQL, Prisma, Docker",
    "PROJECTS: Career Intelligence Platform",
    "EDUCATION: MSc Information Technology",
  ].join("\n");

  const rubric = evaluateDeterministicAtsRubric(sampleResume);
  assert.ok(rubric.totalScore >= 60 && rubric.totalScore <= 100);
  assert.equal(rubric.maxScore, 100);
  assert.equal(rubric.components.length, 6);
  assert.match(rubric.disclaimer, /official vendor ATS score/i);
});

test("GitHub URL parser validates owner/repo and rejects unsafe URLs", () => {
  const valid = parseGitHubRepoUrl("https://github.com/vercel/next.js.git/");
  assert.equal(valid.owner, "vercel");
  assert.equal(valid.repo, "next.js");
  assert.equal(valid.canonicalUrl, "https://github.com/vercel/next.js");

  assert.throws(() => parseGitHubRepoUrl("http://github.com/vercel/next.js"), /HTTPS/);
  assert.throws(() => parseGitHubRepoUrl("https://evil.com/vercel/next.js"), /github\.com/);
  assert.throws(() => parseGitHubRepoUrl("https://github.com/owner/../etc"), /Invalid/);
});

test("Secret scanner detects credentials and redacts raw secret values", () => {
  const fakeKey = ["AIza", "SyDemoFakeKeyValue12345678901234567"].join("");
  const content = `const key = "${fakeKey}";\nconst ok = "hello";`;
  const findings = scanFileForSecrets("src/config.ts", content);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]?.severity, "CRITICAL");
  assert.ok(!findings[0]?.redactedExcerpt.includes(fakeKey));
  assert.match(findings[0]?.redactedExcerpt ?? "", /\[REDACTED_SECRET\]/);
  assert.equal(redactSecretsInText(fakeKey), "[REDACTED_SECRET]");
});

test("HTML escaping neutralizes script tags", () => {
  const escaped = escapeHtml('<script>alert("xss")</script>');
  assert.equal(escaped, "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
});

test("Cookie parser preserves equals signs and redirect sanitizer blocks open redirects", () => {
  const cookies = parseCookieHeader("token=abc.def==; theme=dark");
  assert.equal(cookies.token, "abc.def==");
  assert.equal(cookies.theme, "dark");

  assert.equal(sanitizeRedirectPath("/dashboard/github-analyzer"), "/dashboard/github-analyzer");
  assert.equal(sanitizeRedirectPath("https://evil.com"), "/dashboard");
  assert.equal(sanitizeRedirectPath("//evil.com/steal"), "/dashboard");
});

test("Rate limiter blocks requests beyond configured threshold", () => {
  const key = `test-bucket-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60000).allowed, true);
  const third = checkRateLimit(key, 2, 60000);
  assert.equal(third.allowed, false);
  assert.ok(third.retryAfterSeconds >= 1);
});
