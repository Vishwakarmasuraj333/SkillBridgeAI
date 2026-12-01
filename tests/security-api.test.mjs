import test from "node:test";
import assert from "node:assert/strict";

import { buildInterviewGeneratorPrompt } from "../src/lib/prompts/career-prompts.ts";
import { normalizeResumeData } from "../src/lib/resume-normalizer.ts";
import { fetchMlService } from "../src/lib/ml-client.ts";
import { escapeHtml } from "../src/lib/security/html-escape.ts";
import { resolveSafeRedirect } from "../src/lib/safe-redirect.ts";
import { parseJSONSafely } from "../src/lib/json-repair.ts";
import {
  buildAnalysisScoreSeries,
  buildApplicationsOverTimeSeries,
  buildApplicationStatusSeries,
  calculateRoadmapCompletion,
  getWindowStartUtc,
  parseDateRangeDays,
} from "../src/lib/analytics/summary.ts";

test("Interview prompt builder clamps configurable question count between 3 and 10", () => {
  const lowPrompt = buildInterviewGeneratorPrompt({
    role: "Backend Engineer",
    level: "Beginner",
    type: "Technical",
    questionCount: 1,
  });
  assert.match(lowPrompt, /generate exactly 3 tailored interview questions/);

  const highPrompt = buildInterviewGeneratorPrompt({
    role: "Staff Engineer",
    level: "Advanced",
    type: "Project Based",
    questionCount: 25,
  });
  assert.match(highPrompt, /generate exactly 10 tailored interview questions/);
});

test("Resume normalizer safely coerces malformed inputs to structured shape without throwing", () => {
  const empty = normalizeResumeData(null);
  assert.equal(empty.personalInfo.fullName, "");
  assert.deepEqual(empty.experience, []);

  const messy = normalizeResumeData({
    personalInfo: { fullName: "Ada Lovelace", email: "ada@example.com" },
    experience: [{ role: "Mathematician", employer: "Analytical Engine", bullets: "Designed algorithms" }],
    certifications: ["First Programmer", { name: "Honors", issuer: "Royal Society", year: "1843" }],
  });
  assert.equal(messy.personalInfo.fullName, "Ada Lovelace");
  assert.equal(messy.experience[0]?.company, "Analytical Engine");
  assert.deepEqual(messy.experience[0]?.bullets, ["Designed algorithms"]);
  assert.equal(messy.certifications[1]?.issuer, "Royal Society");
});

test("ML client handles unreachable ML endpoint gracefully with 503", async () => {
  const originalUrl = process.env.ML_SERVICE_URL;
  process.env.ML_SERVICE_URL = "http://127.0.0.1:19999";
  try {
    const res = await fetchMlService("/health");
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 503);
      assert.match(res.error, /unreachable/i);
    }
  } finally {
    if (originalUrl === undefined) {
      delete process.env.ML_SERVICE_URL;
    } else {
      process.env.ML_SERVICE_URL = originalUrl;
    }
  }
});

test("HTML escaping neutralizes quotes, ampersands, and script vectors", () => {
  const input = `<img src=x onerror="alert('xss')" /> & "test"`;
  const out = escapeHtml(input);
  assert.ok(!out.includes("<img"));
  assert.ok(out.includes("&lt;img"));
  assert.ok(out.includes("&amp;"));
  assert.ok(out.includes("&quot;"));
});

test("Analytics summary helpers enforce UTC ranges, filter out-of-window/invalid dates, and handle zero-data", () => {
  assert.equal(parseDateRangeDays("7"), 7);
  assert.equal(parseDateRangeDays("90"), 90);
  assert.equal(parseDateRangeDays("invalid"), 30);

  const ref = new Date("2026-11-30T15:20:00Z");
  const start7 = getWindowStartUtc(7, ref);
  assert.equal(start7.toISOString(), "2026-11-24T00:00:00.000Z");

  const statusSeries = buildApplicationStatusSeries([
    { status: "applied", count: 3 },
    { status: "OFFER", count: 1 },
  ]);
  assert.equal(statusSeries.length, 6);
  assert.equal(statusSeries.find((s) => s.status === "APPLIED")?.count, 3);
  assert.equal(statusSeries.find((s) => s.status === "SAVED")?.count, 0);

  const scoreSeries = buildAnalysisScoreSeries(
    [
      { createdAt: "2026-11-28T10:00:00Z", type: "RESUME_ANALYSIS", score: 82, matchPercentage: null },
      { createdAt: "2026-11-01T10:00:00Z", type: "JOB_MATCH", score: 50, matchPercentage: 65 }, // outside 7d window
      { createdAt: "not-a-date", type: "RESUME_ANALYSIS", score: 90, matchPercentage: null },
    ],
    start7
  );
  assert.equal(scoreSeries.length, 1);
  assert.equal(scoreSeries[0]?.score, 82);

  const appsSeries = buildApplicationsOverTimeSeries(
    [
      { createdAt: "2026-11-28T08:00:00Z" },
      { createdAt: "2026-11-28T19:00:00Z" },
      { createdAt: "2026-11-29T09:00:00Z" },
      { createdAt: "2026-11-01T10:00:00Z" },
      { createdAt: "invalid-date" },
    ],
    start7
  );
  assert.deepEqual(appsSeries, [
    { date: "2026-11-28", count: 2 },
    { date: "2026-11-29", count: 1 },
  ]);

  assert.deepEqual(calculateRoadmapCompletion([]), { completed: 0, total: 0, percentage: 0 });
  assert.deepEqual(
    calculateRoadmapCompletion([{ isCompleted: true }, { isCompleted: false }, { isCompleted: true }]),
    { completed: 2, total: 3, percentage: 67 }
  );
});

test("resolveSafeRedirect prevents external/protocol-relative open redirects and preserves safe local routes", () => {
  assert.equal(resolveSafeRedirect(null), "/dashboard");
  assert.equal(resolveSafeRedirect("https://evil.com/phish"), "/dashboard");
  assert.equal(resolveSafeRedirect("//evil.com/phish"), "/dashboard");
  assert.equal(resolveSafeRedirect("/\\evil.com"), "/dashboard");
  assert.equal(resolveSafeRedirect("resume-upload"), "/dashboard/resume-upload");
  assert.equal(resolveSafeRedirect("/dashboard/assistant?tab=1"), "/dashboard/assistant?tab=1");
});

test("parseJSONSafely repairs fenced JSON, wrapper commentary, raw string newlines, and trailing commas", () => {
  const messy = `Here is the generated result:\n\`\`\`json\n{\n  "role": "Backend Engineer",\n  "sampleAnswer": "Line one\nLine two\tindented",\n}\n\`\`\`\nDone!`;
  const parsed = parseJSONSafely(messy);
  assert.deepEqual(parsed, {
    role: "Backend Engineer",
    sampleAnswer: "Line one\nLine two\tindented",
  });
});
