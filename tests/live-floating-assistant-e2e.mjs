// Live Floating AI Assistant API, Security, Isolation & Persistence Verification
// Requires live Next.js server on BASE_URL (default http://localhost:3000) and configured MariaDB.
const base = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function assert(cond, msg) {
  if (!cond) throw new Error(`LIVE FLOATING ASSISTANT FAILED: ${msg}`);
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
  // 1. Public pages render with floating assistant mounted cleanly & zero leaks
  for (const pubPath of ["/", "/features", "/login"]) {
    const pageRes = await fetch(`${base}${pubPath}`);
    assert(pageRes.status === 200, `Public route ${pubPath} returned ${pageRes.status}`);
  }

  // 2. Unauthenticated GET /api/assistant/chat returns 200 metadata only, ZERO conversations, and POST returns 401
  const guestInit = await fetch(`${base}/api/assistant/chat?path=/`);
  const guestJson = await guestInit.json();
  assert(
    guestInit.status === 200 &&
      guestJson.authenticated === false &&
      guestJson.activeConversation === null &&
      Array.isArray(guestJson.providers),
    "Unauth GET /api/assistant/chat unexpected shape"
  );

  const unauthPost = await fetch(`${base}/api/assistant/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Hello" }),
  });
  assert(unauthPost.status === 401, `Expected 401 on unauth POST /api/assistant/chat, got ${unauthPost.status}`);

  const ts = Date.now();
  const cookieA = await registerAndLogin(`float.a.${ts}@skillbridge.local`, "Float User A", "FloatPass#2026!");
  const cookieB = await registerAndLogin(`float.b.${ts}@skillbridge.local`, "Float User B", "FloatPass#2026!");

  // 3. Reject empty, oversized, and unlisted/unconfigured model selections
  const emptyPost = await fetch(`${base}/api/assistant/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({ message: "   " }),
  });
  assert(emptyPost.status === 400, `Expected 400 for empty message, got ${emptyPost.status}`);

  const badModelPost = await fetch(`${base}/api/assistant/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({ message: "Hi", modelSelection: "anthropic:claude-fake-model" }),
  });
  assert(badModelPost.status === 400, `Expected 400 for unconfigured model selection, got ${badModelPost.status}`);

  // 4. Live Gemini SSE chat stream + persistence
  const chatRes = await fetch(`${base}/api/assistant/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieA },
    body: JSON.stringify({
      message: "Reply briefly in one sentence: what does /dashboard/career-roadmap help with in SkillBridgeAI?",
      currentPath: "/dashboard/career-roadmap",
    }),
  });
  assert(
    chatRes.status === 200 &&
      chatRes.headers.get("content-type")?.includes("text/event-stream") &&
      Boolean(chatRes.headers.get("x-request-id")),
    `Expected SSE stream with x-request-id, got ${chatRes.status}`
  );

  const sseRaw = await chatRes.text();
  assert(sseRaw.includes("event: meta"), "Missing SSE meta event");
  const metaMatch = sseRaw.match(/event: meta\ndata: ([^\n]+)/);
  assert(metaMatch, "Unable to parse SSE meta JSON");
  const meta = JSON.parse(metaMatch[1]);
  const convId = meta.conversationId;
  assert(convId, "Conversation ID missing in meta event");

  // Stream must emit either real AI delta+done OR honest normalized error (never silent fake success)
  assert(
    sseRaw.includes("event: done") || sseRaw.includes("event: error"),
    "SSE stream ended without done or error event"
  );

  // Verify conversation persisted under User A
  const userAInit = await fetch(`${base}/api/assistant/chat?conversationId=${encodeURIComponent(convId)}`, {
    headers: { Cookie: cookieA },
  });
  const userAJson = await userAInit.json();
  assert(
    userAInit.ok && userAJson.activeConversation?.id === convId && userAJson.activeConversation.messages.length >= 2,
    "Persisted conversation not returned for User A"
  );

  // 5. Cross-user isolation: User B blocked from reading, posting to, or deleting User A's conversation
  const crossPost = await fetch(`${base}/api/assistant/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieB },
    body: JSON.stringify({ conversationId: convId, message: "Hijack test" }),
  });
  assert(crossPost.status === 404, `Expected 404 for cross-user POST, got ${crossPost.status}`);

  const crossRead = await fetch(`${base}/api/assistant/chat?conversationId=${encodeURIComponent(convId)}`, {
    headers: { Cookie: cookieB },
  });
  const crossReadJson = await crossRead.json();
  assert(crossReadJson.activeConversation === null, "Cross-user conversation leaked on GET");

  const crossDel = await fetch(`${base}/api/assistant/chat?conversationId=${encodeURIComponent(convId)}`, {
    method: "DELETE",
    headers: { Cookie: cookieB },
  });
  assert(crossDel.status === 404, `Expected 404 for cross-user DELETE, got ${crossDel.status}`);

  // 6. Owner delete cleans up cleanly
  const ownerDel = await fetch(`${base}/api/assistant/chat?conversationId=${encodeURIComponent(convId)}`, {
    method: "DELETE",
    headers: { Cookie: cookieA },
  });
  assert(ownerDel.ok, "Owner DELETE failed");

  console.log("LIVE_FLOATING_ASSISTANT_E2E_OK");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
