import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import { handleResumeBuilderRoute } from "../worker/resume-builder";
import { handleResumeBuilderRoute as handleBaseResumeBuilderRoute } from "../worker/resume-builder-base";
import {
  ga4ConsentGranted,
  ga4IdentityFromRequest,
  parseGaClientId,
  parseGaSessionId,
  sendGa4Event,
  ga4FunnelEvent,
} from "../worker/ga4-measurement-protocol";
import { seedSession, sqliteD1, TEST_SESSION } from "./helpers/sqlite-d1";

const API_SECRET = "mp-test-secret";
const GA_COOKIES = "_ga=GA1.1.1234567890.1700000000; _ga_PHLN0C7BWF=GS2.1.s1760650000$o4$g1$t1760650100$j0$l0$h0";
const WEBHOOK_SECRET = "whsec_test_ga4";

type Captured = { url: string; redirect: RequestRedirect | undefined; body: { client_id: string; events: Array<{ name: string; params: Record<string, unknown> }> } };

function captureFetch(): { calls: Captured[]; fetchImpl: typeof fetch } {
  const calls: Captured[] = [];
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), redirect: init?.redirect, body: JSON.parse(String(init?.body)) });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  return { calls, fetchImpl };
}

/** Runs waitUntil work synchronously enough for assertions. */
function context() {
  const pending: Promise<unknown>[] = [];
  return { ctx: { waitUntil: (promise: Promise<unknown>) => { pending.push(promise); } }, settle: () => Promise.all(pending) };
}

test("GA cookie parsing supports both _ga and both stream-cookie formats", () => {
  assert.equal(parseGaClientId("GA1.1.1234567890.1700000000"), "1234567890.1700000000");
  assert.equal(parseGaClientId("GA1.2.99.88"), "99.88");
  assert.equal(parseGaClientId("not-a-ga-cookie"), null);
  assert.equal(parseGaSessionId("GS1.1.1760650000.3.1.1760650100.0.0.0"), "1760650000");
  assert.equal(parseGaSessionId("GS2.1.s1760650000$o4$g1$t1760650100$j0$l0$h0"), "1760650000");
  assert.equal(parseGaSessionId("GS2.1.x"), null);
});

test("identity prefers the GA cookie and falls back to a well-formed anonymous id", () => {
  const withCookie = new Request("https://tradehustl3.com/", { headers: { Cookie: GA_COOKIES } });
  assert.deepEqual(ga4IdentityFromRequest(withCookie, "anon-1"), { clientId: "1234567890.1700000000", sessionId: "1760650000" });
  const noCookie = new Request("https://tradehustl3.com/");
  assert.deepEqual(ga4IdentityFromRequest(noCookie, "anon-1"), { clientId: "anon-1", sessionId: null });
  assert.equal(ga4IdentityFromRequest(noCookie, "bad id <script>"), null);
});

test("consent requires an explicit true and no Global Privacy Control signal", () => {
  const plain = new Request("https://tradehustl3.com/");
  const gpc = new Request("https://tradehustl3.com/", { headers: { "Sec-GPC": "1" } });
  assert.equal(ga4ConsentGranted(plain, true), true);
  assert.equal(ga4ConsentGranted(plain, undefined), false);
  assert.equal(ga4ConsentGranted(plain, "true"), false);
  assert.equal(ga4ConsentGranted(gpc, true), false);
});

test("delivery fails closed without the Measurement Protocol API secret", () => {
  const { calls, fetchImpl } = captureFetch();
  const event = ga4FunnelEvent("resume_builder_start");
  assert.ok(event);
  assert.equal(sendGa4Event({ clientId: "1.2", sessionId: null }, event, { config: {}, fetchImpl }), false);
  assert.equal(calls.length, 0);
});

function funnelPost(body: Record<string, unknown>, headers: Record<string, string> = {}): Request {
  return new Request("https://tradehustl3.com/api/resume-builder/funnel-events", {
    method: "POST",
    headers: { "content-type": "application/json", Cookie: GA_COOKIES, ...headers },
    body: JSON.stringify(body),
  });
}

