// Live cross-user data isolation & invalid-upload integration check.
// Requires live Next.js server on BASE_URL (default http://localhost:3000) and configured MySQL database.
const base = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function assert(cond, message) {
  if (!cond) {
    throw new Error(`ISOLATION CHECK FAILED: ${message}`);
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
  assert(loginRes.ok && loginCookie, `Unable to authenticate ${email}: status ${loginRes.status}`);
  return `token=${loginCookie[1]}`;
}

async function run() {
  const ts = Date.now();
  const userAEmail = `iso.usera.${ts}@skillbridge.local`;
  const userBEmail = `iso.userb.${ts}@skillbridge.local`;
  const pass = "IsoPass#2026!";

  const cookieA = await registerAndLogin(userAEmail, "Isolation User A", pass);
  const cookieB = await registerAndLogin(userBEmail, "Isolation User B", pass);

  try {
    // 1. User B creates private resources: Resume, Job Application CRM item, Chat Conversation, Interview? (manual resume -> instant)
    const resumeRes = await fetch(`${base}/api/resumes/manual`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({
        title: "User B Private Resume",
        text: "User B Full Stack Developer with TypeScript, React, Next.js, MySQL, Prisma, Docker, and automated unit testing experience.",
      }),
    });
    const resumeJson = await resumeRes.json();
    assert(resumeRes.ok && resumeJson.resume?.id, "User B resume creation failed");
    const resumeBId = resumeJson.resume.id;

    const appRes = await fetch(`${base}/api/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ company: "PrivateCo", roleTitle: "Staff Engineer", status: "SAVED" }),
    });
    const appJson = await appRes.json();
    assert(appRes.status === 201 && appJson.application?.id, "User B application creation failed");
    const appBId = appJson.application.id;

    const convRes = await fetch(`${base}/api/assistant/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ title: "User B Confidential Chat" }),
    });
    const convJson = await convRes.json();
    assert(convRes.status === 201 && convJson.conversation?.id, "User B conversation creation failed");
    const convBId = convJson.conversation.id;

    // 2. User A tries to read/modify/delete User B's resources -> MUST fail with 404/403
    const crossResumeGet = await fetch(`${base}/api/resumes/${resumeBId}`, { headers: { Cookie: cookieA } });
    assert(crossResumeGet.status === 404 || crossResumeGet.status === 403, `Cross-user resume read returned ${crossResumeGet.status}`);

    const crossAppPatch = await fetch(`${base}/api/applications/${appBId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ status: "OFFER" }),
    });
    assert(crossAppPatch.status === 404 || crossAppPatch.status === 403, `Cross-user CRM patch returned ${crossAppPatch.status}`);

    const crossAppDel = await fetch(`${base}/api/applications/${appBId}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });
    assert(crossAppDel.status === 404 || crossAppDel.status === 403, `Cross-user CRM delete returned ${crossAppDel.status}`);

    const crossConvGet = await fetch(`${base}/api/assistant/conversations/${convBId}`, {
      headers: { Cookie: cookieA },
    });
    assert(crossConvGet.status === 404 || crossConvGet.status === 403, `Cross-user chat read returned ${crossConvGet.status}`);

    // 3. Zero-data dashboard stats verification for User A (User A has 0 records)
    const statsARes = await fetch(`${base}/api/dashboard/stats?days=30`, { headers: { Cookie: cookieA } });
    const statsA = await statsARes.json();
    assert(statsARes.status === 200 && statsA.stats.totalResumes === 0 && statsA.stats.totalApplications === 0, "Zero-data analytics check failed for User A");

    const careerARes = await fetch(`${base}/api/analytics/career?days=30`, { headers: { Cookie: cookieA } });
    const careerA = await careerARes.json();
    assert(careerARes.status === 200 && careerA.overview.readiness.score === null, "Zero-data career readiness must be null for User A");

    const pipelineARes = await fetch(`${base}/api/analytics/pipeline?days=30&granularity=weekly&page=1&pageSize=5`, { headers: { Cookie: cookieA } });
    const pipelineA = await pipelineARes.json();
    assert(pipelineARes.status === 200 && pipelineA.summary.totalApplications === 0 && pipelineA.charts.conversions.every((c) => c.rate === null), "Zero-data pipeline conversion must return null rates for User A");

    const badFilterRes = await fetch(`${base}/api/analytics/pipeline?days=invalid_range`, { headers: { Cookie: cookieA } });
    assert(badFilterRes.status === 400, `Invalid analytics filter should return 400, got ${badFilterRes.status}`);

    const unauthExport = await fetch(`${base}/api/analytics/export?scope=pipeline`);
    assert(unauthExport.status === 401, `Unauthenticated analytics export should return 401, got ${unauthExport.status}`);

    const authExportA = await fetch(`${base}/api/analytics/export?scope=pipeline`, { headers: { Cookie: cookieA } });
    const csvTextA = await authExportA.text();
    assert(authExportA.status === 200 && !csvTextA.includes("PrivateCo"), "User A CSV export must not include User B data");

    // 4. Reject invalid executable resume upload
    const badForm = new FormData();
    badForm.append("file", new Blob(["MZ-fake-exe"], { type: "application/octet-stream" }), "malware.exe");
    const badUploadRes = await fetch(`${base}/api/resumes/upload`, {
      method: "POST",
      headers: { Cookie: cookieA },
      body: badForm,
    });
    assert(badUploadRes.status === 400, `Invalid upload should return 400, got ${badUploadRes.status}`);

    console.log("LIVE CROSS-USER ISOLATION + ZERO-DATA ANALYTICS + INVALID UPLOAD CHECKS: ALL PASSED");
  } finally {
    // Cleanup temporary test accounts
    await fetch(`${base}/api/user/account`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ confirmEmail: userAEmail }),
    });
    await fetch(`${base}/api/user/account`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ confirmEmail: userBEmail }),
    });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
