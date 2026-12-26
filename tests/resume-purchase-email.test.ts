import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import test, { type TestContext } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { handleResumeBuilderRoute } from "../worker/resume-builder";
import { runDeliveryRetries } from "../worker/delivery-queue";
import {
  deliverResumePurchaseEmail,
  performQueuedResumePurchaseEmail,
  resumePurchaseEmail,
  resumeWorkspaceUrl,
} from "../worker/resume-purchase-email";
import { SMOKE_TEST_EMAIL } from "../worker/resume-builder-base";
import { FLOW_COMPLETE, FlowSteps, reviewFlowStep } from "../app/resume-builder/flow-steps";
import { safeSignInReturn, signInReturnUrl } from "../app/resume-builder/return-urls";
import { sqliteD1, seedSession } from "./helpers/sqlite-d1";

// Stripe receipts are off for the $9.99 unlock, so the verified webhook sends
// the buyer one "your resume is ready" email through Zoho, at most once per order.

const WEBHOOK_SECRET = "whsec_test_purchase_email";
const RESUME_ID = "6f1b8f5e-2c47-4a6e-9a51-0d3c9f7e2b14";
const BUYER = "account@example.com";
const DETAILS = { orderId: "order-1", resumeId: RESUME_ID, amountCents: 999, correctionsIncluded: 3, correctionDays: 7 };

type ZohoCall = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

function mockZoho(t: TestContext, statuses: number[] = [200]) {
  const calls: ZohoCall[] = [];
  t.mock.method(globalThis, "fetch", async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push({ url, headers: init?.headers as Record<string, string>, body: JSON.parse(String(init?.body ?? "{}")) });
    const status = statuses[Math.min(calls.length - 1, statuses.length - 1)];
    return new Response(JSON.stringify({ ok: status < 300 }), { status, headers: { "Content-Type": "application/json" } });
  });
  return calls;
}

function setup(email = BUYER) {
  const { DB, sqlite } = sqliteD1();
  seedSession(sqlite, "user-1", email);
  sqlite.prepare("INSERT INTO resumes (resume_id,user_id,trade,title,intake_json,generated_json,status,theme,generation_track) VALUES (?,'user-1','HVAC','HVAC Technician','{}','{}','ready','plain','plain')").run(RESUME_ID);
  sqlite.prepare("INSERT INTO resume_orders (order_id,user_id,resume_id,email,plan,amount_total,currency,status) VALUES ('order-1','user-1',?,?,'resume_mvp_999',999,'usd','pending')").run(RESUME_ID, email);
  const env = {
    DB,
    STRIPE_RESUME_WEBHOOK_SECRET: WEBHOOK_SECRET,
    ZOHO_SEND_MAIL_TOKEN: "shared-send-token",
    ZOHO_AGENT_MODE: "live",
    ZOHO_RESUME_TOKEN: "resume-agent-token",
  };
  const webhook = async (eventId: string) => {
    const payload = JSON.stringify({
      id: eventId,
      type: "checkout.session.completed",
      data: { object: {
        id: `cs_${eventId}`, client_reference_id: "order-1", payment_status: "paid", amount_total: 999, currency: "usd",
        payment_intent: "pi_test_1", customer_details: { email },
        metadata: { order_id: "order-1", resume_id: RESUME_ID, user_id: "user-1", product: "resume_builder_mvp" },
      } },
    });
    const stamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac("sha256", WEBHOOK_SECRET).update(`${stamp}.${payload}`).digest("hex");
    const response = await handleResumeBuilderRoute(new Request("https://tradehustl3.com/api/resume-builder/stripe/webhook", {
      method: "POST", headers: { "Stripe-Signature": `t=${stamp},v1=${signature}`, "Content-Type": "application/json" }, body: payload,
    }), env as never, {});
    assert.equal(response?.status, 200, await response?.clone().text());
  };
  const jobs = () => sqlite.prepare("SELECT job_id, kind, status, attempts, last_error FROM lead_delivery_jobs ORDER BY job_id").all() as
    Array<{ job_id: string; kind: string; status: string; attempts: number; last_error: string | null }>;
  return { sqlite, env, webhook, jobs };
}

const zohoCalls = (calls: ZohoCall[]) => calls.filter((call) => call.url === "https://cpaas.zoho.com/v1.1/email");

test("the first verified payment sends one Zoho email with a link back to the buyer's workspace", async (t) => {
  t.mock.method(console, "error", () => {});
  const calls = mockZoho(t);
  const s = setup();
  await s.webhook("evt_paid");

  const sent = zohoCalls(calls);
  assert.equal(sent.length, 1);
  const [{ headers, body }] = sent;
  assert.equal(headers.Authorization, "Zoho-enczapikey resume-agent-token", "the Resume agent's Zoho token sends it");
  assert.deepEqual(body.from, { address: "resume@tradehustl3.com", name: "TRADE HUSTL3" });
  assert.deepEqual(body.to, [{ email_address: { address: BUYER } }]);
  assert.equal(body.subject, "Your TRADE HUSTL3 resume is ready");
  assert.match(String(body.htmlbody), new RegExp(`href="https://tradehustl3\\.com/resume-builder/review\\?resume_id=${RESUME_ID}"`));
  assert.match(String(body.textbody), /Open my resume: https:\/\/tradehustl3\.com\/resume-builder\/review\?resume_id=/);
  assert.equal(body.attachments, undefined, "no files are attached");
  assert.ok(!calls.some((call) => call.url.includes("brevo")), "nothing goes to Brevo");
  assert.deepEqual(s.jobs(), [], "the claim is cleared after a successful send");

  // Stripe retries the same event and can send a second one: neither emails again.
  await s.webhook("evt_paid");
  await s.webhook("evt_paid_again");
  assert.equal(zohoCalls(calls).length, 1);
});

