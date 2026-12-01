import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { buildCsvDocument } from "../analytics/summary";
import { redactSecretsInText } from "./secret-scanner";
import { GITHUB_RUBRIC_VERSION, normalizeFindingSeverity } from "./rubric";
import type { NormalizedPortfolioRepo } from "./portfolio";

export interface ExportableScanRecord {
  id: string;
  owner: string;
  repo: string;
  repoUrl: string;
  defaultBranch: string;
  visibility: string;
  primaryLanguage: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  license: string | null;
  status: string;
  rubricVersion?: string | null;
  overallScore: number;
  categoryScores: Record<string, number> | null;
  summary: string | null;
  architectureNotes: string | null;
  codebaseMetrics: Record<string, unknown> | null;
  aiModel: string | null;
  createdAt: string | Date;
  findings: Array<{
    id: string;
    category: string;
    severity: string;
    source?: string;
    confidence?: string;
    reviewStatus?: string;
    title: string;
    description: string;
    filePath: string | null;
    lineNumber: number | null;
    redactedExcerpt?: string | null;
    remediation: string | null;
  }>;
}

export function sanitizeScanForJsonExport(scan: ExportableScanRecord) {
  return {
    exportedAt: new Date().toISOString(),
    repository: `${scan.owner}/${scan.repo}`,
    repoUrl: scan.repoUrl,
    defaultBranch: scan.defaultBranch,
    visibility: scan.visibility,
    primaryLanguage: scan.primaryLanguage ?? "UNAVAILABLE",
    stars: scan.stars,
    forks: scan.forks,
    openIssues: scan.openIssues,
    license: scan.license ?? "UNAVAILABLE",
    scanId: scan.id,
    scanStatus: scan.status,
    scanTimestamp:
      scan.createdAt instanceof Date ? scan.createdAt.toISOString() : scan.createdAt,
    rubricVersion: scan.rubricVersion || GITHUB_RUBRIC_VERSION,
    overallScore: scan.status === "COMPLETED" ? scan.overallScore : null,
    categoryScores: scan.status === "COMPLETED" ? scan.categoryScores : null,
    aiModel: scan.aiModel ?? "UNAVAILABLE",
    summary: scan.summary ? redactSecretsInText(scan.summary) : null,
    architectureNotes: scan.architectureNotes
      ? redactSecretsInText(scan.architectureNotes)
      : null,
    methodologyAndLimitations: {
      weights: {
        documentation: "22%",
        engineering: "25%",
        testingPresence: "20%",
        securityHygiene: "23%",
        structure: "10%",
      },
      notes: [
        "Detected test files indicate file presence only, not execution pass rate or coverage unless measured.",
        "Detected CI workflow files do not prove CI health without verified Actions runs.",
        "Missing LICENSE files are informational notices, not security vulnerabilities.",
        "All credential excerpts are redacted; raw secrets are never exported.",
      ],
    },
    findings: scan.findings.map((f) => ({
      id: f.id,
      category: f.category,
      severity: normalizeFindingSeverity(f.severity),
      source: f.source || "DETERMINISTIC",
      confidence: f.confidence || "HIGH",
      reviewStatus: f.reviewStatus || "OPEN",
      title: redactSecretsInText(f.title),
      description: redactSecretsInText(f.description),
      filePath: f.filePath,
      lineNumber: f.lineNumber,
      redactedExcerpt: f.redactedExcerpt ? redactSecretsInText(f.redactedExcerpt) : null,
      remediation: f.remediation ? redactSecretsInText(f.remediation) : null,
    })),
  };
}

export function buildPortfolioCsvExport(repos: NormalizedPortfolioRepo[]): string {
  const headers = [
    "Owner",
    "Repository",
    "GitHub URL",
    "Visibility",
    "Fork",
    "Archived",
    "Default Branch",
    "Primary Language",
    "Size (KB - GitHub Reported)",
    "Stars",
    "Forks",
    "Open Issues",
    "Scan Status",
    "Scan Timestamp",
    "Rubric Version",
    "Overall Score (0-100)",
    "Documentation",
    "Engineering",
    "Testing Presence",
    "Security Hygiene",
    "Structure",
    "Active Critical/High Findings",
    "Total Findings",
    "Last Updated",
  ];

  const rows = repos.map((r) => {
    const assessed = r.scanStatus === "COMPLETED" && r.overallScore !== null;
    return [
      r.owner,
      r.repo,
      r.repoUrl,
      r.visibility,
      r.isFork ? "Yes" : "No",
      r.isArchived ? "Yes" : "No",
      r.defaultBranch,
      r.primaryLanguage ?? "UNAVAILABLE",
      r.sizeKb !== null ? r.sizeKb : "UNAVAILABLE",
      r.stars,
      r.forks,
      r.openIssues !== null ? r.openIssues : "UNAVAILABLE",
      r.scanStatus,
      r.scannedAt ?? "UNAVAILABLE",
      r.rubricVersion ?? "UNAVAILABLE",
      assessed ? r.overallScore : "UNAVAILABLE",
      assessed && r.categoryScores ? r.categoryScores.documentation : "UNAVAILABLE",
      assessed && r.categoryScores ? r.categoryScores.engineering : "UNAVAILABLE",
      assessed && r.categoryScores ? r.categoryScores.testing : "UNAVAILABLE",
      assessed && r.categoryScores ? r.categoryScores.security : "UNAVAILABLE",
      assessed && r.categoryScores ? r.categoryScores.structure : "UNAVAILABLE",
      assessed ? r.findingsSummary.critical + r.findingsSummary.high : "UNAVAILABLE",
      assessed ? r.findingsSummary.total : "UNAVAILABLE",
      r.repoUpdatedAt ?? "UNAVAILABLE",
    ];
  });

  return buildCsvDocument(headers, rows);
}

