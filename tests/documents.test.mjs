import test from "node:test";
import assert from "node:assert/strict";

import { validateUploadedDocument } from "../src/lib/documents/validator.ts";
import {
  canTransitionDocumentState,
  assertValidDocumentTransition,
} from "../src/lib/documents/state-machine.ts";
import {
  resolveSafeStoragePath,
  sanitizeDownloadFilename,
  createRandomizedStorageKey,
} from "../src/lib/documents/storage.ts";
import {
  classifyDocumentHeuristically,
  extractDeterministicFields,
} from "../src/lib/documents/deterministic.ts";
import { SYSTEM_FORM_TEMPLATES } from "../src/lib/documents/templates.ts";
import {
  mapSourcesToFormTemplate,
  validateFormFieldValue,
} from "../src/lib/documents/form-mapper.ts";

function buildMinimalZipWithCentralDirectory(entryName, uncompressedSizeOverride) {
  const nameBuf = Buffer.from(entryName, "utf8");
  const content = Buffer.from("<w:document>Hello</w:document>", "utf8");

  // Local file header (30 bytes + filename + content)
  const local = Buffer.alloc(30 + nameBuf.length + content.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0, 6);
  local.writeUInt16LE(0, 8);
  local.writeUInt32LE(content.length, 18);
  local.writeUInt32LE(content.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  nameBuf.copy(local, 30);
  content.copy(local, 30 + nameBuf.length);

  // Central directory header (46 bytes + filename)
  const cd = Buffer.alloc(46 + nameBuf.length);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4);
  cd.writeUInt16LE(20, 6);
  cd.writeUInt32LE(content.length, 20);
  cd.writeUInt32LE(uncompressedSizeOverride ?? content.length, 24);
  cd.writeUInt16LE(nameBuf.length, 28);
  nameBuf.copy(cd, 46);

  // End of central directory (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(local.length, 16);

  return Buffer.concat([local, cd, eocd]);
}

