// Live Document Assistant E2E & Cross-User Isolation Verification
// Requires live Next.js server on BASE_URL (default http://localhost:3000) and configured MySQL DB.
const base = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function assert(cond, message) {
  if (!cond) {
    throw new Error(`LIVE DOC E2E FAILED: ${message}`);
  }
}

async function registerAndLogin(email, name, password) {
  const regRes = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  const setCookie = regRes.headers.get("set-cookie") || "";
  const cookieMatch = setCookie.match(/token=([^;]+)/);
  if (regRes.ok && cookieMatch) {
    return `token=${cookieMatch[1]}`;
  }

  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const loginCookie = (loginRes.headers.get("set-cookie") || "").match(/token=([^;]+)/);
  assert(loginRes.ok && loginCookie, `Auth failed for ${email}: HTTP ${loginRes.status}`);
  return `token=${loginCookie[1]}`;
}

async function run() {
  const ts = Date.now();
  const cookieA = await registerAndLogin(`doc.e2e.a.${ts}@skillbridge.local`, "Doc User A", "DocPass#2026!");
  const cookieB = await registerAndLogin(`doc.e2e.b.${ts}@skillbridge.local`, "Doc User B", "DocPass#2026!");

  // 1. Unauthenticated access must return 401
  const unauthDocs = await fetch(`${base}/api/documents`);
  assert(unauthDocs.status === 401, `Expected 401 for unauth /api/documents, got ${unauthDocs.status}`);

  // 2. Reject spoofed .pdf with executable signature
  const badForm = new FormData();
  badForm.append("files", new Blob(["MZ-NOT-A-PDF"], { type: "application/pdf" }), "malware-fake.pdf");
  const badUpload = await fetch(`${base}/api/documents?process=false`, {
    method: "POST",
    headers: { Cookie: cookieA },
    body: badForm,
  });
  assert(badUpload.status === 400, `Expected 400 for spoofed PDF, got ${badUpload.status}`);

  // 3. Upload & process two TXT documents for User A with an intentional conflicting email
  const doc1Text = [
    "Jordan Patel",
    "Email: jordan.primary@example.com",
    "Phone: +1 415-555-0142",
    "GitHub: https://github.com/jordan-dev",
    "Skills: TypeScript, React, Next.js, MySQL, Prisma",
    "Issued: 2026-04-10",
    "Resume and Engineering Portfolio",
  ].join("\n");

  const doc2Text = [
    "Official University Academic Transcript",
    "Student: Jordan Patel",
    "Email: jordan.university@edu.example.org",
    "CGPA: 9.2 / 10",
    "Reference Number: UNI-2026-4410",
  ].join("\n");

  const upload1Form = new FormData();
  upload1Form.append("files", new Blob([doc1Text], { type: "text/plain" }), "resume-jordan.txt");
  const up1Res = await fetch(`${base}/api/documents?process=true`, {
    method: "POST",
    headers: { Cookie: cookieA },
    body: upload1Form,
  });
  const up1Json = await up1Res.json();
  assert(up1Res.ok && up1Json.documents?.[0]?.id, `Doc 1 upload failed: ${JSON.stringify(up1Json)}`);
  const doc1Id = up1Json.documents[0].id;

  // Duplicate upload returns deduplicated existing record cleanly
  const dupForm = new FormData();
  dupForm.append("files", new Blob([doc1Text], { type: "text/plain" }), "resume-jordan.txt");
  const dupRes = await fetch(`${base}/api/documents?process=false`, {
    method: "POST",
    headers: { Cookie: cookieA },
    body: dupForm,
  });
  const dupJson = await dupRes.json();
  assert(dupRes.ok && dupJson.documents?.[0]?.id === doc1Id && dupJson.deduplicatedCount === 1, `Duplicate upload did not deduplicate cleanly: ${JSON.stringify(dupJson)}`);

  const upload2Form = new FormData();
  upload2Form.append("files", new Blob([doc2Text], { type: "text/plain" }), "transcript-jordan.txt");
  const up2Res = await fetch(`${base}/api/documents?process=true`, {
    method: "POST",
    headers: { Cookie: cookieA },
    body: upload2Form,
  });
  const up2Json = await up2Res.json();
  assert(up2Res.ok && up2Json.documents?.[0]?.id, `Doc 2 upload failed: ${JSON.stringify(up2Json)}`);
  const doc2Id = up2Json.documents[0].id;

  // 4. Verify extraction & status endpoints work and show real extracted facts
  const statusRes = await fetch(`${base}/api/documents/${doc1Id}/status`, { headers: { Cookie: cookieA } });
  const statusJson = await statusRes.json();
  assert(statusRes.ok && (statusJson.status === "NEEDS_REVIEW" || statusJson.status === "COMPLETED"), `Unexpected doc1 status: ${statusJson.status}`);

  const extRes = await fetch(`${base}/api/documents/${doc1Id}/extraction`, { headers: { Cookie: cookieA } });
  const extJson = await extRes.json();
  assert(extRes.ok && Array.isArray(extJson.extraction?.fields) && extJson.extraction.fields.length > 0, "Expected extracted fields for doc1");

  // 5. Review field & mark complete
  const emailField = extJson.extraction.fields.find((f) => f.fieldKey === "email");
  assert(emailField, "Deterministic email field missing from extraction");
  const revRes = await fetch(`${base}/api/documents/${doc1Id}/review`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({
      fields: [{ id: emailField.id, reviewStatus: "APPROVED" }],
      markCompleted: true,
    }),
  });
  const revJson = await revRes.json();
  assert(revRes.ok && revJson.document?.status === "COMPLETED", "Failed to mark document COMPLETED after review");

  // 6. Cross-user isolation: User B must receive 404 on User A's document, file, extraction, and delete
  for (const targetUrl of [
    `${base}/api/documents/${doc1Id}`,
    `${base}/api/documents/${doc1Id}/file`,
    `${base}/api/documents/${doc1Id}/extraction`,
  ]) {
    const isoRes = await fetch(targetUrl, { headers: { Cookie: cookieB } });
    assert(isoRes.status === 404, `Cross-user GET leaked ${targetUrl}: status ${isoRes.status}`);
  }
  const isoDel = await fetch(`${base}/api/documents/${doc1Id}`, { method: "DELETE", headers: { Cookie: cookieB } });
  assert(isoDel.status === 404, `Cross-user DELETE must be 404, got ${isoDel.status}`);

  // 7. Create Smart Form Draft mapping doc1 + doc2 onto "job-application-draft"
  const draftCreateRes = await fetch(`${base}/api/form-drafts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({
      templateId: "job-application-draft",
      title: "Live E2E Application Draft",
      documentIds: [doc1Id, doc2Id],
      trustedDocumentId: doc1Id,
    }),
  });
  const draftJson = await draftCreateRes.json();
  assert(draftCreateRes.status === 201 && draftJson.draft?.id, `Draft create failed: ${JSON.stringify(draftJson)}`);
  const draftId = draftJson.draft.id;
  assert(draftJson.mappingSummary?.conflictsDetected >= 1, "Expected conflict detection between doc1 and doc2 email");

  // User B blocked from reading or exporting User A's form draft
  const isoDraftRes = await fetch(`${base}/api/form-drafts/${draftId}`, { headers: { Cookie: cookieB } });
  assert(isoDraftRes.status === 404, `Cross-user draft GET leaked: ${isoDraftRes.status}`);

  // 8. Edit missing required fields manually & validate
  const patchRes = await fetch(`${base}/api/form-drafts/${draftId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({
      fieldValues: {
        candidateName: "Jordan Patel",
        contactEmail: "jordan.primary@example.com",
        contactPhone: "+1 415-555-0142",
        targetCompany: "Acme Robotics",
        targetRole: "Senior Full-Stack Engineer",
        relevantSkills: ["TypeScript", "React", "Next.js", "MySQL", "Prisma"],
        coverSummary: "Reviewed and verified manually.",
      },
      manuallyEditedKeys: [
        "candidateName",
        "targetCompany",
        "targetRole",
        "relevantSkills",
        "coverSummary",
      ],
    }),
  });
  assert(patchRes.ok, "Draft PATCH failed");

  const valRes = await fetch(`${base}/api/form-drafts/${draftId}/validate`, {
    method: "POST",
    headers: { Cookie: cookieA },
  });
  const valJson = await valRes.json();
  assert(valRes.ok && valJson.valid === true, `Expected valid form draft, got errors: ${JSON.stringify(valJson.validationErrors)}`);

  // 9. Export requires explicit confirmed=1
  const unconfirmedExport = await fetch(`${base}/api/form-drafts/${draftId}/export?format=json`, {
    headers: { Cookie: cookieA },
  });
  assert(unconfirmedExport.status === 400, "Export without confirmed=1 must fail with 400");

  const jsonExport = await fetch(`${base}/api/form-drafts/${draftId}/export?format=json&confirmed=1`, {
    headers: { Cookie: cookieA },
  });
  assert(jsonExport.ok && jsonExport.headers.get("content-type")?.includes("application/json"), "Confirmed JSON export failed");

  const pdfExport = await fetch(`${base}/api/form-drafts/${draftId}/export?format=pdf&confirmed=1`, {
    headers: { Cookie: cookieA },
  });
  const pdfBuf = Buffer.from(await pdfExport.arrayBuffer());
  assert(pdfExport.ok && pdfBuf.subarray(0, 5).toString("ascii") === "%PDF-", "Confirmed PDF export did not produce valid PDF");

  // 10. Cleanup: delete draft and both documents, verify file preview now returns 404
  await fetch(`${base}/api/form-drafts/${draftId}`, { method: "DELETE", headers: { Cookie: cookieA } });
  await fetch(`${base}/api/documents/${doc1Id}`, { method: "DELETE", headers: { Cookie: cookieA } });
  await fetch(`${base}/api/documents/${doc2Id}`, { method: "DELETE", headers: { Cookie: cookieA } });

  const afterDelFile = await fetch(`${base}/api/documents/${doc1Id}/file`, { headers: { Cookie: cookieA } });
  assert(afterDelFile.status === 404, `Deleted file still accessible: ${afterDelFile.status}`);

  console.log("LIVE_DOCUMENT_E2E_OK");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
