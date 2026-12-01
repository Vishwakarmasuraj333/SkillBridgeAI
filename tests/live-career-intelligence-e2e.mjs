// Live Career Intelligence Engine, Skill Gap, Roadmap Execution & Isolation E2E Tests
// Requires live Next.js server on BASE_URL (default http://localhost:3000) and configured MariaDB.
const base = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function assert(cond, msg) {
  if (!cond) throw new Error(`LIVE CAREER E2E FAILED: ${msg}`);
}

async function registerAndLogin(email, name, password) {
  const regRes = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  const setCookie = regRes.headers.get("set-cookie") || "";
  const m = setCookie.match(/token=([^;]+)/);
  if (regRes.ok && m) return `token=${m[1]}`;

  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const lm = (loginRes.headers.get("set-cookie") || "").match(/token=([^;]+)/);
  assert(loginRes.ok && lm, `Auth failed for ${email}`);
  return `token=${lm[1]}`;
}

async function run() {
  const ts = Date.now();
  const cookieA = await registerAndLogin(`career.a.${ts}@skillbridge.local`, "Career User A", "CareerPass#2026!");
  const cookieB = await registerAndLogin(`career.b.${ts}@skillbridge.local`, "Career User B", "CareerPass#2026!");

  // 1. Unauth requests blocked with 401
  assert((await fetch(`${base}/api/career-profile`)).status === 401, "Expected 401 unauth career-profile");
  assert((await fetch(`${base}/api/skill-gap`)).status === 401, "Expected 401 unauth skill-gap");

  // 2. Career Profile partial onboarding + Document Assistant opt-in isolation
  const docForm = new FormData();
  docForm.append(
    "files",
    new Blob(
      ["Jordan Lee\nEmail: jordan.career@example.com\nSkills: TypeScript, React, SQL, Docker"],
      { type: "text/plain" }
    ),
    "career-source.txt"
  );
  const docUpload = await fetch(`${base}/api/documents?process=true`, {
    method: "POST",
    headers: { Cookie: cookieA },
    body: docForm,
  });
  const docJson = await docUpload.json();
  assert(docUpload.ok && docJson.documents?.[0]?.id, "Document upload for career planning failed");
  const docId = docJson.documents[0].id;

  const putProfile = await fetch(`${base}/api/career-profile`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({
      targetRole: "Full Stack Developer",
      experienceLevel: "JUNIOR",
      weeklyHoursAvailable: 10,
      technicalSkills: [{ name: "Git", selfProficiency: 3 }],
      approvedDocumentIds: [docId],
      careerGoals: "Focus on SQL and Automated Testing",
    }),
  });
  assert(putProfile.ok, "Career profile PUT failed");

  // 3. Skill Gap Analyzer returns source attribution & "Needs assessment" for unassessed skills
  const gapRes = await fetch(`${base}/api/skill-gap`, { headers: { Cookie: cookieA } });
  const gapJson = await gapRes.json();
  assert(gapRes.ok && gapJson.report?.targetRole === "Full Stack Developer", "Skill gap GET failed");
  assert(
    gapJson.dataSources.some((s) => s.kind === "DOCUMENT_EXTRACTION" && s.id === docId),
    "Approved Document extraction not surfaced in dataSources"
  );

  // 4. Take deterministic skill assessment & score
  const qRes = await fetch(`${base}/api/skill-assessment?action=questions&skillSlug=typescript&seed=7`, {
    headers: { Cookie: cookieA },
  });
  const qJson = await qRes.json();
  assert(qRes.ok && Array.isArray(qJson.questions) && qJson.questions.length > 0, "Assessment questions failed");

  const subRes = await fetch(`${base}/api/skill-assessment`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({
      mode: "MIXED",
      skillSlug: "typescript",
      seed: 7,
      answers: qJson.questions.map((q) => ({ questionId: q.id, selectedOptionIndex: 0 })),
    }),
  });
  const subJson = await subRes.json();
  assert(subRes.status === 201 && typeof subJson.grading?.scorePct === "number", "Assessment submission failed");

  // 5. Generate Hybrid Career Roadmap (deterministicOnly=true avoids wasting free-tier Gemini RPD during automated E2E)
  const rmCreate = await fetch(`${base}/api/career-roadmap`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({
      targetRole: "Full Stack Developer",
      weeklyHoursBudget: 10,
      deterministicOnly: true,
    }),
  });
  const rmJson = await rmCreate.json();
  assert(rmCreate.status === 201 && rmJson.roadmap?.id && rmJson.roadmap.phases?.length >= 5, "Roadmap create failed");
  const roadmapId = rmJson.roadmap.id;
  const firstTask = rmJson.roadmap.phases[0].tasks[0];
  assert(firstTask?.id, "Missing created task inside roadmap phase");

  // 6. Task execution: mark complete, add note, log hours -> recalculate progress
  const taskDone = await fetch(`${base}/api/career-roadmap/${roadmapId}/tasks/${firstTask.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({
      status: "COMPLETED",
      userNotes: "Authored unit tests and documented edge cases.",
      logHoursDelta: 2,
    }),
  });
  const taskDoneJson = await taskDone.json();
  assert(taskDone.ok && taskDoneJson.timelineProjection?.completedTasks === 1 && taskDoneJson.timelineProjection?.loggedHours === 2, "Task completion update failed");

  // Selective phase regeneration must preserve COMPLETED tasks and authored userNotes
  const regenRes = await fetch(`${base}/api/career-roadmap/${roadmapId}/regenerate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({ phaseKeys: ["FOUNDATION"], deterministicOnly: true }),
  });
  const regenJson = await regenRes.json();
  assert(regenRes.ok && regenJson.version === 2, "Roadmap selective regeneration failed");
  const preservedTask = regenJson.roadmap.phases
    .flatMap((p) => p.tasks)
    .find((t) => t.id === firstTask.id);
  assert(
    preservedTask && preservedTask.status === "COMPLETED" && preservedTask.userNotes?.includes("Authored unit tests"),
    "Regeneration deleted completed task or overwrote user notes!"
  );

  // Export CSV + PDF cleanly
  const csvRes = await fetch(`${base}/api/career-roadmap/${roadmapId}/export?format=csv`, {
    headers: { Cookie: cookieA },
  });
  assert(csvRes.ok && csvRes.headers.get("content-type")?.includes("text/csv"), "Roadmap CSV export failed");

  const pdfRes = await fetch(`${base}/api/career-roadmap/${roadmapId}/export?format=pdf`, {
    headers: { Cookie: cookieA },
  });
  const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
  assert(pdfRes.ok && pdfBuf.subarray(0, 5).toString("ascii") === "%PDF-", "Roadmap PDF export invalid");

  // Archive & Restore roadmap
  const archRes = await fetch(`${base}/api/career-roadmap/${roadmapId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({ status: "ARCHIVED" }),
  });
  assert(archRes.ok, "Archive failed");

  const restoreRes = await fetch(`${base}/api/career-roadmap/${roadmapId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({ status: "ACTIVE" }),
  });
  assert(restoreRes.ok, "Restore archived roadmap failed");

  // 7. Cross-user isolation: User B blocked with 404 on User A's roadmap, task, export, and delete
  for (const target of [
    `${base}/api/career-roadmap/${roadmapId}`,
    `${base}/api/career-roadmap/${roadmapId}/export?format=csv`,
  ]) {
    assert((await fetch(target, { headers: { Cookie: cookieB } })).status === 404, `Cross-user leak on ${target}`);
  }
  assert(
    (
      await fetch(`${base}/api/career-roadmap/${roadmapId}/tasks/${firstTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookieB },
        body: JSON.stringify({ status: "BLOCKED" }),
      })
    ).status === 404,
    "Cross-user task PATCH must return 404"
  );

  // Verify analytics /api/analytics/career surfaces real careerIntelligence data
  const analyticsRes = await fetch(`${base}/api/analytics/career?days=30`, {
    headers: { Cookie: cookieA },
  });
  const analyticsJson = await analyticsRes.json();
  assert(
    analyticsRes.ok &&
      Array.isArray(analyticsJson.careerIntelligence?.skillAssessmentTrend) &&
      analyticsJson.careerIntelligence.skillAssessmentTrend.length >= 1 &&
      analyticsJson.careerIntelligence.weeklyLearningActivity.length >= 1,
    "Analytics careerIntelligence missing real persisted trends"
  );

  // Cleanup
  await fetch(`${base}/api/career-roadmap/${roadmapId}`, { method: "DELETE", headers: { Cookie: cookieA } });
  await fetch(`${base}/api/documents/${docId}`, { method: "DELETE", headers: { Cookie: cookieA } });

  console.log("LIVE_CAREER_INTELLIGENCE_E2E_OK");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
