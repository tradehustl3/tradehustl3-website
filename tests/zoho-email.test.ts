import test from "node:test";
import assert from "node:assert/strict";
import { mailConfigured, sendTransactional } from "../worker/transactional-email";

const message = {
  sender: { name: "TRADE HUSTL3", email: "book@tradehustl3.com" },
  to: [{ email: "test@example.com" }],
  subject: "Test",
  htmlContent: "<p>Test</p>",
  textContent: "Test",
  replyTo: { name: "Example", email: "reply@example.com" },
};

test("Zoho sends once, protects links, preserves reply-to and does not leak Brevo credentials", async t => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, {status: 429}));
  for (const token of ["test-key", "Zoho-enczapikey test-key"]) {
    const env = { ZOHO_SEND_MAIL_TOKEN: token, BREVO_API_KEY: "backup" };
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

test("missing credentials fail before any request", async t => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response());
  await assert.rejects(sendTransactional({}, message), /not configured/);
  assert.equal(request.mock.callCount(), 0);
});
