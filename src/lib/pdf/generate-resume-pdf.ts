import { PDFDocument, type PDFFont, type PDFPage, type RGB, StandardFonts, rgb } from "pdf-lib";
import type { StructuredResumeData } from "../../components/resume-templates/types";
import { normalizeResumeData, normalizeStringArray } from "../resume-normalizer";
import { getPdfTheme, type PdfRgb } from "./pdf-template-themes";

function toRgb(c: PdfRgb): RGB {
  return rgb(c.r, c.g, c.b);
}

/**
 * Normalizes text so pdf-lib WinAnsi standard fonts never throw encoding errors.
 */
export function toPdfSafeText(input: unknown): string {
  if (input === null || input === undefined) return "";
  const str = String(input)
    .replace(/[\r\t]+/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/\u2192/g, "->")
    .replace(/\u20B9/g, "INR ");

  let out = "";
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code === 10 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
      out += str[i];
    }
  }
  return out.replace(/ +/g, " ").trim();
}

function cleanUrl(u: string): string {
  return u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

function safeWidth(font: PDFFont, text: string, size: number): number {
  try {
    return font.widthOfTextAtSize(text, size);
  } catch {
    return text.length * size * 0.5;
  }
}

function wrapText(text: string, maxWidth: number, fontSize: number, font: PDFFont): string[] {
  const safe = toPdfSafeText(text);
  if (!safe) return [];
  const paragraphs = safe.split("\n");
  const allLines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    const words = trimmed.split(" ");
    let currentLine = "";

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (safeWidth(font, candidate, fontSize) <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          allLines.push(currentLine);
          currentLine = "";
        }
        // Break overly long single tokens (e.g., long URLs) cleanly
        if (safeWidth(font, word, fontSize) > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (safeWidth(font, chunk + ch, fontSize) > maxWidth && chunk) {
              allLines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }
    if (currentLine) {
      allLines.push(currentLine);
    }
  }
  return allLines;
}

export async function generateResumePdfBuffer({
  data: inputData,
  templateId,
}: {
  data: StructuredResumeData;
  templateId?: string;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const normalizedInput = normalizeResumeData(inputData);

  const hasNoData =
    !normalizedInput.personalInfo.fullName &&
    !normalizedInput.personalInfo.email &&
    !normalizedInput.summary &&
    normalizedInput.experience.length === 0 &&
    normalizedInput.projects.length === 0 &&
    normalizedInput.education.length === 0;

  const data = hasNoData
    ? normalizeResumeData({
        personalInfo: {
          fullName: "Resume Profile",
          jobTitle: "Generated with SkillBridge AI",
          email: "info@skillbridge.ai",
        },
        summary: "Add resume details in the editor to populate and improve this document.",
      })
    : normalizedInput;

  const theme = getPdfTheme(templateId);

  const fontRegular = await doc.embedFont(
    theme.fontStyle === "serif"
      ? StandardFonts.TimesRoman
      : theme.fontStyle === "mono"
      ? StandardFonts.Courier
      : StandardFonts.Helvetica
  );
  const fontBold = await doc.embedFont(
    theme.fontStyle === "serif"
      ? StandardFonts.TimesRomanBold
      : theme.fontStyle === "mono"
      ? StandardFonts.CourierBold
      : StandardFonts.HelveticaBold
  );
  const fontItalic = await doc.embedFont(
    theme.fontStyle === "serif"
      ? StandardFonts.TimesRomanItalic
      : theme.fontStyle === "mono"
      ? StandardFonts.CourierOblique
      : StandardFonts.HelveticaOblique
  );

  const pageWidth = 595.276;
  const pageHeight = 841.89;
  const isCompact = theme.layoutType === "compact";
  const marginLeft = isCompact ? 34 : 42;
  const marginRight = isCompact ? 34 : 42;
  const marginTop = isCompact ? 36 : 44;
  const marginBottom = isCompact ? 36 : 44;
  const contentWidth = pageWidth - marginLeft - marginRight;

  const paintPageBackground = (p: PDFPage) => {
    if (theme.layoutType === "warm-editorial") {
      p.drawRectangle({
        x: 0,
        y: 0,
        width: pageWidth,
        height: pageHeight,
        color: toRgb(theme.backgroundColor),
      });
    } else if (theme.layoutType === "sidebar") {
      p.drawRectangle({
        x: 0,
        y: 0,
        width: 185,
        height: pageHeight,
        color: toRgb(theme.primaryColor),
      });
    }
  };

  let page = doc.addPage([pageWidth, pageHeight]);
  paintPageBackground(page);
  let y = pageHeight - marginTop;

  const drawFooterOnPage = (p: PDFPage) => {
    const footerText = "Generated with SkillBridge AI";
    const size = 7.5;
    const textWidth = safeWidth(fontRegular, footerText, size);
    const xPos =
      theme.layoutType === "sidebar"
        ? 185 + (pageWidth - 185 - textWidth) / 2
        : (pageWidth - textWidth) / 2;
    p.drawText(footerText, {
      x: xPos,
      y: 20,
      size,
      font: fontRegular,
      color: toRgb(theme.mutedColor),
    });
  };

  const addNewPage = () => {
    drawFooterOnPage(page);
    page = doc.addPage([pageWidth, pageHeight]);
    paintPageBackground(page);
    y = pageHeight - marginTop;
  };

  const checkSpace = (needed: number) => {
    if (y - needed < marginBottom) {
      addNewPage();
    }
  };

  const drawSafe = (
    p: PDFPage,
    text: string,
    opts: { x: number; y: number; font: PDFFont; size: number; color: RGB }
  ) => {
    const safe = toPdfSafeText(text);
    if (!safe) return;
    p.drawText(safe, {
      x: opts.x,
      y: opts.y,
      font: opts.font,
      size: opts.size,
      color: opts.color,
    });
  };

  const personal = data.personalInfo;
  const fullName = toPdfSafeText(personal.fullName) || "Candidate Name";
  const jobTitle = toPdfSafeText(personal.jobTitle);
  const contactParts = [
    toPdfSafeText(personal.phone),
    toPdfSafeText(personal.email),
    toPdfSafeText(personal.location),
    cleanUrl(toPdfSafeText(personal.linkedin)),
    cleanUrl(toPdfSafeText(personal.github)),
    cleanUrl(toPdfSafeText(personal.portfolio)),
  ].filter(Boolean);

  const allSkillsFlat = [
    ...data.skills.frontend,
    ...data.skills.backend,
    ...data.skills.database,
    ...data.skills.tools,
    ...data.skills.other,
  ]
    .map(toPdfSafeText)
    .filter(Boolean);

  const bodySize = isCompact ? 8.5 : 9;
  const lineH = isCompact ? 11 : 12;

  // =========================================================================
  // LAYOUT A: COLORED SIDEBAR (Two-column full-height left sidebar)
  // =========================================================================
  if (theme.layoutType === "sidebar") {
    const leftX = 20;
    const leftW = 148;
    const rightX = 205;
    const rightW = pageWidth - rightX - 32;
    let leftY = pageHeight - 40;
    y = pageHeight - 40;

    const white = rgb(1, 1, 1);
    const softWhite = rgb(0.9, 0.94, 0.98);

    // Left Column Content
    for (const line of wrapText(fullName, leftW, 15, fontBold)) {
      drawSafe(page, line, { x: leftX, y: leftY, font: fontBold, size: 15, color: white });
      leftY -= 18;
    }
    if (jobTitle) {
      for (const line of wrapText(jobTitle.toUpperCase(), leftW, 8.5, fontBold)) {
        drawSafe(page, line, { x: leftX, y: leftY, font: fontBold, size: 8.5, color: softWhite });
        leftY -= 11;
      }
    }
    leftY -= 10;

    const drawLeftHeading = (title: string) => {
      drawSafe(page, title.toUpperCase(), { x: leftX, y: leftY, font: fontBold, size: 8.5, color: white });
      leftY -= 4;
      page.drawLine({
        start: { x: leftX, y: leftY },
        end: { x: leftX + leftW, y: leftY },
        thickness: 0.7,
        color: softWhite,
      });
      leftY -= 11;
    };

    if (contactParts.length > 0) {
      drawLeftHeading("Contact");
      for (const item of contactParts) {
        for (const l of wrapText(item, leftW, 8, fontRegular)) {
          if (leftY < 40) break;
          drawSafe(page, l, { x: leftX, y: leftY, font: fontRegular, size: 8, color: white });
          leftY -= 10.5;
        }
      }
      leftY -= 8;
    }

    const skillEntries = Object.entries(data.skills).filter(([, list]) => list.length > 0);
    if (skillEntries.length > 0 && leftY > 70) {
      drawLeftHeading("Skills");
      for (const [cat, list] of skillEntries) {
        const txt = `${cat.toUpperCase()}: ${list.map(toPdfSafeText).join(", ")}`;
        for (const l of wrapText(txt, leftW, 7.8, fontRegular)) {
          if (leftY < 40) break;
          drawSafe(page, l, { x: leftX, y: leftY, font: fontRegular, size: 7.8, color: white });
          leftY -= 10;
        }
        leftY -= 2;
      }
      leftY -= 6;
    }

    if (data.education.length > 0 && leftY > 70) {
      drawLeftHeading("Education");
      for (const edu of data.education) {
        for (const l of wrapText(edu.degree, leftW, 8, fontBold)) {
          if (leftY < 40) break;
          drawSafe(page, l, { x: leftX, y: leftY, font: fontBold, size: 8, color: white });
          leftY -= 10;
        }
        for (const l of wrapText(`${edu.institution} ${edu.year ? `(${edu.year})` : ""}`, leftW, 7.8, fontRegular)) {
          if (leftY < 40) break;
          drawSafe(page, l, { x: leftX, y: leftY, font: fontRegular, size: 7.8, color: softWhite });
          leftY -= 10;
        }
        leftY -= 4;
      }
    }

    if (data.languages.length > 0 && leftY > 60) {
      leftY -= 4;
      drawLeftHeading("Languages");
      for (const l of wrapText(data.languages.join(", "), leftW, 7.8, fontRegular)) {
        if (leftY < 40) break;
        drawSafe(page, l, { x: leftX, y: leftY, font: fontRegular, size: 7.8, color: white });
        leftY -= 10;
      }
    }

    // Right Column Content
    const drawRightSection = (title: string) => {
      checkSpace(28);
      y -= 6;
      drawSafe(page, title.toUpperCase(), {
        x: rightX,
        y,
        font: fontBold,
        size: 10,
        color: toRgb(theme.primaryColor),
      });
      y -= 4;
      page.drawLine({
        start: { x: rightX, y },
        end: { x: rightX + rightW, y },
        thickness: 1.2,
        color: toRgb(theme.primaryColor),
      });
      y -= 11;
    };

    if (data.summary) {
      drawRightSection("About Me");
      for (const l of wrapText(data.summary, rightW, bodySize, fontRegular)) {
        checkSpace(lineH);
        drawSafe(page, l, { x: rightX, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
        y -= lineH;
      }
      y -= 6;
    }

    if (data.experience.length > 0) {
      drawRightSection("Professional Experience");
      for (const exp of data.experience) {
        checkSpace(34);
        const roleTxt = `${toPdfSafeText(exp.role)} - ${toPdfSafeText(exp.company)}`;
        const dateTxt = `${toPdfSafeText(exp.startDate)} - ${toPdfSafeText(exp.endDate)}`;
        const dW = safeWidth(fontRegular, dateTxt, 8);
        drawSafe(page, roleTxt, { x: rightX, y, font: fontBold, size: 9.2, color: toRgb(theme.headingColor) });
        drawSafe(page, dateTxt, { x: rightX + rightW - dW, y, font: fontRegular, size: 8, color: toRgb(theme.mutedColor) });
        y -= 11;
        if (exp.location) {
          drawSafe(page, exp.location, { x: rightX, y, font: fontItalic, size: 8, color: toRgb(theme.primaryColor) });
          y -= 10;
        }
        for (const bullet of normalizeStringArray(exp.bullets)) {
          const wrapped = wrapText(bullet, rightW - 12, 8.6, fontRegular);
          for (let bi = 0; bi < wrapped.length; bi++) {
            checkSpace(11);
            if (bi === 0) {
              drawSafe(page, "*", { x: rightX + 3, y, font: fontBold, size: 8.6, color: toRgb(theme.primaryColor) });
            }
            drawSafe(page, wrapped[bi], { x: rightX + 12, y, font: fontRegular, size: 8.6, color: toRgb(theme.textColor) });
            y -= 11;
          }
        }
        y -= 5;
      }
    }

    if (data.projects.length > 0) {
      drawRightSection("Key Projects");
      for (const proj of data.projects) {
        checkSpace(28);
        drawSafe(page, proj.name, { x: rightX, y, font: fontBold, size: 9.2, color: toRgb(theme.headingColor) });
        y -= 11;
        if (proj.techStack.length > 0) {
          drawSafe(page, proj.techStack.join(", "), { x: rightX, y, font: fontItalic, size: 8, color: toRgb(theme.primaryColor) });
          y -= 10;
        }
        for (const l of wrapText(proj.description, rightW, 8.6, fontRegular)) {
          checkSpace(11);
          drawSafe(page, l, { x: rightX, y, font: fontRegular, size: 8.6, color: toRgb(theme.textColor) });
          y -= 11;
        }
        for (const bullet of normalizeStringArray(proj.bullets)) {
          const wrapped = wrapText(bullet, rightW - 12, 8.5, fontRegular);
          for (let bi = 0; bi < wrapped.length; bi++) {
            checkSpace(11);
            if (bi === 0) drawSafe(page, "*", { x: rightX + 3, y, font: fontBold, size: 8.5, color: toRgb(theme.primaryColor) });
            drawSafe(page, wrapped[bi], { x: rightX + 12, y, font: fontRegular, size: 8.5, color: toRgb(theme.textColor) });
            y -= 11;
          }
        }
        y -= 5;
      }
    }

    if (data.certifications.length > 0 || data.achievements.length > 0) {
      drawRightSection("Certifications & Achievements");
      for (const cert of data.certifications) {
        const line = `* ${toPdfSafeText(cert.name)}${cert.issuer ? ` - ${toPdfSafeText(cert.issuer)}` : ""}${cert.year ? ` (${toPdfSafeText(cert.year)})` : ""}`;
        for (const l of wrapText(line, rightW, 8.5, fontRegular)) {
          checkSpace(11);
          drawSafe(page, l, { x: rightX, y, font: fontRegular, size: 8.5, color: toRgb(theme.textColor) });
          y -= 11;
        }
      }
      for (const ach of data.achievements) {
        for (const l of wrapText(`* ${ach}`, rightW, 8.5, fontRegular)) {
          checkSpace(11);
          drawSafe(page, l, { x: rightX, y, font: fontRegular, size: 8.5, color: toRgb(theme.textColor) });
          y -= 11;
        }
      }
    }

    drawFooterOnPage(page);
    return await doc.save();
  }

  // =========================================================================
  // LAYOUT B: SINGLE-COLUMN & STRUCTURED EDITORIAL LAYOUTS
  // =========================================================================

  // Header Variants
  if (theme.layoutType === "dark-banner") {
    const bannerH = 92;
    page.drawRectangle({
      x: 0,
      y: pageHeight - bannerH,
      width: pageWidth,
      height: bannerH,
      color: rgb(0.078, 0.094, 0.122),
    });
    let hy = pageHeight - 32;
    drawSafe(page, fullName.toUpperCase(), { x: marginLeft, y: hy, font: fontBold, size: 20, color: rgb(1, 1, 1) });
    hy -= 16;
    if (jobTitle) {
      drawSafe(page, jobTitle, { x: marginLeft, y: hy, font: fontRegular, size: 10.5, color: rgb(0.8, 0.85, 0.9) });
      hy -= 15;
    }
    if (contactParts.length > 0) {
      for (const l of wrapText(contactParts.join("  |  "), contentWidth, 8.2, fontRegular)) {
        drawSafe(page, l, { x: marginLeft, y: hy, font: fontRegular, size: 8.2, color: rgb(0.9, 0.92, 0.95) });
        hy -= 11;
      }
    }
    y = pageHeight - bannerH - 18;
  } else if (theme.layoutType === "warm-editorial") {
    const initials = fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || "")
      .join("") || "SB";
    const boxSize = 46;
    page.drawRectangle({
      x: pageWidth - marginRight - boxSize,
      y: pageHeight - marginTop - boxSize + 6,
      width: boxSize,
      height: boxSize,
      color: rgb(0.15, 0.17, 0.16),
    });
    const initW = safeWidth(fontBold, initials, 15);
    drawSafe(page, initials, {
      x: pageWidth - marginRight - boxSize + (boxSize - initW) / 2,
      y: pageHeight - marginTop - 22,
      font: fontBold,
      size: 15,
      color: rgb(0.93, 0.92, 0.89),
    });

    drawSafe(page, fullName, { x: marginLeft, y, font: fontBold, size: 22, color: toRgb(theme.headingColor) });
    y -= 17;
    if (jobTitle) {
      drawSafe(page, jobTitle.toUpperCase(), { x: marginLeft, y, font: fontBold, size: 9.5, color: toRgb(theme.mutedColor) });
      y -= 13;
    }
    for (const l of wrapText(contactParts.join("  •  "), contentWidth - 60, 8.5, fontRegular)) {
      drawSafe(page, l, { x: marginLeft, y, font: fontRegular, size: 8.5, color: toRgb(theme.mutedColor) });
      y -= 11;
    }
    y -= 6;
    page.drawLine({
      start: { x: marginLeft, y },
      end: { x: pageWidth - marginRight, y },
      thickness: 1,
      color: toRgb(theme.borderColor),
    });
    y -= 14;
  } else if (theme.layoutType === "developer") {
    const boxH = 74;
    page.drawRectangle({
      x: marginLeft,
      y: y - boxH + 14,
      width: contentWidth,
      height: boxH,
      color: rgb(0.06, 0.09, 0.16),
    });
    let hy = y;
    drawSafe(page, "// profile.config.json", { x: marginLeft + 12, y: hy, font: fontRegular, size: 8, color: rgb(0.2, 0.83, 0.6) });
    hy -= 16;
    drawSafe(page, fullName, { x: marginLeft + 12, y: hy, font: fontBold, size: 17, color: rgb(1, 1, 1) });
    hy -= 13;
    if (jobTitle) {
      drawSafe(page, jobTitle, { x: marginLeft + 12, y: hy, font: fontBold, size: 9.5, color: rgb(0.22, 0.74, 0.97) });
      hy -= 12;
    }
    for (const l of wrapText(contactParts.join("  |  "), contentWidth - 24, 8, fontRegular)) {
      drawSafe(page, l, { x: marginLeft + 12, y: hy, font: fontRegular, size: 8, color: rgb(0.8, 0.84, 0.88) });
      hy -= 10;
    }
    y = y - boxH;
  } else if (theme.layoutType === "modern" || theme.layoutType === "tech") {
    const startY = y + 10;
    drawSafe(page, fullName, { x: marginLeft + 12, y, font: fontBold, size: 20, color: toRgb(theme.primaryColor) });
    y -= 15;
    if (jobTitle) {
      drawSafe(page, jobTitle.toUpperCase(), { x: marginLeft + 12, y, font: fontBold, size: 9.5, color: toRgb(theme.headingColor) });
      y -= 13;
    }
    for (const l of wrapText(contactParts.join("  |  "), contentWidth - 14, 8.5, fontRegular)) {
      drawSafe(page, l, { x: marginLeft + 12, y, font: fontRegular, size: 8.5, color: toRgb(theme.mutedColor) });
      y -= 11;
    }
    page.drawRectangle({
      x: marginLeft,
      y: y + 4,
      width: 3.5,
      height: Math.max(24, startY - (y + 4)),
      color: toRgb(theme.primaryColor),
    });
    y -= 10;
  } else if (theme.layoutType === "corporate") {
    drawSafe(page, fullName.toUpperCase(), { x: marginLeft, y, font: fontBold, size: 19, color: toRgb(theme.primaryColor) });
    const rightCol = contactParts.slice(0, 3);
    let ry = y + 2;
    for (const rc of rightCol) {
      const rw = safeWidth(fontRegular, rc, 8);
      drawSafe(page, rc, { x: pageWidth - marginRight - rw, y: ry, font: fontRegular, size: 8, color: toRgb(theme.mutedColor) });
      ry -= 10;
    }
    y -= 15;
    if (jobTitle) {
      drawSafe(page, jobTitle, { x: marginLeft, y, font: fontBold, size: 10, color: toRgb(theme.mutedColor) });
      y -= 14;
    }
    y = Math.min(y, ry - 4);
    page.drawLine({ start: { x: marginLeft, y }, end: { x: pageWidth - marginRight, y }, thickness: 1.5, color: toRgb(theme.primaryColor) });
    page.drawLine({ start: { x: marginLeft, y: y - 2.5 }, end: { x: pageWidth - marginRight, y: y - 2.5 }, thickness: 0.6, color: toRgb(theme.primaryColor) });
    y -= 15;
  } else {
    // Centered ATS / Classic / Executive / Elegant / UX-Grid / Left-Label / Split-Sidebar
    const isLeftAlignedHeader =
      theme.layoutType === "left-label" ||
      theme.layoutType === "ux-grid" ||
      theme.layoutType === "split-sidebar";

    if (isLeftAlignedHeader) {
      drawSafe(page, fullName.toUpperCase(), { x: marginLeft, y, font: fontBold, size: 20, color: toRgb(theme.primaryColor) });
      y -= 15;
      if (jobTitle) {
        drawSafe(page, jobTitle, { x: marginLeft, y, font: fontBold, size: 10, color: toRgb(theme.headingColor) });
        y -= 13;
      }
      for (const l of wrapText(contactParts.join("  |  "), contentWidth, 8.5, fontRegular)) {
        drawSafe(page, l, { x: marginLeft, y, font: fontRegular, size: 8.5, color: toRgb(theme.mutedColor) });
        y -= 11;
      }
    } else {
      const nameW = safeWidth(fontBold, fullName.toUpperCase(), 20);
      drawSafe(page, fullName.toUpperCase(), { x: (pageWidth - nameW) / 2, y, font: fontBold, size: 20, color: toRgb(theme.headingColor) });
      y -= 15;
      if (jobTitle) {
        const titleW = safeWidth(fontBold, jobTitle.toUpperCase(), 10);
        drawSafe(page, jobTitle.toUpperCase(), { x: (pageWidth - titleW) / 2, y, font: fontBold, size: 10, color: toRgb(theme.primaryColor) });
        y -= 13;
      }
      for (const l of wrapText(contactParts.join("  •  "), contentWidth, 8.5, fontRegular)) {
        const lw = safeWidth(fontRegular, l, 8.5);
        drawSafe(page, l, { x: (pageWidth - lw) / 2, y, font: fontRegular, size: 8.5, color: toRgb(theme.mutedColor) });
        y -= 11;
      }
    }
    y -= 4;
    page.drawLine({
      start: { x: marginLeft, y },
      end: { x: pageWidth - marginRight, y },
      thickness: 1.5,
      color: toRgb(theme.primaryColor),
    });
    y -= 14;
  }

  // Shared section helper for single-column & left-label layouts
  const isLeftLabel = theme.layoutType === "left-label";
  const bodyX = isLeftLabel ? marginLeft + 115 : marginLeft;
  const bodyW = isLeftLabel ? contentWidth - 115 : contentWidth;

  const drawSectionHeader = (title: string) => {
    checkSpace(26);
    y -= 5;
    if (isLeftLabel) {
      page.drawLine({
        start: { x: marginLeft, y: y + 10 },
        end: { x: pageWidth - marginRight, y: y + 10 },
        thickness: 0.7,
        color: toRgb(theme.borderColor),
      });
      drawSafe(page, title.toUpperCase(), {
        x: marginLeft,
        y,
        font: fontBold,
        size: 8.8,
        color: toRgb(theme.primaryColor),
      });
      return;
    }

    const label = theme.layoutType === "developer" ? `>_ ${title}` : title.toUpperCase();
    drawSafe(page, label, {
      x: marginLeft,
      y,
      font: fontBold,
      size: 10,
      color: toRgb(theme.primaryColor),
    });
    y -= 4;
    page.drawLine({
      start: { x: marginLeft, y },
      end: { x: pageWidth - marginRight, y },
      thickness: 1.1,
      color: toRgb(theme.layoutType === "dark-banner" ? theme.primaryColor : theme.borderColor),
    });
    y -= 11;
  };

  // Summary
  if (data.summary) {
    drawSectionHeader("Professional Summary");
    for (const l of wrapText(data.summary, bodyW, bodySize, fontRegular)) {
      checkSpace(lineH);
      drawSafe(page, l, { x: bodyX, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
      y -= lineH;
    }
    y -= 6;
  }

  // UX Grid / Area of Expertise matrix
  if (theme.layoutType === "ux-grid" && allSkillsFlat.length > 0) {
    drawSectionHeader("Area of Expertise");
    const colW = bodyW / 3;
    const items = allSkillsFlat.slice(0, 12);
    for (let i = 0; i < items.length; i += 3) {
      checkSpace(lineH);
      for (let c = 0; c < 3 && i + c < items.length; c++) {
        drawSafe(page, items[i + c], { x: bodyX + c * colW, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
      }
      y -= lineH;
    }
    y -= 6;
  }

  // Experience
  if (data.experience.length > 0) {
    drawSectionHeader("Work Experience");
    for (const exp of data.experience) {
      checkSpace(32);
      const roleTxt = `${toPdfSafeText(exp.role)} - ${toPdfSafeText(exp.company)}`;
      const dateTxt = `${toPdfSafeText(exp.startDate)} - ${toPdfSafeText(exp.endDate)}`;
      const dateW = safeWidth(fontRegular, dateTxt, 8.3);
      drawSafe(page, roleTxt, { x: bodyX, y, font: fontBold, size: 9.5, color: toRgb(theme.headingColor) });
      drawSafe(page, dateTxt, { x: bodyX + bodyW - dateW, y, font: fontRegular, size: 8.3, color: toRgb(theme.mutedColor) });
      y -= 11.5;

      if (exp.location) {
        drawSafe(page, exp.location, { x: bodyX, y, font: fontItalic, size: 8.2, color: toRgb(theme.mutedColor) });
        y -= 10.5;
      }

      for (const bullet of normalizeStringArray(exp.bullets)) {
        const wrapped = wrapText(bullet, bodyW - 14, bodySize, fontRegular);
        for (let bi = 0; bi < wrapped.length; bi++) {
          checkSpace(lineH);
          if (bi === 0) {
            drawSafe(page, "*", { x: bodyX + 3, y, font: fontBold, size: bodySize, color: toRgb(theme.primaryColor) });
          }
          drawSafe(page, wrapped[bi], { x: bodyX + 13, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
          y -= lineH;
        }
      }
      y -= 5;
    }
  }

  // Projects
  if (data.projects.length > 0) {
    drawSectionHeader("Projects");
    for (const proj of data.projects) {
      checkSpace(28);
      const tech = proj.techStack.length > 0 ? `[${proj.techStack.map(toPdfSafeText).join(", ")}]` : "";
      drawSafe(page, proj.name, { x: bodyX, y, font: fontBold, size: 9.5, color: toRgb(theme.headingColor) });
      if (tech) {
        const techW = safeWidth(fontItalic, tech, 8.2);
        drawSafe(page, tech, { x: bodyX + bodyW - techW, y, font: fontItalic, size: 8.2, color: toRgb(theme.primaryColor) });
      }
      y -= 11.5;

      if (proj.description) {
        for (const l of wrapText(proj.description, bodyW, bodySize, fontRegular)) {
          checkSpace(lineH);
          drawSafe(page, l, { x: bodyX, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
          y -= lineH;
        }
      }

      for (const bullet of normalizeStringArray(proj.bullets)) {
        const wrapped = wrapText(bullet, bodyW - 14, bodySize, fontRegular);
        for (let bi = 0; bi < wrapped.length; bi++) {
          checkSpace(lineH);
          if (bi === 0) {
            drawSafe(page, "*", { x: bodyX + 3, y, font: fontBold, size: bodySize, color: toRgb(theme.primaryColor) });
          }
          drawSafe(page, wrapped[bi], { x: bodyX + 13, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
          y -= lineH;
        }
      }
      y -= 5;
    }
  }

  // Skills (2-column bullet grid for dark-banner / warm-editorial, categorized otherwise)
  if (allSkillsFlat.length > 0 && theme.layoutType !== "ux-grid") {
    drawSectionHeader("Skills");
    if (theme.layoutType === "dark-banner" || theme.layoutType === "warm-editorial") {
      const colW = bodyW / 2;
      const items = allSkillsFlat.slice(0, 16);
      for (let i = 0; i < items.length; i += 2) {
        checkSpace(lineH);
        drawSafe(page, `* ${items[i]}`, { x: bodyX, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
        if (i + 1 < items.length) {
          drawSafe(page, `* ${items[i + 1]}`, { x: bodyX + colW, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
        }
        y -= lineH;
      }
      y -= 5;
    } else {
      for (const [cat, list] of Object.entries(data.skills)) {
        if (list.length === 0) continue;
        const prefix = `${cat.toUpperCase()}: `;
        const fullLine = `${prefix}${list.map(toPdfSafeText).join(", ")}`;
        const lines = wrapText(fullLine, bodyW, bodySize, fontRegular);
        for (let i = 0; i < lines.length; i++) {
          checkSpace(lineH);
          if (i === 0 && lines[0].startsWith(prefix)) {
            const pW = safeWidth(fontBold, prefix, bodySize);
            drawSafe(page, prefix, { x: bodyX, y, font: fontBold, size: bodySize, color: toRgb(theme.primaryColor) });
            drawSafe(page, lines[0].slice(prefix.length), { x: bodyX + pW, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
          } else {
            drawSafe(page, lines[i], { x: bodyX, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
          }
          y -= lineH;
        }
      }
      y -= 5;
    }
  }

  // Education
  if (data.education.length > 0) {
    drawSectionHeader("Education");
    for (const edu of data.education) {
      checkSpace(22);
      const eduTxt = `${toPdfSafeText(edu.degree)} - ${toPdfSafeText(edu.institution)}${edu.score ? ` (${toPdfSafeText(edu.score)})` : ""}`;
      const yrTxt = toPdfSafeText(edu.year);
      const yrW = safeWidth(fontRegular, yrTxt, 8.3);
      drawSafe(page, eduTxt, { x: bodyX, y, font: fontBold, size: 9, color: toRgb(theme.headingColor) });
      if (yrTxt) {
        drawSafe(page, yrTxt, { x: bodyX + bodyW - yrW, y, font: fontRegular, size: 8.3, color: toRgb(theme.mutedColor) });
      }
      y -= 13;
    }
    y -= 4;
  }

  // Certifications, Achievements & Languages
  if (data.certifications.length > 0 || data.achievements.length > 0 || data.languages.length > 0) {
    drawSectionHeader("Certifications & Additional");
    for (const cert of data.certifications) {
      const line = `* ${toPdfSafeText(cert.name)}${cert.issuer ? ` - ${toPdfSafeText(cert.issuer)}` : ""}${cert.year ? ` (${toPdfSafeText(cert.year)})` : ""}`;
      for (const l of wrapText(line, bodyW, bodySize, fontRegular)) {
        checkSpace(lineH);
        drawSafe(page, l, { x: bodyX, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
        y -= lineH;
      }
    }
    for (const ach of data.achievements) {
      for (const l of wrapText(`* ${ach}`, bodyW, bodySize, fontRegular)) {
        checkSpace(lineH);
        drawSafe(page, l, { x: bodyX, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
        y -= lineH;
      }
    }
    if (data.languages.length > 0) {
      for (const l of wrapText(`Languages: ${data.languages.join(", ")}`, bodyW, bodySize, fontRegular)) {
        checkSpace(lineH);
        drawSafe(page, l, { x: bodyX, y, font: fontRegular, size: bodySize, color: toRgb(theme.textColor) });
        y -= lineH;
      }
    }
  }

  drawFooterOnPage(page);
  return await doc.save();
}
