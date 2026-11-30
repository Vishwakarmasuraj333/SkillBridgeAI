// Live full-stack E2E verification across 11 core SkillBridge AI user journeys.
// Requires a running Next.js server (default http://localhost:3000), MySQL, and configured GEMINI_API_KEY.
import { PDFDocument, StandardFonts } from "pdf-lib";

const base = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function assert(cond, message) {
  if (!cond) {
    throw new Error(`E2E ASSERTION FAILED: ${message}`);
  }
}

async function createSamplePdfBytes() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 800]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const lines = [
    "Suraj Vishwakarma - Full Stack Engineer",
    "Email: e2e.candidate@skillbridge.local | GitHub: github.com/octocat",
    "Skills: TypeScript, Next.js, React, Node.js, MySQL, Prisma, Python, Docker, CI/CD",
    "Experience: Built SkillBridge AI career intelligence platform reducing resume triage time by 40%.",
    "Education: M.Sc. IT Candidate - Distributed Systems & Applied Machine Learning",
  ];
  let y = 740;
  for (const line of lines) {
    page.drawText(line, { x: 40, y, size: 12, font });
    y -= 24;
  }
  return await doc.save();
}

async function registerUser(name, email, password) {
  const res = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const tokenMatch = setCookie.match(/token=([^;]+)/);
  assert(res.ok && tokenMatch, `Registration failed for ${email}: status ${res.status}`);
  return `token=${tokenMatch[1]}`;
}

async function loginUser(email, password) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const tokenMatch = setCookie.match(/token=([^;]+)/);
  assert(res.ok && tokenMatch, `Login failed for ${email}: status ${res.status}`);
  return `token=${tokenMatch[1]}`;
}

async function deleteAccount(cookie, confirmEmail) {
  if (!cookie) return;
  await fetch(`${base}/api/user/account`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ confirmEmail }),
  }).catch(() => {});
}