function wrapPdfLines(text: string, maxWidth: number, fontSize: number, font: PDFFont): string[] {
  const safe = redactSecretsInText(text || "").replace(/[^\x20-\x7E\n]/g, " ");
  const out: string[] = [];
  for (const para of safe.split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) > maxWidth && current) {
        out.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

export async function generateGitHubScanPdfBuffer(
  scan: ExportableScanRecord
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;

  let page: PDFPage = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 20) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawTextLine = (
    line: string,
    opts?: { size?: number; bold?: boolean; color?: [number, number, number]; gap?: number }
  ) => {
    const size = opts?.size ?? 10;
    const font = opts?.bold ? fontBold : fontRegular;
    const [r, g, b] = opts?.color ?? [0.12, 0.16, 0.14];
    const wrapped = wrapPdfLines(line, maxWidth, size, font);
    for (const w of wrapped) {
      ensureSpace(size + 5);
      page.drawText(w, { x: margin, y, size, font, color: rgb(r, g, b) });
      y -= size + 4;
    }
    if (opts?.gap) y -= opts.gap;
  };

  drawTextLine("SkillBridge AI — GitHub Repository Intelligence Report", {
    size: 16,
    bold: true,
    color: [0.02, 0.45, 0.34],
    gap: 4,
  });
  drawTextLine(`Repository: ${scan.owner}/${scan.repo}`, { size: 13, bold: true });
  drawTextLine(`GitHub URL: ${scan.repoUrl}`, { size: 9, color: [0.3, 0.35, 0.32] });
  drawTextLine(
    `Branch: ${scan.defaultBranch} | Visibility: ${scan.visibility} | Primary Language: ${
      scan.primaryLanguage || "UNAVAILABLE"
    }`,
    { size: 9 }
  );
  drawTextLine(
    `Scan Status: ${scan.status} | Rubric Version: ${
      scan.rubricVersion || GITHUB_RUBRIC_VERSION
    } | Scan Timestamp: ${
      scan.createdAt instanceof Date ? scan.createdAt.toISOString() : scan.createdAt
    }`,
    { size: 9, gap: 8 }
  );

  drawTextLine("Rubric Evaluation Scores", { size: 12, bold: true, gap: 2 });
  if (scan.status === "COMPLETED") {
    drawTextLine(`Overall Rubric Score: ${scan.overallScore}/100`, { size: 11, bold: true });
    const scores = scan.categoryScores || {};
    drawTextLine(
      `Documentation (22%): ${scores.documentation ?? "UNAVAILABLE"}/100 | Engineering & CI (25%): ${
        scores.engineering ?? "UNAVAILABLE"
      }/100 | Testing Presence (20%): ${scores.testing ?? "UNAVAILABLE"}/100`,
      { size: 9 }
    );
    drawTextLine(
      `Security Hygiene (23%): ${scores.security ?? "UNAVAILABLE"}/100 | Structure (10%): ${
        scores.structure ?? "UNAVAILABLE"
      }/100`,
      { size: 9, gap: 6 }
    );
  } else {
    drawTextLine("Overall Rubric Score: UNAVAILABLE (scan did not complete).", {
      size: 10,
      gap: 6,
    });
  }

  if (scan.summary) {
    drawTextLine("Summary", { size: 12, bold: true, gap: 2 });
    drawTextLine(scan.summary, { size: 9, gap: 6 });
  }

  if (scan.architectureNotes) {
    drawTextLine("Architecture Notes", { size: 12, bold: true, gap: 2 });
    drawTextLine(scan.architectureNotes, { size: 9, gap: 6 });
  }

  drawTextLine(`Findings (${scan.findings.length}) — Sensitive Values Redacted`, {
    size: 12,
    bold: true,
    gap: 2,
  });

  if (scan.findings.length === 0) {
    drawTextLine("No findings recorded.", { size: 9, gap: 6 });
  } else {
    for (const f of scan.findings.slice(0, 40)) {
      const sev = normalizeFindingSeverity(f.severity);
      const loc = f.filePath ? `${f.filePath}${f.lineNumber ? `:${f.lineNumber}` : ""}` : "General";
      drawTextLine(`[${sev}] ${f.title} (${f.category} • ${loc})`, { size: 9, bold: true });
      drawTextLine(f.description, { size: 8.5, color: [0.25, 0.3, 0.28] });
      if (f.remediation) {
        drawTextLine(`Remediation: ${f.remediation}`, { size: 8.5, gap: 3 });
      }
    }
  }

  drawTextLine("Methodology & Limitations", { size: 11, bold: true, gap: 2 });
  drawTextLine(
    "Scores use a deterministic weighted rubric (Doc 22%, Eng 25%, Testing 20%, Security 23%, Structure 10%). Test presence does not verify execution pass rates or coverage; workflow files do not prove CI health; missing LICENSE is informational.",
    { size: 8.5, color: [0.3, 0.35, 0.32] }
  );

  return doc.save();
}
