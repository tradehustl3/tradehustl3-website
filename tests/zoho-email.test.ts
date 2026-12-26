import test from "node:test";
import assert from "node:assert/strict";
import { alertExhaustedJob, mailConfigured, sendTransactional, testAgents } from "../worker/transactional-email";

const message = {
  sender: { name: "TRADE HUSTL3", email: "book@tradehustl3.com" },
  to: [{ email: "test@example.com" }],
  subject: "Test",
  htmlContent: "<p>Test</p>",
  textContent: "Test",
  replyTo: { name: "Example", email: "reply@example.com" },
};

test("Zoho sends once, protects links, preserves reply-to and ignores an old vendor key", async t => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, {status: 429}));
  for (const token of ["test-key", "Zoho-enczapikey test-key"]) {
    const env = { ZOHO_SEND_MAIL_TOKEN: token, BREVO_API_KEY: "backup" } as Parameters<typeof sendTransactional>[0];
    assert.ok(mailConfigured({ ZOHO_SEND_MAIL_TOKEN: token }));
    assert.equal((await sendTransactional(env, message)).status, 429);
  }
  assert.equal(request.mock.callCount(), 2);
  for (const { arguments: [url, init] } of request.mock.calls) {
    assert.equal(url, "https://cpaas.zoho.com/v1.1/email");
    assert.ok(init && typeof init.body === "string");
    assert.equal(new Headers(init.headers).get("Authorization"), "Zoho-enczapikey test-key");
    assert.ok(!JSON.stringify(init).includes("backup"));
    assert.deepEqual(JSON.parse(init.body), {
      from: { name: message.sender.name, address: message.sender.email },
      to: [{ email_address: { address: "test@example.com" } }],
      reply_to: [{ name: "Example", address: "reply@example.com" }],
      subject: "Test", htmlbody: "<p>Test</p>", textbody: "Test",
      track_clicks: false, track_opens: false,
    });
  }
});

test("missing credentials fail before any request, even with an old vendor key set", async t => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response());
  await assert.rejects(sendTransactional({}, message), /not configured/);
  const legacy = { BREVO_API_KEY: "old" } as Parameters<typeof sendTransactional>[0];
  assert.equal(mailConfigured(legacy), false);
  await assert.rejects(sendTransactional(legacy, message), /not configured/);
  assert.equal(request.mock.callCount(), 0);
});

const credentials = {
  ZOHO_SEND_MAIL_TOKEN: "shared", ZOHO_RESUME_TOKEN: "resume", ZOHO_BOOKS_TOKEN: "books",
  ZOHO_EDUCATION_TOKEN: "education", ZOHO_OPERATIONS_TOKEN: "operations",
};
const senders = { RESUME: "resume", BOOKS: "book", EDUCATION: "book", OPERATIONS: "updates" };

test("agent routing is opt-in, retains shared rollback and isolates internal alerts", async t => {
  const keys: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    keys.push(new Headers(init.headers).get("Authorization") || "");
    if (keys.at(-1)?.endsWith("operations")) {
      const body = JSON.parse(String(init.body));
      assert.equal(body.to[0].email_address.address, "founder@tradehustl3.com");
      assert.match(body.textbody, /book_sample_email.*6 attempts/);
    }
    return new Response();
  });
  const live = { ...credentials, ZOHO_AGENT_MODE: "live" };
  await alertExhaustedJob(credentials, "book_sample_email", 6);
  await sendTransactional(credentials, message, "BOOKS");
  await sendTransactional(live, message);
  await sendTransactional({ ...live, ZOHO_BOOKS_TOKEN: " " }, message, "BOOKS");
  for (const a of ["RESUME", "BOOKS", "EDUCATION"] as const) await sendTransactional(live, message, a);
  await alertExhaustedJob(live, "book_sample_email", 6);
  assert.deepEqual(keys, ["shared","shared","shared","resume","books","education","operations"].map(k => "Zoho-enczapikey " + k));
});

test("scheduled checks use four distinct keys once and never target customers", async t => {
  const sent: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    assert.equal(body.to.length, 1);
    assert.equal(body.to[0].email_address.address, "founder@tradehustl3.com");
    assert.match(body.subject, /^\[TEST\]/);
    sent.push(new Headers(init.headers).get("Authorization") || "");
    return new Response();
  });
  let claimed = false;
  const BOOKS = {
    head: async () => null,
    put: async () => {
      if (claimed) return null;
      claimed = true;
      return {};
    },
  } as unknown as R2Bucket;
  const env = { ...credentials, BOOKS, ZOHO_AGENT_MODE: "test-smoke" };
  await testAgents({ ...env, ZOHO_EDUCATION_TOKEN: "" }, senders);
  await testAgents({ ...env, ZOHO_AGENT_MODE: "live" }, senders);
  assert.equal(sent.length, 0);
  await Promise.all([testAgents(env, senders), testAgents(env, senders)]);
  assert.deepEqual(sent.sort(), ["books","education","operations","resume"].map(k => "Zoho-enczapikey " + k));
});
