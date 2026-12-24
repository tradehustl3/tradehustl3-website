import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { handleProgramInquiry, type ProgramInquiryDependencies } from "../worker/book-program-inquiry";
import { ga4LeadOfferForInterest, recordAcceptedGa4Lead, type Ga4LeadOffer } from "../worker/ga4-lead";
import { sqliteD1 } from "./helpers/sqlite-d1";

const cookies = "_ga=GA1.1.1234567890.1700000000; _ga_PHLN0C7BWF=GS2.1.s1760650000$o4$g1$t1760650100$j0$l0$h0";
const EMAIL = "private@example.com";

function setup() {
  const { DB, sqlite } = sqliteD1();
  const sent: string[] = [], pending: Promise<unknown>[] = [];
  const env = { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: "test-only" };
  const ctx = { waitUntil(promise: Promise<unknown>) { pending.push(promise); } };
  const fetchImpl = (async (_url, init) => { sent.push(String(init?.body)); return new Response(null, { status: 204 }); }) as typeof fetch;
  const lead = (email: string, offer: Ga4LeadOffer, options: { consent?: unknown; headers?: Record<string, string>; host?: string } = {}) =>
    recordAcceptedGa4Lead(
      new Request(`https://${options.host ?? "tradehustl3.com"}/api/subscribe`, { headers: { Cookie: cookies, ...options.headers } }),
      env, ctx, { email, offer, analyticsConsent: options.consent ?? true }, fetchImpl,
    );
  const claims = () => sqlite.prepare("SELECT * FROM ga4_lead_claims").all() as Array<{ lead_key: string; offer: string }>;
  return { DB, sqlite, sent, pending, lead, claims };
}

test("one person is one lead across every offer, replay and simultaneous request", async () => {
  const h = setup();
  await Promise.all([h.lead(EMAIL, "top_10_trades"), h.lead(" Private@Example.com ", "top_10_trades")]);
  for (const offer of ["newsletter", "book_sample", "school_program_inquiry"] as const) await h.lead(EMAIL, offer);
  await h.lead("second@example.com", "newsletter");
  await Promise.all(h.pending);
  assert.deepEqual(h.sent.map((body) => JSON.parse(body).events[0]).map((e) => [e.name, e.params.content_name]),
    [["lead_v2", "top_10_trades"], ["lead_v2", "newsletter"]]);
  assert.equal(h.claims().length, 2);
  assert.equal((h.sqlite.prepare("SELECT COUNT(*) AS n FROM ga4_delivery_results WHERE event_name='lead_v2' AND result='accepted'").get() as { n: number }).n, 2);
});

test("neither GA4 nor the claim table receives the email", async () => {
  const h = setup();
  await h.lead(EMAIL, "newsletter");
  assert.doesNotMatch(h.sent.join() + JSON.stringify(h.claims()), /private|example\.com/i);
  assert.doesNotMatch(h.sent.join(), new RegExp(h.claims()[0].lead_key));
});

test("opt-out, GPC, QA, a non-production host, no GA session and smoke accounts are not counted and keep the claim free", async () => {
  const h = setup();
  await h.lead(EMAIL, "newsletter", { consent: false });
  await h.lead(EMAIL, "newsletter", { headers: { "Sec-GPC": "1" } });
  await h.lead(EMAIL, "newsletter", { headers: { Cookie: `${cookies}; th3_qa=1` } });
  await h.lead(EMAIL, "newsletter", { host: "preview.workers.dev" });
  await h.lead(EMAIL, "newsletter", { headers: { Cookie: "" } });
  await h.lead("smoke-test@tradehustl3.invalid", "newsletter");
  assert.equal(h.sent.length + h.claims().length, 0);
  await h.lead(EMAIL, "newsletter");
  assert.equal(h.sent.length, 1);
});

test("a missing migration skips the count without failing the request", async () => {
  const h = setup();
  h.sqlite.exec("DROP TABLE ga4_lead_claims");
  await assert.doesNotReject(h.lead(EMAIL, "newsletter"));
  assert.equal(h.sent.length, 0);
});

test("a program inquiry is counted only after it is stored; spam and invalid requests are not", async () => {
  const { DB, sqlite } = sqliteD1();
  const counted: Array<[string, unknown, number]> = [];
  const stored = () => (sqlite.prepare("SELECT COUNT(*) AS n FROM book_program_inquiries").get() as { n: number }).n;
  const deps: ProgramInquiryDependencies = {
    siteUrl: "https://tradehustl3.com", checkRateLimit: async () => true, sha256Hex: async (v) => v, requestIp: () => "203.0.113.9",
    readJsonBody: async (request) => await request.json() as Record<string, unknown>,
    syncContact: async () => {}, queueContactSync: async () => true, logEvent: () => {},
    recordLead: async (inquiry, consent) => { counted.push([inquiry.email, consent, stored()]); },
  };
  const { PROGRAM_TYPES, PROGRAM_FORMATS, PROGRAM_INQUIRY_HONEYPOT } = await import("../app/book/program-inquiry-options");
  const valid = { organization: "Westside College", contactName: "Pat Lee", email: EMAIL, programType: PROGRAM_TYPES[0], format: PROGRAM_FORMATS[0], copies: 30, analyticsConsent: true };
  const post = (body: unknown) => handleProgramInquiry(new Request("https://tradehustl3.com/api/book/program-inquiry", { method: "POST", body: JSON.stringify(body) }), { DB }, deps);
  await post({ ...valid, [PROGRAM_INQUIRY_HONEYPOT]: "x" });
  await post({ ...valid, email: "nope" });
  assert.deepEqual(counted, []);
  assert.equal((await post(valid)).status, 200);
  assert.deepEqual(counted, [[EMAIL, true, 1]]);
});

test("every live lead form reports consent and both server routes count accepted leads", () => {
  assert.match(readFileSync("app/resource-form.tsx", "utf8"), /interest: resolvedSignupInterest,.*\banalyticsConsent: ga4TrackingAllowed\(\)/);
  assert.match(readFileSync("app/book/program-inquiry-form.tsx", "utf8"), /analyticsConsent: ga4TrackingAllowed\(\)/);
  const worker = readFileSync("worker/index.ts", "utf8");
  assert.equal((worker.match(/recordAcceptedGa4Lead\(request, env, ctx/g) ?? []).length, 2);
  assert.ok(worker.indexOf("INSERT INTO subscribers") < worker.indexOf("await recordAcceptedGa4Lead"));
  assert.deepEqual(["Book 7-Page Sample", "Top 10 Trades", "The TRADE HUSTL3 Book", "School / Workforce Partnership", "General TRADE HUSTL3 Updates"].map(ga4LeadOfferForInterest),
    ["book_sample", "top_10_trades", "top_10_trades", "school_program_inquiry", "newsletter"]);
});