function buildPngHeader(width, height) {
  const buf = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

test("File validator rejects empty, spoofed, executable, encrypted/corrupt PDF, ZIP-bomb DOCX, and huge PNG", () => {
  const emptyRes = validateUploadedDocument({ buffer: Buffer.alloc(0), fileName: "empty.pdf" });
  assert.equal(emptyRes.ok, false);
  assert.equal(emptyRes.code, "EMPTY_FILE");

  const exeRes = validateUploadedDocument({
    buffer: Buffer.from("MZfake-exe-binary"),
    fileName: "malware.exe",
    declaredMimeType: "application/x-msdownload",
  });
  assert.equal(exeRes.ok, false);
  assert.equal(exeRes.code, "UNSUPPORTED_TYPE");

  const spoofedPdf = validateUploadedDocument({
    buffer: Buffer.from("MZthis-is-actually-an-exe"),
    fileName: "resume.pdf",
    declaredMimeType: "application/pdf",
  });
  assert.equal(spoofedPdf.ok, false);
  assert.equal(spoofedPdf.code, "SIGNATURE_MISMATCH");

  const encryptedPdf = validateUploadedDocument({
    buffer: Buffer.from("%PDF-1.7\n1 0 obj << /Encrypt 2 0 R >> endobj\n%%EOF"),
    fileName: "locked.pdf",
    declaredMimeType: "application/pdf",
  });
  assert.equal(encryptedPdf.ok, false);
  assert.equal(encryptedPdf.code, "PASSWORD_PROTECTED");

  const truncatedPdf = validateUploadedDocument({
    buffer: Buffer.from("%PDF-1.7\n1 0 obj << /Type /Page >> endobj"),
    fileName: "broken.pdf",
  });
  assert.equal(truncatedPdf.ok, false);
  assert.equal(truncatedPdf.code, "CORRUPTED_DOCUMENT");

  const missingXmlDocx = validateUploadedDocument({
    buffer: buildMinimalZipWithCentralDirectory("random/file.txt"),
    fileName: "not-a-word-doc.docx",
  });
  assert.equal(missingXmlDocx.ok, false);
  assert.equal(missingXmlDocx.code, "CORRUPTED_DOCUMENT");

  const zipBombDocx = validateUploadedDocument({
    buffer: buildMinimalZipWithCentralDirectory("word/document.xml", 999 * 1024 * 1024),
    fileName: "bomb.docx",
  });
  assert.equal(zipBombDocx.ok, false);
  assert.equal(zipBombDocx.code, "DECOMPRESSION_BOMB");

  const hugePng = validateUploadedDocument({
    buffer: buildPngHeader(12000, 12000),
    fileName: "huge.png",
  });
  assert.equal(hugePng.ok, false);
  assert.equal(hugePng.code, "IMAGE_DIMENSIONS_EXCEEDED");
});

test("File validator accepts authentic PDF, DOCX, PNG, and TXT signatures", () => {
  const validPdf = validateUploadedDocument({
    buffer: Buffer.from("%PDF-1.4\n1 0 obj << /Type /Page >> endobj\ntrailer\n%%EOF"),
    fileName: "candidate-cv.pdf",
    declaredMimeType: "application/pdf",
  });
  assert.equal(validPdf.ok, true);
  assert.equal(validPdf.detectedType, "PDF");

  const validDocx = validateUploadedDocument({
    buffer: buildMinimalZipWithCentralDirectory("word/document.xml"),
    fileName: "offer.docx",
  });
  assert.equal(validDocx.ok, true);
  assert.equal(validDocx.detectedType, "DOCX");

  const validPng = validateUploadedDocument({
    buffer: buildPngHeader(800, 600),
    fileName: "scan.png",
  });
  assert.equal(validPng.ok, true);
  assert.equal(validPng.detectedType, "PNG");

  const validTxt = validateUploadedDocument({
    buffer: Buffer.from("Alex Rivera\nEmail: alex@example.com", "utf8"),
    fileName: "notes.txt",
  });
  assert.equal(validTxt.ok, true);
  assert.equal(validTxt.detectedType, "TXT");
});

test("Storage helpers prevent path traversal and sanitize filenames", () => {
  assert.throws(() => resolveSafeStoragePath("../../.env"), /Invalid document storage key/);
  assert.throws(() => resolveSafeStoragePath("../secret.txt"), /Invalid document storage key/);

  const key = createRandomizedStorageKey("pdf");
  assert.match(key, /^[0-9a-f-]{36}\.pdf$/);
  const safePath = resolveSafeStoragePath(key);
  assert.ok(safePath.endsWith(key));

  const cleanName = sanitizeDownloadFilename('..\\evil/name"report?.pdf');
  assert.ok(!cleanName.includes(".."));
  assert.ok(!cleanName.includes("/"));
  assert.ok(!cleanName.includes("\\"));
});

test("Document processing state machine permits only valid transitions", () => {
  assert.equal(canTransitionDocumentState("UPLOADED", "QUEUED"), true);
  assert.equal(canTransitionDocumentState("QUEUED", "EXTRACTING"), true);
  assert.equal(canTransitionDocumentState("EXTRACTING", "ANALYZING"), true);
  assert.equal(canTransitionDocumentState("ANALYZING", "NEEDS_REVIEW"), true);
  assert.equal(canTransitionDocumentState("NEEDS_REVIEW", "COMPLETED"), true);
  assert.equal(canTransitionDocumentState("FAILED", "QUEUED"), true);

  assert.equal(canTransitionDocumentState("UPLOADED", "COMPLETED"), false);
  assert.equal(canTransitionDocumentState("FAILED", "COMPLETED"), false);
  assert.throws(() => assertValidDocumentTransition("FAILED", "COMPLETED"), /Invalid document state transition/);
});

test("Deterministic extractor pulls cited contact, link, GPA, reference, date, and docType without fabrication", () => {
  assert.deepEqual(extractDeterministicFields([{ pageNumber: 1, text: "   " }]), []);

  const fields = extractDeterministicFields([
    {
      pageNumber: 1,
      text: "Jordan Patel\nEmail: jordan.patel@example.com | Phone: +1 (415) 555-0192\nGitHub: https://github.com/jordan-dev\nCGPA: 9.1 / 10\nReference Number: TR-2026-8812\nIssued 2026-05-14\nOfficial University Academic Transcript",
    },
  ]);

  const byKey = new Map(fields.map((f) => [f.fieldKey, f]));
  assert.equal(byKey.get("email")?.value, "jordan.patel@example.com");
  assert.equal(byKey.get("email")?.pageNumber, 1);
  assert.ok(String(byKey.get("email")?.evidenceSnippet).includes("jordan.patel@example.com"));
  assert.equal(byKey.get("gpa")?.value, "9.1 / 10");
  assert.equal(byKey.get("referenceNumber")?.value, "TR-2026-8812");
  assert.equal(byKey.get("documentDate")?.value, "2026-05-14");
  assert.equal(classifyDocumentHeuristically("University Academic Transcript CGPA 9.1"), "ACADEMIC_TRANSCRIPT");
});

test("Form mapper resolves conflicts, honors trustedDocumentId, preserves manuallyEdited values, and validates formats", () => {
  assert.equal(SYSTEM_FORM_TEMPLATES.length, 5);
  const jobAppTemplate = SYSTEM_FORM_TEMPLATES.find((t) => t.slug === "job-application-draft");
  assert.ok(jobAppTemplate);

  const sourceFacts = [
    {
      id: "f1",
      fieldKey: "fullName",
      documentId: "doc-resume",
      documentName: "resume.pdf",
      value: "Jordan Patel",
      pageNumber: 1,
      sourceSection: "Header",
      evidenceSnippet: "Jordan Patel",
      extractionMethod: "ai-structured",
      confidence: 0.96,
      reviewStatus: "APPROVED",
    },
    {
      id: "f2",
      fieldKey: "email",
      documentId: "doc-resume",
      documentName: "resume.pdf",
      value: "jordan.old@example.com",
      pageNumber: 1,
      sourceSection: "Contact",
      evidenceSnippet: "jordan.old@example.com",
      extractionMethod: "deterministic-parser",
      confidence: 0.98,
      reviewStatus: "PENDING",
    },
    {
      id: "f3",
      fieldKey: "email",
      documentId: "doc-transcript",
      documentName: "transcript.pdf",
      value: "jordan.verified@university.edu",
      pageNumber: 1,
      sourceSection: "Contact",
      evidenceSnippet: "jordan.verified@university.edu",
      extractionMethod: "deterministic-parser",
      confidence: 0.98,
      reviewStatus: "APPROVED",
    },
  ];

  // Conflict detected and trustedDocumentId wins over non-trusted order
  const firstMap = mapSourcesToFormTemplate({
    fieldsSchema: jobAppTemplate.fieldsSchema,
    sourceFacts,
    trustedDocumentId: "doc-resume",
  });

  assert.equal(firstMap.fieldValues.candidateName, "Jordan Patel");
  assert.equal(firstMap.fieldValues.contactEmail, "jordan.old@example.com");
  assert.equal(firstMap.conflictsDetected, 1);
  assert.equal(firstMap.fieldMetadata.contactEmail.conflicts.length, 2);

  // Manual edit must NOT be overwritten on subsequent re-map
  const remapped = mapSourcesToFormTemplate({
    fieldsSchema: jobAppTemplate.fieldsSchema,
    sourceFacts,
    existingValues: {
      ...firstMap.fieldValues,
      contactEmail: "custom.user.override@example.org",
    },
    existingMetadata: {
      ...firstMap.fieldMetadata,
      contactEmail: { ...firstMap.fieldMetadata.contactEmail, manuallyEdited: true },
    },
    trustedDocumentId: "doc-transcript",
  });

  assert.equal(remapped.fieldValues.contactEmail, "custom.user.override@example.org");
  assert.equal(remapped.fieldMetadata.contactEmail.manuallyEdited, true);

  // Validation catches bad email & missing required phone/skills
  const badEmailErr = validateFormFieldValue(
    { key: "contactEmail", label: "Email Address", type: "email", required: true, compatibleKeys: ["email"] },
    "not-an-email"
  );
  assert.ok(badEmailErr);
  assert.ok(remapped.missingRequiredFields.includes("contactPhone"));
});