test("a failed send is kept for the retry sweep, which sends it once the order is still paid", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "log", () => {});
  const calls = mockZoho(t, [503, 200]);
  const s = setup();
  await s.webhook("evt_paid");
  assert.equal(zohoCalls(calls).length, 1);
  const [job] = s.jobs();
  assert.equal(job.job_id, "resume_purchase_email:order-1");
  assert.equal(job.status, "pending");
  assert.match(String(job.last_error), /503/);
  assert.ok(!String(job.last_error).includes(BUYER), "no address in the stored error");

  // Payment is fulfilled regardless of email.
  const paid = s.sqlite.prepare("SELECT status FROM resume_orders WHERE order_id = 'order-1'").get() as { status: string };
  assert.equal(paid.status, "paid");

  const summary = await runDeliveryRetries(s.env.DB, {
    perform: (queued) => performQueuedResumePurchaseEmail(s.env, queued),
    onDeadLetter: async () => {},
    now: () => Date.now() + 3_600_000,
  });
  assert.deepEqual(summary, { attempted: 1, delivered: 1, failed: 0, held: 0 });
  assert.equal(zohoCalls(calls).length, 2);
  assert.deepEqual(s.jobs(), []);
});

test("a queued email for an order refunded since is dropped without sending", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "log", () => {});
  const calls = mockZoho(t, [500]);
  const s = setup();
  await s.webhook("evt_paid");
  s.sqlite.prepare("UPDATE resume_orders SET status = 'refunded' WHERE order_id = 'order-1'").run();
  await runDeliveryRetries(s.env.DB, {
    perform: (queued) => performQueuedResumePurchaseEmail(s.env, queued),
    onDeadLetter: async () => {},
    now: () => Date.now() + 3_600_000,
  });
  assert.equal(zohoCalls(calls).length, 1, "only the first, failed attempt");
  assert.deepEqual(s.jobs(), []);
});

test("the synthetic smoke-test account never gets the email", async (t) => {
  const calls = mockZoho(t);
  const s = setup(SMOKE_TEST_EMAIL);
  await s.webhook("evt_smoke");
  assert.equal(zohoCalls(calls).length, 0);
  assert.deepEqual(s.jobs(), []);
});

test("two overlapping deliveries for one order send once", async (t) => {
  const calls = mockZoho(t);
  const s = setup();
  const results = await Promise.all([
    deliverResumePurchaseEmail(s.env, BUYER, DETAILS),
    deliverResumePurchaseEmail(s.env, BUYER, DETAILS),
  ]);
  assert.deepEqual(results.sort(), ["already_claimed", "sent"]);
  assert.equal(zohoCalls(calls).length, 1);
});

test("the email states only facts of the purchase and links to the workspace", () => {
  const email = resumePurchaseEmail(DETAILS);
  for (const part of [email.htmlContent, email.textContent]) {
    assert.match(part, /\$9\.99/);
    assert.match(part, /3 shared corrections/);
    assert.match(part, /7 days after payment/);
    assert.match(part, /ORDER1/, "short order reference");
    assert.match(part, /support@tradehustl3\.com/);
    assert.ok(part.includes(resumeWorkspaceUrl(RESUME_ID)));
  }
});

test("the review progress bar follows the server's paid state", () => {
  assert.equal(reviewFlowStep(null), 3);
  assert.equal(reviewFlowStep({ paid: false, previewUrl: null, downloads: null }), 3);
  assert.equal(reviewFlowStep({ paid: false, previewUrl: "/p", downloads: null }), 4);
  assert.equal(reviewFlowStep({ paid: true, previewUrl: "/p", downloads: null }), 5);
  const paid = reviewFlowStep({ paid: true, previewUrl: "/p", downloads: { pdf: "/a", docx: "/b" } });
  assert.equal(paid, FLOW_COMPLETE);
  const html = renderToStaticMarkup(createElement(FlowSteps, { current: paid }));
  assert.equal((html.match(/rb-step-complete/g) ?? []).length, 5, "all five steps done");
  assert.ok(!html.includes("aria-current"));
  const unpaid = renderToStaticMarkup(createElement(FlowSteps, { current: 4 }));
  assert.match(unpaid, /rb-step rb-step-current" aria-current="step"><span aria-hidden="true">4<\/span><strong>Unlock/);

  const page = readFileSync(new URL("../app/resume-builder/review/page.tsx", import.meta.url), "utf8");
  assert.ok(!page.includes("<FlowSteps current={3}"), "the review page no longer hard-codes Preview");
});

test("sign-in returns only to this site's review workspace", () => {
  assert.equal(signInReturnUrl(RESUME_ID), `/resume-builder/start?next=%2Fresume-builder%2Freview%3Fresume_id%3D${RESUME_ID}`);
  assert.equal(signInReturnUrl("not-a-uuid"), "/resume-builder");
  assert.equal(safeSignInReturn(`/resume-builder/review?resume_id=${RESUME_ID}`), `/resume-builder/review?resume_id=${RESUME_ID}`);
  assert.equal(safeSignInReturn(`/resume-builder/review?resume_id=${RESUME_ID}&x=1`), `/resume-builder/review?resume_id=${RESUME_ID}`, "rebuilt, extra parameters dropped");
  for (const bad of [
    null, "", "https://evil.example/resume-builder/review?resume_id=" + RESUME_ID,
    "//evil.example/resume-builder/review?resume_id=" + RESUME_ID,
    "/resume-builder/intake?resume_id=" + RESUME_ID, "/resume-builder/review?resume_id=abc",
    "javascript:alert(1)",
  ]) {
    assert.equal(safeSignInReturn(bad), null, String(bad));
  }
});
