export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

function toAsciiSafe(text: string): string {
  return text.replace(/[^\x20-\x7E\n]/g, " ").replace(/\s+/g, " ").trim();
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const analysis = await prisma.resumeAnalysis.findFirst({
      where: { id, userId: user.id },
      include: {
        resume: { select: { title: true, fileName: true } },
        jobDescription: { select: { title: true, company: true } },
      },
    });

    if (!analysis) {
      return NextResponse.json({ error: "Analysis report not found." }, { status: 404 });
    }

    const doc = await PDFDocument.create();
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const margin = 48;
    const maxWidth = pageWidth - margin * 2;

    let page: PDFPage = doc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;

    const addNewPage = () => {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    };

    const ensureSpace = (needed: number) => {
      if (y - needed < margin + 16) {
        addNewPage();
      }
    };

    const wrap = (text: string, size: number, font: PDFFont): string[] => {
      const cleaned = toAsciiSafe(text);
      if (!cleaned) return [];
      const words = cleaned.split(" ");
      const lines: string[] = [];
      let current = "";
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(test, size) > maxWidth) {
          if (current) lines.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);
      return lines;
    };

    const drawHeading = (text: string) => {
      ensureSpace(28);
      y -= 8;
      page.drawText(toAsciiSafe(text), {
        x: margin,
        y,
        size: 12,
        font: fontBold,
        color: rgb(0.03, 0.45, 0.32),
      });
      y -= 5;
      page.drawLine({
        start: { x: margin, y },
        end: { x: pageWidth - margin, y },
        thickness: 0.75,
        color: rgb(0.8, 0.85, 0.83),
      });
      y -= 14;
    };

    const drawParagraph = (text: string, size = 10, bold = false) => {
      const font = bold ? fontBold : fontRegular;
      for (const line of wrap(text, size, font)) {
        ensureSpace(14);
        page.drawText(line, {
          x: margin,
          y,
          size,
          font,
          color: rgb(0.12, 0.14, 0.16),
        });
        y -= 13;
      }
      y -= 4;
    };

    const drawBulletList = (title: string, items: unknown) => {
      const arr = Array.isArray(items)
        ? items.map((item) => String(item)).filter(Boolean)
        : [];
      if (arr.length === 0) return;
      drawHeading(title);
      for (const item of arr) {
        for (const [idx, line] of wrap(`- ${item}`, 9.5, fontRegular).entries()) {
          ensureSpace(14);
          page.drawText(line, {
            x: idx === 0 ? margin : margin + 10,
            y,
            size: 9.5,
            font: fontRegular,
            color: rgb(0.16, 0.19, 0.22),
          });
          y -= 12.5;
        }
      }
      y -= 4;
    };

    // Header
    page.drawText("SkillBridge AI - Intelligence Report", {
      x: margin,
      y,
      size: 18,
      font: fontBold,
      color: rgb(0.03, 0.45, 0.32),
    });
    y -= 20;

    const resumeName = analysis.resume?.fileName || analysis.resume?.title || "Resume";
    const isJobMatch = analysis.type === "JOB_MATCH";
    const reportScore = isJobMatch ? analysis.matchPercentage ?? analysis.score ?? 0 : analysis.score ?? 0;

    drawParagraph(
      `Report Type: ${isJobMatch ? "Resume vs Job Match Analysis" : "ATS & Resume Intelligence Scan"}`,
      10,
      true
    );
    drawParagraph(`Resume: ${resumeName}`);
    if (analysis.jobDescription?.title) {
      drawParagraph(
        `Target Job: ${analysis.jobDescription.title}${
          analysis.jobDescription.company ? ` (${analysis.jobDescription.company})` : ""
        }`
      );
    }
    drawParagraph(
      `Overall Heuristic/AI Score: ${reportScore}/100 | Generated: ${analysis.createdAt.toISOString().slice(0, 10)}`,
      10,
      true
    );
    drawParagraph(
      "Note: ATS heuristic checks and AI estimates are educational decision-support guidance and do not guarantee third-party ATS outcomes or hiring decisions.",
      8.5
    );

    if (analysis.summary) {
      drawHeading("Executive Summary");
      drawParagraph(analysis.summary, 10);
    }

    if (isJobMatch) {
      drawBulletList("Matching Skills", analysis.matchingSkills);
      drawBulletList("Missing Skills", analysis.missingSkills);
      drawBulletList("Recommended Keywords", analysis.recommendedKeywords);
      drawBulletList("Actionable Improvements", analysis.improvementPoints);
    } else {
      drawBulletList("Key Strengths", analysis.strengths);
      drawBulletList("Detected Weaknesses", analysis.weaknesses);
      drawBulletList("Missing Keywords", analysis.missingKeywords);
      drawBulletList("Skills Identified", analysis.skillsFound);
      drawBulletList("Suggested Skills to Develop", analysis.skillsToAdd);
      drawBulletList("Improvement Suggestions", analysis.suggestions);
    }

    const pdfBytes = await doc.save();
    const safeTitle = toAsciiSafe(resumeName).replace(/[^a-zA-Z0-9_-]+/g, "_") || "report";

    return new Response(new Uint8Array(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="SkillBridge_${safeTitle}_Report.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Analysis PDF export error:", err);
    return NextResponse.json(
      { error: "Unable to export analysis PDF report." },
      { status: 500 }
    );
  }
}
