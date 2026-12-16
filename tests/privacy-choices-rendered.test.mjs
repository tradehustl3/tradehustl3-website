import assert from "node:assert/strict";
import test from "node:test";
import { sitemapEntries } from "../tools/sitemap/page-fingerprint.mjs";

const ctx = { waitUntil() {}, passThroughOnException() {} };
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const worker = (await import("../dist/server/index.js")).default;
const render = async (path) => {
  const response = await worker.fetch(new Request(`https://tradehustl3.com${path}`, { headers: { Accept: "text/html" } }), env, ctx);
  return { status: response.status, html: await response.text() };
};
const LINK = /<a\b[^>]*href="\/privacy#privacy-choices"[^>]*>Your Privacy Choices<\/a>/g;

test("every public page and the private builder pages carry exactly one privacy choices link", async () => {
  const paths = (await sitemapEntries(worker)).map(({ path }) => path);
  assert.ok(paths.length > 40);
  for (const path of [...paths, "/resume-builder/intake", "/resume-builder/review", "/resume-builder/confirm", "/resume-builder/payment-confirmed", "/admin/reviews"]) {
    const { status, html } = await render(path);
    assert.equal(status, 200, path);
    assert.equal((html.match(LINK) ?? []).length, 1, path);
  }
});

test("the link lands on the control, next to the cookie list", async () => {
  const { html } = await render("/privacy");
  const section = html.slice(html.indexOf('id="privacy-choices"'), html.indexOf("8. Security"));
  assert.ok(section.length > 0);
  assert.match(section, /Turn off optional tracking/);
  for (const name of ["_ga", "_fbp", "_pin_unauth", "Cloudflare", "Stripe", "random ID"]) assert.ok(section.includes(name), name);
});

test("the policy names n8n, what it receives, and how to stop resume reminders", async () => {
  const { html } = await render("/privacy");
  assert.match(html, /n8n for resume reminders/);
  assert.match(html, /reply STOP/);
});
