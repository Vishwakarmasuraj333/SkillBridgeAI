import test from "node:test";
import assert from "node:assert/strict";

import { buildInterviewGeneratorPrompt } from "../src/lib/prompts/career-prompts.ts";
import { normalizeResumeData } from "../src/lib/resume-normalizer.ts";
import { fetchMlService } from "../src/lib/ml-client.ts";
import { escapeHtml } from "../src/lib/security/html-escape.ts";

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
