import assert from "node:assert/strict";
import test from "node:test";
import worker from "../dist/server/index.js";

const origin = "https://tradehustl3.com";
const render = (path) => worker.fetch(new Request(origin + path), {}, { waitUntil() {} });

test("sitemap lists editorial tools, community pages and live tool lists, not gated ones", async () => {
  const res = await render("/sitemap.xml");
  assert.equal(res.status, 200);
  const xml = await res.text();
  for (const path of ["/tools", "/join"]) {
    assert.ok(xml.includes(`<loc>${origin}${path}</loc>`), path);
    const page = await render(path);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+noindex/);
  }
  // Owner decision Dec 22, 2026: approved picks publish with silhouettes, so
  // trades with every tier filled are live, indexable and in the sitemap.
  for (const path of ["/tools/hvac", "/tools/facilities-maintenance"]) {
    assert.ok(xml.includes(`<loc>${origin}${path}</loc>`), path);
    const page = await render(path);
    assert.equal(page.status, 200);
    assert.doesNotMatch(await page.text(), /<meta[^>]+name="robots"[^>]+noindex/);
  }
  // Plumbing stays gated while its held pipe-wrench pick is unpublished.
  assert.ok(!xml.includes(`<loc>${origin}/tools/plumbing</loc>`), "/tools/plumbing");
  const gated = await render("/tools/plumbing");
  assert.equal(gated.status, 200);
  assert.match(await gated.text(), /<meta[^>]+name="robots"[^>]+noindex/);
});