test("a consented funnel event is stored and forwarded to GA4 without identifiers", async () => {
  const { DB, sqlite } = sqliteD1();
  const { calls, fetchImpl } = captureFetch();
  const { ctx, settle } = context();

  const response = await handleResumeBuilderRoute(
    funnelPost({
      eventName: "resume_preview_generated",
      anonymousId: "anon-1",
      resumeId: "resume-secret-id",
      analyticsConsent: true,
      metadata: { utm_source: "google", trade: "HVAC" },
    }),
    { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
    { recoveryContext: ctx, ga4Fetch: fetchImpl },
  );
  await settle();

  assert.equal(response?.status, 201);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events").get() as { n: number }).n, 1);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /measurement_id=G-PHLN0C7BWF/);
  assert.equal(calls[0].redirect, "manual", "Cloudflare Workers throw on redirect: \"error\"");
  assert.equal(calls[0].body.client_id, "1234567890.1700000000");
  const [event] = calls[0].body.events;
  assert.equal(event.name, "resume_preview_generated");
  assert.equal(event.params.session_id, "1760650000");
  assert.equal(event.params.utm_source, "google");
  assert.equal(event.params.trade, undefined, "only campaign keys are forwarded");
  assert.doesNotMatch(JSON.stringify(calls[0].body), /resume-secret-id|anon-1/);
});

test("localhost and preview hosts send nothing to GA4, even with consent, GA cookies and the API secret", async () => {
  const send = async (origin: string) => {
    const { DB, sqlite } = sqliteD1();
    const { calls, fetchImpl } = captureFetch();
    const { ctx, settle } = context();
    const production = funnelPost({ eventName: "resume_builder_start", anonymousId: "anon-1", analyticsConsent: true });
    const response = await handleResumeBuilderRoute(
      new Request(production.url.replace("https://tradehustl3.com", origin), production),
      { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
      { recoveryContext: ctx, ga4Fetch: fetchImpl },
    );
    await settle();
    assert.equal(response?.status, 201, origin);
    assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events").get() as { n: number }).n, 1, `${origin} reached the send decision`);
    return calls.length;
  };
  assert.equal(await send("https://tradehustl3.com"), 1, "control: production sends");
  for (const origin of [
    "http://localhost:5173", "http://127.0.0.1:5174", "http://[::1]:5173",
    "https://tradehustl3-website.example.workers.dev", "https://abc12345-tradehustl3-website.example.workers.dev",
    "https://preview.tradehustl3.com", "https://tradehustl3.com.example.net",
  ]) assert.equal(await send(origin), 0, origin);
});

test("opted-out, GPC, and missing-consent funnel events are stored but never sent to GA4", async () => {
  for (const [body, headers] of [
    [{ analyticsConsent: false }, {}],
    [{}, {}],
    [{ analyticsConsent: true }, { "Sec-GPC": "1" }],
  ] as const) {
    const { DB, sqlite } = sqliteD1();
    const { calls, fetchImpl } = captureFetch();
    const response = await handleResumeBuilderRoute(
      funnelPost({ eventName: "resume_builder_start", anonymousId: "anon-1", ...body }, headers),
      { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
      { ga4Fetch: fetchImpl },
    );
    assert.equal(response?.status, 201);
    assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events").get() as { n: number }).n, 1);
    assert.equal(calls.length, 0);
  }
});

test("consented funnel events without a GA session are stored but not forwarded (prevents (not set) sessions)", async () => {
  for (const cookie of [
    "", // no GA cookies at all: fallback anonymous client id, no session
    "_ga=GA1.1.1234567890.1700000000", // client id only, stream session cookie missing
    "_ga=GA1.1.1234567890.1700000000; _ga_PHLN0C7BWF=GS2.1.xbroken", // unparseable session cookie
  ]) {
    const { DB, sqlite } = sqliteD1();
    const { calls, fetchImpl } = captureFetch();
    const { ctx, settle } = context();
    const response = await handleResumeBuilderRoute(
      funnelPost({ eventName: "resume_builder_start", anonymousId: "anon-1", analyticsConsent: true }, { Cookie: cookie }),
      { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
      { recoveryContext: ctx, ga4Fetch: fetchImpl },
    );
    await settle();
    assert.equal(response?.status, 201, `cookie=${JSON.stringify(cookie)}`);
    assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events").get() as { n: number }).n, 1, "first-party record is kept");
    assert.equal(calls.length, 0, `sessionless event must not reach GA4 (cookie=${JSON.stringify(cookie)})`);
  }
});

// Since Oct 29 2026 sign_up is also stored first-party: it is the only record of a
// confirmed sign-in between the homepage email box and the intake, which A01
// could not see before. (It was GA4-only from Oct 16 as a scope choice.)
test("legacy sign_up stays first-party and is forwarded as login, not registration", async () => {
  const { DB, sqlite } = sqliteD1();
  const { calls, fetchImpl } = captureFetch();
  const { ctx, settle } = context();
  const response = await handleResumeBuilderRoute(
    funnelPost({ eventName: "sign_up", anonymousId: "anon-1", analyticsConsent: true }),
    { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
    { recoveryContext: ctx, ga4Fetch: fetchImpl },
  );
  await settle();
  assert.equal(response?.status, 201);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events WHERE event_name = 'sign_up'").get() as { n: number }).n, 1);
  assert.equal(calls[0].body.events[0].name, "login");
  assert.equal(calls[0].body.events[0].params.method, "magic_link");
});

test("a code sign-in reaches GA4 as method code; unknown methods fall back to magic_link", async () => {
  for (const [sent, expected] of [["code", "code"], ["password", "magic_link"]] as const) {
    const { DB } = sqliteD1();
    const { calls, fetchImpl } = captureFetch();
    const { ctx, settle } = context();
    await handleResumeBuilderRoute(
      funnelPost({ eventName: "sign_up", anonymousId: "anon-1", analyticsConsent: true, metadata: { auth_method: sent } }),
      { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
      { recoveryContext: ctx, ga4Fetch: fetchImpl },
    );
    await settle();
    assert.equal(calls[0].body.events[0].params.method, expected, `auth_method=${sent}`);
  }
});

test("sign-in steps that GA4 does not track are stored but never forwarded", async () => {
  const { DB, sqlite } = sqliteD1();
  const { calls, fetchImpl } = captureFetch();
  const { ctx, settle } = context();
  for (const eventName of ["resume_auth_requested", "resume_auth_link_opened"]) {
    const response = await handleResumeBuilderRoute(
      funnelPost({ eventName, anonymousId: "anon-1", analyticsConsent: true }),
      { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
      { recoveryContext: ctx, ga4Fetch: fetchImpl },
    );
    assert.equal(response?.status, 201);
  }
  await settle();
  assert.equal(calls.length, 0);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events").get() as { n: number }).n, 2);
});

test("purchase cannot be submitted through the public funnel endpoint", async () => {
  const { DB } = sqliteD1();
  const { calls, fetchImpl } = captureFetch();
  const response = await handleResumeBuilderRoute(
    funnelPost({ eventName: "purchase", anonymousId: "anon-1", analyticsConsent: true }),
    { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
    { ga4Fetch: fetchImpl },
  );
  assert.equal(response?.status, 400);
  assert.equal(calls.length, 0);
});

function seedPreviewedResume(sqlite: ReturnType<typeof sqliteD1>["sqlite"]): void {
  seedSession(sqlite);
  sqlite.prepare("INSERT INTO resumes (resume_id, user_id, trade, title, intake_json, generated_json, status) VALUES ('resume-1', 'user-1', 'HVAC & Refrigeration', 'HVAC Technician', '{}', '{}', 'ready')").run();
}

async function withStripe<T>(fn: (forms: URLSearchParams[]) => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  const forms: URLSearchParams[] = [];
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    forms.push(new URLSearchParams(String(init?.body)));
    return new Response(JSON.stringify({ id: `cs_test_${forms.length}`, url: "https://checkout.stripe.com/c/pay/test" }), { status: 200 });
  }) as typeof fetch;
  try {
    return await fn(forms);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function checkoutRequest(body: string, cookies = GA_COOKIES): Request {
  return new Request("https://tradehustl3.com/api/resume-builder/resumes/resume-1/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://tradehustl3.com",
      Cookie: `tradehustl3_resume_session=${TEST_SESSION}; ${cookies}`,
    },
    body,
  });
}

const checkoutEnv = (DB: unknown) => ({ DB, STRIPE_SECRET_KEY: "sk_test", STRIPE_RESUME_PRICE_ID: "price_test" }) as never;

test("consented checkout carries only GA ids in Stripe metadata", async () => {
  const { DB, sqlite } = sqliteD1();
  seedPreviewedResume(sqlite);
  await withStripe(async (forms) => {
    const response = await handleBaseResumeBuilderRoute(
      checkoutRequest(JSON.stringify({ analyticsConsent: true, anonymousId: "anon-1" })),
      checkoutEnv(DB),
    );
    assert.equal(response?.status, 200);
    assert.equal(forms[0].get("metadata[ga_client_id]"), "1234567890.1700000000");
    assert.equal(forms[0].get("metadata[ga_session_id]"), "1760650000");
    for (const field of ["success_url", "cancel_url"]) assert.equal(new URL(forms[0].get(field) ?? "").hostname, "tradehustl3.com", field);
  });
});

test("checkout without consent, with legacy '{}' body, or with GPC adds no GA metadata", async () => {
  for (const [body, extraHeaders] of [
    ["{}", {}],
    ["", {}],
    [JSON.stringify({ analyticsConsent: false }), {}],
    [JSON.stringify({ analyticsConsent: true }), { "Sec-GPC": "1" }],
  ] as const) {
    const { DB, sqlite } = sqliteD1();
    seedPreviewedResume(sqlite);
    await withStripe(async (forms) => {
      const request = checkoutRequest(body);
      for (const [key, value] of Object.entries(extraHeaders)) request.headers.set(key, value);
      const response = await handleBaseResumeBuilderRoute(request, checkoutEnv(DB));
      assert.equal(response?.status, 200, `checkout must still succeed for body ${JSON.stringify(body)}`);
      assert.equal(forms[0].get("metadata[ga_client_id]"), null);
      assert.equal(forms[0].get("metadata[ga_session_id]"), null);
    });
  }
});

test("browser QA marker is a Stripe review hint, suppresses GA ids, and does not alter checkout", async () => {
  const { DB, sqlite } = sqliteD1();
  seedPreviewedResume(sqlite);
  await withStripe(async (forms) => {
    const response = await handleBaseResumeBuilderRoute(
      checkoutRequest(JSON.stringify({ analyticsConsent: true, anonymousId: "anon-1" }), `${GA_COOKIES}; th3_qa=1`),
      checkoutEnv(DB),
    );
    assert.equal(response?.status, 200);
    assert.equal(forms[0].get("metadata[th3_qa_marker]"), "browser_requested");
    assert.equal(forms[0].get("payment_intent_data[metadata][th3_qa_marker]"), "browser_requested");
    assert.equal(forms[0].get("metadata[ga_client_id]"), null);
    assert.equal(forms[0].get("metadata[ga_session_id]"), null);
    assert.equal(forms[0].get("line_items[0][price]"), "price_test");
    assert.equal(forms[0].get("mode"), "payment");
    assert.deepEqual({ ...sqlite.prepare("SELECT status, amount_total FROM resume_orders").get() }, { status: "pending", amount_total: 999 });
  });
});

test("only the protected smoke account gets a verified smoke marker", async () => {
  const { DB, sqlite } = sqliteD1();
  seedPreviewedResume(sqlite);
  sqlite.prepare("UPDATE users SET email = ? WHERE user_id = 'user-1'").run("smoke-test@tradehustl3.invalid");
  await withStripe(async (forms) => {
    const response = await handleBaseResumeBuilderRoute(
      checkoutRequest(JSON.stringify({ analyticsConsent: true })),
      checkoutEnv(DB),
    );
    assert.equal(response?.status, 200);
    assert.equal(forms[0].get("metadata[th3_qa_marker]"), "verified_smoke");
    assert.equal(forms[0].get("payment_intent_data[metadata][th3_qa_marker]"), "verified_smoke");
    assert.equal(forms[0].get("metadata[ga_client_id]"), null);
  });
});

test("client body cannot spoof verified smoke identity or a QA marker", async () => {
  const { DB, sqlite } = sqliteD1();
  seedPreviewedResume(sqlite);
  await withStripe(async (forms) => {
    const response = await handleBaseResumeBuilderRoute(
      checkoutRequest(JSON.stringify({ analyticsConsent: true, th3_qa_marker: "verified_smoke", email: "smoke-test@tradehustl3.invalid" })),
      checkoutEnv(DB),
    );
    assert.equal(response?.status, 200);
    assert.equal(forms[0].get("metadata[th3_qa_marker]"), null);
    assert.equal(forms[0].get("payment_intent_data[metadata][th3_qa_marker]"), null);
    assert.equal(forms[0].get("metadata[ga_client_id]"), "1234567890.1700000000");
  });
});

function paidEvent(eventId: string, metadata: Record<string, string>): string {
  return JSON.stringify({
    id: eventId,
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_order_1",
        client_reference_id: "order-1",
        payment_status: "paid",
        amount_total: 999,
        currency: "usd",
        payment_intent: "pi_test_1",
        customer_details: { email: "account@example.com" },
        metadata: { order_id: "order-1", resume_id: "resume-1", user_id: "user-1", product: "resume_builder_mvp", ...metadata },
      },
    },
  });
}

async function deliverWebhook(env: Record<string, unknown>, payload: string, dependencies: Record<string, unknown>, origin = "https://tradehustl3.com"): Promise<Response | null> {
  const t = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", WEBHOOK_SECRET).update(`${t}.${payload}`).digest("hex");
  return handleResumeBuilderRoute(new Request(`${origin}/api/resume-builder/stripe/webhook`, {
    method: "POST",
    headers: { "Stripe-Signature": `t=${t},v1=${signature}`, "Content-Type": "application/json" },
    body: payload,
  }), env as never, dependencies as never);
}

function seedPendingOrder(): ReturnType<typeof sqliteD1> {
  const db = sqliteD1();
  seedSession(db.sqlite);
  db.sqlite.prepare("INSERT INTO resumes (resume_id, user_id, trade, title, intake_json, status) VALUES ('resume-1', 'user-1', 'HVAC & Refrigeration', 'HVAC Technician', '{}', 'ready')").run();
  db.sqlite.prepare("INSERT INTO resume_orders (order_id, user_id, resume_id, email, plan, amount_total, currency, status) VALUES ('order-1', 'user-1', 'resume-1', 'account@example.com', 'resume_mvp_999', 999, 'usd', 'pending')").run();
  return db;
}

test("verified Stripe payment sends one GA4 purchase, and replays do not double-count", async () => {
  const { DB, sqlite } = seedPendingOrder();
  const { calls, fetchImpl } = captureFetch();
  const { ctx, settle } = context();
  const env = { DB, STRIPE_RESUME_WEBHOOK_SECRET: WEBHOOK_SECRET, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET };
  const metadata = { ga_client_id: "1234567890.1700000000", ga_session_id: "1760650000" };

  assert.equal((await deliverWebhook(env, paidEvent("evt_1", metadata), { recoveryContext: ctx, ga4Fetch: fetchImpl }))?.status, 200);
  assert.equal((await deliverWebhook(env, paidEvent("evt_1", metadata), { recoveryContext: ctx, ga4Fetch: fetchImpl }))?.status, 200);
  await settle();

  assert.equal((sqlite.prepare("SELECT status FROM resume_orders WHERE order_id = 'order-1'").get() as { status: string }).status, "paid");
  assert.equal(calls.length, 1);
  const [event] = calls[0].body.events;
  assert.equal(event.name, "purchase");
  assert.equal(event.params.transaction_id, "order-1");
  assert.equal(event.params.value, 9.99);
  assert.equal(event.params.currency, "USD");
  assert.equal(event.params.session_id, "1760650000");
  assert.doesNotMatch(JSON.stringify(calls[0].body), /account@example\.com|resume-1|user-1/);
  const results = sqlite.prepare("SELECT event_name, result, http_status FROM ga4_delivery_results").all() as Array<Record<string, unknown>>;
  assert.deepEqual(results.map((row) => ({ ...row })), [{ event_name: "purchase", result: "accepted", http_status: 204 }]);
  assert.deepEqual({ ...sqlite.prepare("SELECT order_ref, product, status FROM ga4_purchase_deliveries").get() }, { order_ref: "order-1", product: "resume_builder", status: "accepted" });
});

test("the purchase event comes from Stripe's webhook alone: no browser, cookies or page hostname needed", async () => {
  assert.equal(typeof window, "undefined");
  // The second address is not a production host: the webhook must not consult the visitor hostname gate.
  for (const origin of ["https://tradehustl3.com", "https://webhook.example"]) {
    const { DB } = seedPendingOrder();
    const { calls, fetchImpl } = captureFetch();
    const { ctx, settle } = context();
    const env = { DB, STRIPE_RESUME_WEBHOOK_SECRET: WEBHOOK_SECRET, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET };
    const metadata = { ga_client_id: "1234567890.1700000000", ga_session_id: "1760650000" };
    assert.equal((await deliverWebhook(env, paidEvent("evt_host", metadata), { recoveryContext: ctx, ga4Fetch: fetchImpl }, origin))?.status, 200);
    await settle();
    assert.deepEqual(calls.map((call) => call.body.events[0].name), ["purchase"], origin);
  }
});

test("two simultaneous Stripe deliveries for one order send one GA4 purchase", async () => {
  const { DB } = seedPendingOrder();
  const { calls, fetchImpl } = captureFetch();
  const { ctx, settle } = context();
  const env = { DB, STRIPE_RESUME_WEBHOOK_SECRET: WEBHOOK_SECRET, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET };
  const metadata = { ga_client_id: "1234567890.1700000000", ga_session_id: "1760650000" };
  await Promise.all(["evt_a", "evt_b"].map((id) => deliverWebhook(env, paidEvent(id, metadata), { recoveryContext: ctx, ga4Fetch: fetchImpl })));
  await settle();
  assert.equal(calls.length, 1);
});

test("verified payment with a consented client id but no GA session still reports the purchase", async () => {
  // The funnel endpoint skips sessionless events; revenue deliberately does not.
  const { DB } = seedPendingOrder();
  const { calls, fetchImpl } = captureFetch();
  const { ctx, settle } = context();
  const env = { DB, STRIPE_RESUME_WEBHOOK_SECRET: WEBHOOK_SECRET, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET };
  const metadata = { ga_client_id: "1234567890.1700000000" };
  assert.equal((await deliverWebhook(env, paidEvent("evt_3", metadata), { recoveryContext: ctx, ga4Fetch: fetchImpl }))?.status, 200);
  await settle();
  assert.equal(calls.length, 1);
  const [event] = calls[0].body.events;
  assert.equal(event.name, "purchase");
  assert.equal(event.params.session_id, undefined);
});

test("verified payment without consented GA ids still fulfills but sends nothing to GA4", async () => {
  const { DB, sqlite } = seedPendingOrder();
  const { calls, fetchImpl } = captureFetch();
  const env = { DB, STRIPE_RESUME_WEBHOOK_SECRET: WEBHOOK_SECRET, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET };
  assert.equal((await deliverWebhook(env, paidEvent("evt_2", {}), { ga4Fetch: fetchImpl }))?.status, 200);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM entitlements WHERE source_order_id = 'order-1'").get() as { n: number }).n, 1);
  assert.equal(calls.length, 0);
  assert.equal((sqlite.prepare("SELECT status FROM ga4_purchase_deliveries WHERE order_ref = 'order-1'").get() as { status: string }).status, "no_ga_identity");
});

test("a missing Measurement Protocol secret is logged instead of dropping events silently", () => {
  const { calls, fetchImpl } = captureFetch();
  const warnings: unknown[][] = [];
  const original = console.warn;
  console.warn = (...args: unknown[]) => { warnings.push(args); };
  try {
    const event = ga4FunnelEvent("begin_checkout");
    assert.ok(event);
    const sent = sendGa4Event({ clientId: "1234567890.1700000000", sessionId: "1760650000" }, event, {
      config: { GA4_MEASUREMENT_PROTOCOL_API_SECRET: "" },
      fetchImpl,
    });
    assert.equal(sent, false);
  } finally {
    console.warn = original;
  }
  assert.equal(calls.length, 0);
  assert.equal(warnings.length, 1);
  assert.match(String(warnings[0][0]), /GA4_MEASUREMENT_PROTOCOL_API_SECRET is not set/);
  assert.equal(warnings[0][1], "begin_checkout");
});

test("legacy entry view is diagnostic and canonical start is counted at most once per browser session", async () => {
  const { DB, sqlite } = sqliteD1();
  const { calls, fetchImpl } = captureFetch();
  const { ctx, settle } = context();
  const env = { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET };
  const deps = { recoveryContext: ctx, ga4Fetch: fetchImpl };
  const body = { sessionId: "session-1", anonymousId: "anon-1", analyticsConsent: true };
  const post = (eventName: string, extra = {}) => handleResumeBuilderRoute(funnelPost({ ...body, eventName, ...extra }), env, deps);
  assert.equal((await post("resume_builder_start"))?.status, 201);
  assert.equal((await post("resume_start_v2"))?.status, 201);
  assert.equal((await post("resume_start_v2"))?.status, 202, "guest→signed-in/retry is not a second start");
  assert.equal((await post("resume_start_v2", { sessionId: "session-2" }))?.status, 201);
  await settle();
  assert.deepEqual(calls.map(call => call.body.events[0].name), ["resume_entry_view", "resume_start_v2", "resume_start_v2"]);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events WHERE event_name = 'resume_builder_start'").get() as { n: number }).n, 1);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events WHERE event_name = 'resume_start_v2'").get() as { n: number }).n, 2);
  assert.equal((await post("account_registered"))?.status, 400, "public funnel cannot fabricate registration");
});
