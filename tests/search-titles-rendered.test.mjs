import assert from "node:assert/strict";
import test from "node:test";

/*
 * Server-rendered titles for the most-seen search pages that are not trade
 * landing pages (those are covered in resume-builder-trade-landing.test.mjs).
 * The wording follows the Search Console queries for Nov 15 - Dec 12 2026 and
 * must stay within what each page actually gives the visitor.
 */

async function loadWorker() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  return (await import(workerUrl.href)).default;
}

const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const ctx = { waitUntil() {}, passThroughOnException() {} };

async function renderHtml(pathname) {
  const worker = await loadWorker();
  const response = await worker.fetch(new Request(`https://tradehustl3.com${pathname}`, { headers: { accept: "text/html" } }), env, ctx);
  assert.equal(response.status, 200, `${pathname} status`);
  return response.text();
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

function titleOf(html) {
  return html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
}

function descriptionOf(html) {
  return html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
}

test("/top-10-trades: title matches 'trades to get into' searches and promises only the preview", async () => {
  const html = await renderHtml("/top-10-trades");
  const title = "Top 10 Trades to Get Into for 2026–2027 | TRADE HUSTL3";
  assert.equal(titleOf(html), esc(title));
  assert.ok(html.includes(`property="og:title" content="${esc(title)}"`), "og:title follows the title");
  const description = descriptionOf(html);
  assert.match(description, /free six-page preview/);
  assert.ok(description.length <= 160, `${description.length} character description`);
  assert.match(description, /power-line and HVAC profiles/);
  // The page gives two profiles, not the full list of ten.
  assert.doesNotMatch(description, /all (10|ten) trades|full list/i);
});

test("/resources/certifications: title leads with 'tradesperson certificates'", async () => {
  const html = await renderHtml("/resources/certifications");
  assert.equal(titleOf(html), esc("Tradesperson Certificates & Licenses: EPA 608, OSHA, CDL | TRADE HUSTL3"));
  const description = descriptionOf(html);
  assert.match(description, /^Tradesperson certificates and licenses explained: EPA 608, OSHA 10\/30, CDL, NATE, AWS, and more\. Who requires each,/);
});
