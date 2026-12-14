import assert from "node:assert/strict";
import test from "node:test";
import {
  errorCode,
  resolveRequestId,
  resolveVersionedAlias,
  VERSIONED_PATH_ALIASES,
  withApiContract,
} from "../worker/api-contract";
import { handleResumeBuilderRoute } from "../worker/resume-builder-monitored";

test("a well-formed caller request ID is kept; anything else is replaced", () => {
  const keep = resolveRequestId(new Request("https://tradehustl3.com/api/health", { headers: { "X-Request-Id": "n8n-run-12345:abc" } }));
  assert.equal(keep, "n8n-run-12345:abc");
  for (const bad of ["", "short", "has spaces in it", "x".repeat(129), "<script>alert(1)</script>"]) {
    const id = resolveRequestId(new Request("https://tradehustl3.com/api/health", { headers: bad ? { "X-Request-Id": bad } : {} }));
    assert.match(id, /^[0-9a-f-]{36}$/);
  }
});

test("JSON errors gain the standard envelope and keep their existing fields", async () => {
  const response = await withApiContract(
    Response.json({ ok: false, message: "Too many attempts.", code: "CORRECTION_PERIOD_ENDED" }, { status: 409 }),
    "/api/resume-builder/resumes/x/generate",
    "req-12345678",
  );
  assert.equal(response.status, 409);
  assert.equal(response.headers.get("x-request-id"), "req-12345678");
  assert.deepEqual(await response.json(), {
    ok: false,
    message: "Too many attempts.",
    code: "CORRECTION_PERIOD_ENDED",
    error: { code: "correction_period_ended", message: "Too many attempts." },
    requestId: "req-12345678",
  });

  const limited = await withApiContract(Response.json({ ok: false, message: "Slow down." }, { status: 429, headers: { "Retry-After": "60" } }), "/api/subscribe", "req-12345678");
  assert.equal(limited.headers.get("retry-after"), "60");
  assert.deepEqual((await limited.json() as { error: unknown }).error, { code: "rate_limited", message: "Slow down." });
});

test("success bodies, non-JSON bodies, webhooks and pages are left as they are", async () => {
  const ok = await withApiContract(Response.json({ ok: true, resumeId: "r" }), "/api/resume-builder/resumes", "req-12345678");
  assert.deepEqual(await ok.json(), { ok: true, resumeId: "r" });
  assert.equal(ok.headers.get("x-request-id"), "req-12345678");

  const text = await withApiContract(new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } }), "/api/ebook-download", "req-12345678");
  assert.equal(await text.text(), "Method Not Allowed");
  assert.equal(text.headers.get("allow"), "POST");

  const webhook = await withApiContract(Response.json({ received: false }, { status: 400 }), "/api/stripe/webhook", "req-12345678");
  assert.deepEqual(await webhook.json(), { received: false });
  assert.equal(webhook.headers.get("x-request-id"), "req-12345678");

  const page = new Response("<html></html>", { status: 404 });
  assert.equal(await withApiContract(page, "/missing", "req-12345678"), page);
});

test("error codes follow the status table", () => {
  assert.equal(errorCode(400), "invalid_request");
  assert.equal(errorCode(401), "unauthorized");
  assert.equal(errorCode(413), "payload_too_large");
  assert.equal(errorCode(503), "service_unavailable");
  assert.equal(errorCode(599), "internal_error");
  assert.equal(errorCode(418), "request_failed");
  assert.equal(errorCode(400, "not a code!"), "invalid_request");
});

test("versioned internal and webhook paths map onto the current routes with the request intact", async () => {
  for (const [alias, target] of Object.entries(VERSIONED_PATH_ALIASES)) {
    const rewritten = resolveVersionedAlias(new Request(`https://tradehustl3.com${alias}?window=7d`, {
      method: "POST",
      headers: { Authorization: "Bearer secret", "Stripe-Signature": "t=1,v1=abc" },
      body: "{\"a\":1}",
    }));
    const url = new URL(rewritten.url);
    assert.equal(url.pathname, target);
    assert.equal(url.search, "?window=7d");
    assert.equal(rewritten.method, "POST");
    assert.equal(rewritten.headers.get("authorization"), "Bearer secret");
    assert.equal(rewritten.headers.get("stripe-signature"), "t=1,v1=abc");
    assert.equal(await rewritten.text(), "{\"a\":1}");
  }
  const other = new Request("https://tradehustl3.com/api/health");
  assert.equal(resolveVersionedAlias(other), other);
});

test("the v1 purchase-status alias is guarded by the same bearer secret", async () => {
  const request = resolveVersionedAlias(new Request("https://tradehustl3.com/api/internal/v1/purchase-status", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer wrong-secret-value-0000000000000000" },
    body: JSON.stringify({ resumeId: "4d0c8c39-0b8f-4c43-9d55-3f8e3b2f6a10" }),
  }));
  const response = await handleResumeBuilderRoute(request, {
    DB: {} as D1Database,
    N8N_RESUME_STATUS_SECRET: "the-real-purchase-status-secret-0123456789",
  } as Parameters<typeof handleResumeBuilderRoute>[1]);
  assert.ok(response);
  assert.equal(response.status, 401);
});

test("state-changing routes refuse browser-marked cross-site requests that omit Origin", async () => {
  const DB = { prepare() { return { bind() { return { async first() { return null; }, async run() { return { meta: { changes: 0 } }; } }; } }; } } as unknown as D1Database;
  const logout = (headers: Record<string, string>) => handleResumeBuilderRoute(new Request("https://tradehustl3.com/api/resume-builder/auth/logout", {
    method: "POST",
    headers,
  }), { DB } as Parameters<typeof handleResumeBuilderRoute>[1]);
  for (const site of ["cross-site", "same-site"]) {
    assert.equal((await logout({ "Sec-Fetch-Site": site }))?.status, 403, site);
  }
  assert.equal((await logout({ Origin: "https://evil.example" }))?.status, 403);
  for (const headers of [{ "Sec-Fetch-Site": "same-origin" }, { Origin: "https://tradehustl3.com" }, {}] as Array<Record<string, string>>) {
    assert.notEqual((await logout(headers))?.status, 403, JSON.stringify(headers));
  }
});
