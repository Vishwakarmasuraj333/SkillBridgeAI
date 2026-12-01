export interface ExtractedPageSegment {
  pageNumber: number;
  text: string;
}

export interface DeterministicFieldCandidate {
  fieldKey: string;
  value: unknown;
  pageNumber: number | null;
  sourceSection: string | null;
  evidenceSnippet: string;
  extractionMethod: "deterministic-parser";
  confidence: number;
}

function findSnippet(
  pages: ExtractedPageSegment[],
  needle: string
): { pageNumber: number; snippet: string } {
  const lower = needle.toLowerCase();
  for (const pg of pages) {
    const idx = pg.text.toLowerCase().indexOf(lower);
    if (idx !== -1) {
      const start = Math.max(0, idx - 35);
      const end = Math.min(pg.text.length, idx + needle.length + 45);
      return {
        pageNumber: pg.pageNumber,
        snippet: pg.text.slice(start, end).replace(/\s+/g, " ").trim(),
      };
    }
  }
  return { pageNumber: pages[0]?.pageNumber ?? 1, snippet: needle };
}

export function classifyDocumentHeuristically(text: string): string {
  const lower = text.toLowerCase();
  if (
    /(transcript|cgpa|sgpa|semester|grade report|university|b\.sc|m\.sc|bachelor|master)/.test(
      lower
    ) &&
    !/(work experience|employment history)/.test(lower)
  ) {
    return "ACADEMIC_TRANSCRIPT";
  }
  if (
    /(offer letter|compensation|base salary|joining date|employment offer|dear\s+[a-z]+)/.test(
      lower
    )
  ) {
    return "OFFER_LETTER";
  }
  if (
    /(certificate of completion|hereby certifies|certification id|credential id)/.test(lower)
  ) {
    return "CERTIFICATE";
  }
  if (/(experience|education|skills|projects|summary)/.test(lower)) {
    return "RESUME_CV";
  }
  return "GENERAL_DOCUMENT";
}

/**
 * Deterministic regex & pattern extractor for high-precision contact, link, GPA, date, and reference tokens.
 */
export function extractDeterministicFields(
  pages: ExtractedPageSegment[]
): DeterministicFieldCandidate[] {
  const fullText = pages.map((p) => p.text).join("\n");
  if (!fullText.trim()) return [];

  const results: DeterministicFieldCandidate[] = [];

  const emailMatch = fullText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch) {
    const loc = findSnippet(pages, emailMatch[0]);
    results.push({
      fieldKey: "email",
      value: emailMatch[0].trim(),
      pageNumber: loc.pageNumber,
      sourceSection: "Contact",
      evidenceSnippet: loc.snippet,
      extractionMethod: "deterministic-parser",
      confidence: 0.98,
    });
  }

  const phoneMatch = fullText.match(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/
  );
  if (
    phoneMatch &&
    phoneMatch[0].replace(/\D/g, "").length >= 10 &&
    phoneMatch[0].replace(/\D/g, "").length <= 15
  ) {
    const cleanedPhone = phoneMatch[0].trim();
    const loc = findSnippet(pages, cleanedPhone);
    results.push({
      fieldKey: "phone",
      value: cleanedPhone,
      pageNumber: loc.pageNumber,
      sourceSection: "Contact",
      evidenceSnippet: loc.snippet,
      extractionMethod: "deterministic-parser",
      confidence: 0.92,
    });
  }

  const urlMatches = fullText.match(
    /https?:\/\/[^\s)>,;"]+|(?:linkedin\.com\/in\/|github\.com\/)[A-Za-z0-9_.-]+/gi
  );
  if (urlMatches && urlMatches.length > 0) {
    const uniqueUrls = Array.from(
      new Set(
        urlMatches.map((u) => (u.startsWith("http") ? u : `https://${u}`)).slice(0, 6)
      )
    );
    const loc = findSnippet(pages, urlMatches[0]);
    results.push({
      fieldKey: "links",
      value: uniqueUrls,
      pageNumber: loc.pageNumber,
      sourceSection: "Links",
      evidenceSnippet: loc.snippet,
      extractionMethod: "deterministic-parser",
      confidence: 0.95,
    });
  }

  const gpaMatch = fullText.match(
    /(?:CGPA|GPA|Percentage)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?(?:\s*\/\s*(?:10|4(?:\.0)?)|%)?)/i
  );
  if (gpaMatch) {
    const loc = findSnippet(pages, gpaMatch[0]);
    results.push({
      fieldKey: "gpa",
      value: gpaMatch[1].trim(),
      pageNumber: loc.pageNumber,
      sourceSection: "Education",
      evidenceSnippet: loc.snippet,
      extractionMethod: "deterministic-parser",
      confidence: 0.9,
    });
  }

  const refMatch = fullText.match(
    /(?:Reference|Ref|Certificate|Credential|Document)\s*(?:No|Number|ID|#)\s*[:\-]?\s*([A-Z0-9-]{4,32})/i
  );
  if (refMatch) {
    const loc = findSnippet(pages, refMatch[0]);
    results.push({
      fieldKey: "referenceNumber",
      value: refMatch[1].trim(),
      pageNumber: loc.pageNumber,
      sourceSection: "Metadata",
      evidenceSnippet: loc.snippet,
      extractionMethod: "deterministic-parser",
      confidence: 0.9,
    });
  }

  const isoDateMatch = fullText.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoDateMatch) {
    const loc = findSnippet(pages, isoDateMatch[1]);
    results.push({
      fieldKey: "documentDate",
      value: isoDateMatch[1],
      pageNumber: loc.pageNumber,
      sourceSection: "Metadata",
      evidenceSnippet: loc.snippet,
      extractionMethod: "deterministic-parser",
      confidence: 0.9,
    });
  }

  const docType = classifyDocumentHeuristically(fullText);
  results.push({
    fieldKey: "documentType",
    value: docType,
    pageNumber: 1,
    sourceSection: "Classification",
    evidenceSnippet: fullText.slice(0, 140).replace(/\s+/g, " "),
    extractionMethod: "deterministic-parser",
    confidence: 0.85,
  });

  return results;
}
