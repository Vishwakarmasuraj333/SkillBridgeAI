import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const candidate = path.join(rootDir, "src", `${specifier.slice(2)}.ts`);
      if (fs.existsSync(candidate)) {
        return { shortCircuit: true, url: pathToFileURL(candidate).href };
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file://")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidate = path.resolve(parentDir, `${specifier}.ts`);
      if (fs.existsSync(candidate)) {
        return { shortCircuit: true, url: pathToFileURL(candidate).href };
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  createStarterResumeData,
  normalizeResumeData,
  parseAndNormalizeResumeJson,
} = await import("../src/lib/resume-normalizer.ts");
const {
  resolveTemplateConfig,
  templatesListRegistry,
} = await import("../src/lib/resume-templates/template-registry.ts");
const { getPdfTheme } = await import("../src/lib/pdf/pdf-template-themes.ts");
const {
  generateResumePdfBuffer,
  toPdfSafeText,
} = await import("../src/lib/pdf/generate-resume-pdf.ts");

test("parseAndNormalizeResumeJson validates and coerces valid, flat-skills, and malformed JSON", () => {
  const validJson = JSON.stringify({
    personalInfo: {
      fullName: "Priya Nair",
      jobTitle: "Backend Engineer",
      email: "priya@example.com",
    },
    summary: "Built scalable Node.js and MySQL services.",
    skills: ["TypeScript", "MySQL", "Docker"],
    experience: [
      {
        role: "Software Engineer",
        company: "Acme Corp",
        startDate: "2024",
        endDate: "Present",
        bullets: ["Reduced p95 latency by 30%"],
      },
    ],
  });

  const parsed = parseAndNormalizeResumeJson(validJson);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.personalInfo.fullName, "Priya Nair");
    assert.deepEqual(parsed.data.skills.other, ["TypeScript", "MySQL", "Docker"]);
    assert.equal(parsed.data.experience[0]?.bullets[0], "Reduced p95 latency by 30%");
  }

  const badSyntax = parseAndNormalizeResumeJson("{not valid json");
  assert.equal(badSyntax.ok, false);

  const arrayTopLevel = parseAndNormalizeResumeJson("[1, 2, 3]");
  assert.equal(arrayTopLevel.ok, false);
});

test("resolveTemplateConfig resolves signature editorial templates and legacy aliases", () => {
  assert.equal(resolveTemplateConfig("classic-clean").id, "ats-classic");
  assert.equal(resolveTemplateConfig("minimal-ats").id, "ats-minimal");
  assert.equal(resolveTemplateConfig("executive-dark-banner").layoutType, "dark-banner");
  assert.equal(resolveTemplateConfig("warm-editorial-studio").layoutType, "warm-editorial");
  assert.equal(resolveTemplateConfig("left-rail-editorial").layoutType, "left-label");
  assert.equal(resolveTemplateConfig("ux-expertise-grid").layoutType, "ux-grid");
  assert.equal(resolveTemplateConfig("split-light-sidebar").layoutType, "split-sidebar");
  assert.ok(templatesListRegistry.length >= 50);

  for (const tpl of templatesListRegistry) {
    const theme = getPdfTheme(tpl.id);
    assert.equal(theme.templateId, tpl.id);
    assert.equal(theme.layoutType, tpl.layoutType);
  }
});

test("toPdfSafeText strips unsupported WinAnsi characters cleanly without losing readable text", () => {
  const dirty = "📞 +1-555 • Built API → 40% faster — ₹50k\tbudget\nLine 2";
  const safe = toPdfSafeText(dirty);
  assert.ok(!safe.includes("📞"));
  assert.ok(safe.includes("+1-555"));
  assert.ok(safe.includes("-> 40% faster - INR 50k budget"));
  assert.ok(safe.includes("Line 2"));
});

test("generateResumePdfBuffer compiles valid multi-layout PDFs across editorial, sidebar, dark-banner, and developer templates", async () => {
  const starter = createStarterResumeData("Morgan Maxwell", "morgan@example.com");
  starter.summary = "Built distributed APIs → 99.9% uptime — handled ₹10M+ volume 📞";
  starter.projects[0]?.bullets.push("Added automated schema validation & integration tests");

  const templateIds = [
    "ats-classic",
    "executive-dark-banner",
    "warm-editorial-studio",
    "left-rail-editorial",
    "ux-expertise-grid",
    "creative-sidebar",
    "developer-dark",
    "compact-one-page",
  ];

  for (const tid of templateIds) {
    const bytes = await generateResumePdfBuffer({
      data: normalizeResumeData(starter),
      templateId: tid,
    });
    assert.ok(bytes.byteLength > 1200, `Expected non-trivial PDF for ${tid}, got ${bytes.byteLength}`);
    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    assert.equal(header, "%PDF-", `Invalid PDF header for ${tid}`);
  }
});