async function run() {
  const ts = Date.now();
  const primaryEmail = `e2e.primary.${ts}@skillbridge.local`;
  const peerEmail = `e2e.peer.${ts}@skillbridge.local`;
  const password = "E2ePass#2026!";

  let primaryCookie = "";
  let peerCookie = "";
  const results = [];

  try {
    // Journey 1: Register temp user and load dashboard + stats API
    primaryCookie = await registerUser("E2E Candidate", primaryEmail, password);
    const dashHtmlRes = await fetch(`${base}/dashboard`, { headers: { Cookie: primaryCookie } });
    assert(dashHtmlRes.status === 200, `/dashboard returned ${dashHtmlRes.status}`);
    const statsRes = await fetch(`${base}/api/dashboard/stats?range=30`, {
      headers: { Cookie: primaryCookie },
    });
    const statsJson = await statsRes.json();
    assert(statsRes.ok && statsJson.charts && Array.isArray(statsJson.charts.applicationsOverTime), "Dashboard stats invalid");
    results.push("1. Register + /dashboard + /api/dashboard/stats OK");

    // Journey 2: Create Gemini chat & consume real SSE stream
    const convCreate = await fetch(`${base}/api/assistant/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({ title: "E2E Copilot Check" }),
    });
    const convCreateJson = await convCreate.json();
    assert(convCreate.status === 201 && convCreateJson.conversation?.id, "Failed to create conversation");
    const convId = convCreateJson.conversation.id;

    const streamRes = await fetch(`${base}/api/assistant/conversations/${convId}/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({
        message: "List two concrete TypeScript backend skills concisely.",
      }),
    });
    assert(streamRes.ok, `Assistant stream failed with ${streamRes.status}`);
    const sseBody = await streamRes.text();
    assert(sseBody.includes("event: done") && !sseBody.includes("event: error"), `Unexpected SSE payload: ${sseBody.slice(0, 200)}`);
    results.push("2. Gemini Copilot streaming chat + SSE done OK");

    // Journey 3: Reopen persisted chat history
    const convGet = await fetch(`${base}/api/assistant/conversations/${convId}`, {
      headers: { Cookie: primaryCookie },
    });
    const convGetJson = await convGet.json();
    assert(convGet.ok && Array.isArray(convGetJson.messages) && convGetJson.messages.length >= 2, "Persisted chat messages missing");
    results.push("3. Persisted chat history reload OK");

    // Journey 4: Upload valid PDF resume, run analysis, export PDF report
    const pdfBytes = await createSamplePdfBytes();
    const validForm = new FormData();
    validForm.append(
      "file",
      new Blob([pdfBytes], { type: "application/pdf" }),
      "e2e-resume.pdf"
    );
    const uploadRes = await fetch(`${base}/api/resumes/upload`, {
      method: "POST",
      headers: { Cookie: primaryCookie },
      body: validForm,
    });
    const uploadJson = await uploadRes.json();
    assert(uploadRes.ok && uploadJson.resume?.id, `Valid PDF upload failed: ${JSON.stringify(uploadJson)}`);
    const resumeId = uploadJson.resume.id;

    const analyzeRes = await fetch(`${base}/api/analysis/resume`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({ resumeId }),
    });
    const analyzeJson = await analyzeRes.json();
    assert(analyzeRes.ok && analyzeJson.analysis?.id, `Resume analysis failed: ${JSON.stringify(analyzeJson)}`);
    const analysisId = analyzeJson.analysis.id;

    const pdfExportRes = await fetch(`${base}/api/analysis/resume/${analysisId}/pdf`, {
      headers: { Cookie: primaryCookie },
    });
    const exportType = pdfExportRes.headers.get("content-type") || "";
    const exportBuf = await pdfExportRes.arrayBuffer();
    assert(pdfExportRes.ok && exportType.includes("application/pdf") && exportBuf.byteLength > 500, "PDF report export invalid");
    results.push("4. Valid PDF upload + AI/ATS analysis + PDF report export OK");

    // Journey 5: Reject invalid .exe file upload with 400
    const badForm = new FormData();
    badForm.append("file", new Blob(["MZfake"], { type: "application/octet-stream" }), "malware.exe");
    const badUploadRes = await fetch(`${base}/api/resumes/upload`, {
      method: "POST",
      headers: { Cookie: primaryCookie },
      body: badForm,
    });
    assert(badUploadRes.status === 400, `Invalid upload returned ${badUploadRes.status}, expected 400`);
    results.push("5. Invalid .exe upload rejected with HTTP 400 OK");

    // Journey 6: Compare resume vs job description
    const matchRes = await fetch(`${base}/api/analysis/job-match`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({
        resumeId,
        jobTitle: "Full Stack TypeScript Engineer",
        jobDescriptionText:
          "Seeking a Full Stack Engineer proficient in TypeScript, React, Next.js, MySQL, Prisma ORM, Node.js, Docker, and automated testing.",
      }),
    });
    const matchJson = await matchRes.json();
    assert(matchRes.ok && typeof matchJson.analysis?.matchPercentage === "number", `Job match failed: ${JSON.stringify(matchJson)}`);
    results.push("6. Resume vs JD explainable match OK");

    // Journey 7: Create, update, and verify Job Application CRM entry
    const crmCreate = await fetch(`${base}/api/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({
        company: "Acme Cloud",
        roleTitle: "Software Engineer",
        status: "SAVED",
        notes: "Initial target role",
      }),
    });
    const crmCreateJson = await crmCreate.json();
    assert(crmCreate.status === 201 && crmCreateJson.application?.id, "CRM creation failed");
    const appId = crmCreateJson.application.id;

    const crmPatch = await fetch(`${base}/api/applications/${appId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({ status: "INTERVIEW", notes: "Scheduled technical round" }),
    });
    const crmPatchJson = await crmPatch.json();
    assert(crmPatch.ok && crmPatchJson.application?.status === "INTERVIEW", "CRM update failed");
    results.push("7. Job Application CRM create & update OK");

    // Journey 8: Validate & scan public GitHub repository
    const ghValidate = await fetch(`${base}/api/github/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({ repoUrl: "https://github.com/octocat/Hello-World" }),
    });
    const ghValidateJson = await ghValidate.json();
    assert(ghValidate.ok && ghValidateJson.valid === true, `GitHub validate failed: ${JSON.stringify(ghValidateJson)}`);

    const ghScan = await fetch(`${base}/api/github/scans`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({ repoUrl: "https://github.com/octocat/Hello-World" }),
    });
    const ghScanJson = await ghScan.json();
    assert(ghScan.ok && ghScanJson.scan?.id, `GitHub scan failed: ${JSON.stringify(ghScanJson)}`);
    results.push("8. Public GitHub validation + saved scan OK");

    // Journey 9: Complete configurable Mock Interview + saved answer feedback
    const intGen = await fetch(`${base}/api/interview/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({
        resumeId,
        role: "Full Stack Engineer",
        level: "Intermediate",
        type: "Technical",
        questionCount: 3,
        timeLimitMinutes: 15,
      }),
    });
    const intGenJson = await intGen.json();
    const sessionId = intGenJson.interview?.id;
    const questions = intGenJson.interview?.questions || [];
    assert(intGen.ok && sessionId && questions.length === 3, `Interview generate failed: ${JSON.stringify(intGenJson)}`);

    const firstQ = typeof questions[0] === "string" ? questions[0] : questions[0]?.question || "Explain TypeScript generics.";
    const intFb = await fetch(`${base}/api/interview/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({
        sessionId,
        questionIndex: 0,
        questionText: firstQ,
        userAnswer:
          "In TypeScript and Prisma, I model strict DTOs with Zod, isolate queries by userId, and verify API contracts with automated Node tests.",
      }),
    });
    const intFbJson = await intFb.json();
    assert(intFb.ok && typeof intFbJson.answer?.score === "number", `Interview feedback failed: ${JSON.stringify(intFbJson)}`);
    results.push("9. Configurable mock interview + evaluated answer OK");

    // Journey 10: Update user profile settings & logout
    const profRes = await fetch(`${base}/api/user/profile`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: primaryCookie },
      body: JSON.stringify({ targetRole: "Senior Full Stack Engineer", themePreference: "dark" }),
    });
    const profJson = await profRes.json();
    assert(profRes.ok && profJson.user?.targetRole === "Senior Full Stack Engineer", "Profile update failed");

    const logoutRes = await fetch(`${base}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: primaryCookie },
    });
    assert(logoutRes.ok, `Logout failed: ${logoutRes.status}`);
    results.push("10. Profile settings update + logout OK");

    // Re-authenticate primary user to verify isolation against peer & clean up cleanly
    primaryCookie = await loginUser(primaryEmail, password);

    // Journey 11: Cross-user isolation check across secondary account
    peerCookie = await registerUser("E2E Peer", peerEmail, password);
    const peerConvRead = await fetch(`${base}/api/assistant/conversations/${convId}`, {
      headers: { Cookie: peerCookie },
    });
    assert(peerConvRead.status === 404 || peerConvRead.status === 403, `Cross-user chat read leaked: ${peerConvRead.status}`);
    const peerAppPatch = await fetch(`${base}/api/applications/${appId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: peerCookie },
      body: JSON.stringify({ status: "OFFER" }),
    });
    assert(peerAppPatch.status === 404 || peerAppPatch.status === 403, `Cross-user CRM mutation leaked: ${peerAppPatch.status}`);
    results.push("11. Cross-user isolation enforced across peer session OK");

    console.log("LIVE E2E FULL SUITE PASSED (11/11):");
    for (const line of results) console.log(`  - ${line}`);
  } finally {
    await deleteAccount(primaryCookie, primaryEmail);
    await deleteAccount(peerCookie, peerEmail);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
