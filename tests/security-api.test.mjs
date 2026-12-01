import test from "node:test";
import assert from "node:assert/strict";

import { buildInterviewGeneratorPrompt } from "../src/lib/prompts/career-prompts.ts";
import { normalizeResumeData } from "../src/lib/resume-normalizer.ts";
import { fetchMlService, buildMlServiceUrl } from "../src/lib/ml-client.ts";
import { escapeHtml } from "../src/lib/security/html-escape.ts";
import { resolveSafeRedirect } from "../src/lib/safe-redirect.ts";
import { parseJSONSafely } from "../src/lib/json-repair.ts";
import { classifyGeminiError } from "../src/lib/gemini.ts";
import { validateRuntimeEnvironment } from "../src/lib/env.ts";
import {
  buildAnalysisScoreSeries,
  buildApplicationsOverTimeSeries,
  buildApplicationStatusSeries,
  buildCsvDocument,
  calculateCareerReadinessIndex,
  calculatePipelineConversions,
  calculateRoadmapCompletion,
  escapeCsvCell,
  getWindowStartUtc,
  parseAnalyticsQuery,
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
    assert.equal(buildMlServiceUrl("/health"), "http://127.0.0.1:19999/health");
    assert.equal(buildMlServiceUrl("experiments/latest"), "http://127.0.0.1:19999/experiments/latest");

    process.env.ML_SERVICE_URL = "https://ml-service.internal/v1/";
    assert.equal(buildMlServiceUrl("/predict/job-risk"), "https://ml-service.internal/v1/predict/job-risk");

    process.env.ML_SERVICE_URL = "http://127.0.0.1:19999";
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
  assert.equal(statusSeries.length, 8);
  assert.equal(statusSeries.find((s) => s.status === "APPLIED")?.count, 3);
  assert.equal(statusSeries.find((s) => s.status === "SAVED")?.count, 0);
  assert.equal(statusSeries.find((s) => s.status === "HIRED")?.count, 0);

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

test("Pipeline conversion analytics handle zero denominators without NaN and calculate exact stage ratios", () => {
  const emptyConvs = calculatePipelineConversions({});
  for (const conv of emptyConvs) {
    assert.equal(conv.denominator, 0);
    assert.equal(conv.rate, null);
  }

  const populated = calculatePipelineConversions({
    SAVED: 4,
    APPLIED: 5,
    ASSESSMENT: 2,
    INTERVIEW: 2,
    OFFER: 1,
    HIRED: 1,
    REJECTED: 1,
    WITHDRAWN: 0,
  });
  // Submitted pool = 5 + 2 + 2 + 1 + 1 + 1 + 0 = 12
  // Screening+ = 2 + 2 + 1 + 1 = 6 (50%)
  // Interview+ = 2 + 1 + 1 = 4 (33.3%)
  // Offer+ = 1 + 1 = 2 (50% of interview)
  // Hired = 1 (50% of offer)
  assert.equal(populated.find((c) => c.id === "submitted_to_screening")?.rate, 50);
  assert.equal(populated.find((c) => c.id === "submitted_to_interview")?.rate, 33.3);
  assert.equal(populated.find((c) => c.id === "interview_to_offer")?.rate, 50);
  assert.equal(populated.find((c) => c.id === "offer_to_hired")?.rate, 50);
});

test("Analytics query parser rejects invalid date ranges, statuses, and pageSize bounds", () => {
  const badDays = parseAnalyticsQuery(new URLSearchParams("days=15"));
  assert.equal(badDays.ok, false);

  const badGran = parseAnalyticsQuery(new URLSearchParams("granularity=yearly"));
  assert.equal(badGran.ok, false);

  const badStatus = parseAnalyticsQuery(new URLSearchParams("status=UNKNOWN_STAGE"));
  assert.equal(badStatus.ok, false);

  const reversedRange = parseAnalyticsQuery(new URLSearchParams("from=2026-11-30&to=2026-11-01"));
  assert.equal(reversedRange.ok, false);

  const badPageSize = parseAnalyticsQuery(new URLSearchParams("pageSize=500"));
  assert.equal(badPageSize.ok, false);

  const valid = parseAnalyticsQuery(
    new URLSearchParams("days=90&granularity=weekly&status=INTERVIEW&page=2&pageSize=12")
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.rangeDays, 90);
    assert.equal(valid.value.granularity, "weekly");
    assert.equal(valid.value.statusFilter, "INTERVIEW");
    assert.equal(valid.value.page, 2);
    assert.equal(valid.value.pageSize, 12);
  }
});

test("Weekly/monthly timeline bucketing, Career Readiness null handling, and CSV formula escaping", () => {
  const monthly = buildApplicationsOverTimeSeries(
    [{ createdAt: "2026-10-12T10:00:00Z" }, { createdAt: "2026-11-05T10:00:00Z" }],
    null,
    "monthly"
  );
  assert.deepEqual(monthly, [
    { date: "2026-10", count: 1 },
    { date: "2026-11", count: 1 },
  ]);

  const emptyReadiness = calculateCareerReadinessIndex({
    resumeAtsAvg: null,
    interviewRubricAvg: null,
    skillCoveragePct: null,
    roadmapCompletionPct: null,
  });
  assert.equal(emptyReadiness.score, null);
  assert.equal(emptyReadiness.componentsUsed.length, 0);

  const partialReadiness = calculateCareerReadinessIndex({
    resumeAtsAvg: 80,
    interviewRubricAvg: null,
    skillCoveragePct: 60,
    roadmapCompletionPct: null,
  });
  // (80 * 0.35 + 60 * 0.30) / (0.35 + 0.30) = 46 / 0.65 = 70.77 -> 71
  assert.equal(partialReadiness.score, 71);

  assert.equal(escapeCsvCell("=cmd|'/C calc'!A0"), "\"'=cmd|'/C calc'!A0\"");
  const csv = buildCsvDocument(["Company", "Note"], [["Acme", "+100% \"bonus\""]]);
  assert.match(csv, /^"Company","Note"\r\n"Acme","'\+100% ""bonus"""$/);
});

test("Gemini error classifier and runtime environment validator distinguish fatal vs retryable failures", () => {
  const quotaErr = classifyGeminiError(
    new Error("429 RESOURCE_EXHAUSTED GenerateRequestsPerDayPerProjectPerModel-FreeTier")
  );
  assert.equal(quotaErr.category, "hard_quota_exhausted");
  assert.equal(quotaErr.retryable, false);

  const authErr = classifyGeminiError(new Error("API_KEY_INVALID"));
  assert.equal(authErr.category, "invalid_credentials");
  assert.equal(authErr.retryable, false);

  const transientErr = classifyGeminiError(new Error("503 UNAVAILABLE model overloaded"));
  assert.equal(transientErr.category, "transient_outage");
  assert.equal(transientErr.retryable, true);

  const origDb = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    const report = validateRuntimeEnvironment();
    assert.equal(report.ok, false);
    assert.ok(report.missingRequired.includes("DATABASE_URL"));
  } finally {
    if (origDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = origDb;
  }
});
