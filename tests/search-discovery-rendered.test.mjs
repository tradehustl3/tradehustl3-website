import assert from "node:assert/strict";
import test from "node:test";
import worker from "../dist/server/index.js";

const origin = "https://tradehustl3.com";
const render = (path) => worker.fetch(new Request(origin + path), {}, { waitUntil() {} });

test("sitemap lists editorial tools and community pages, not gated tool lists", async () => {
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
  for (const path of ["/tools/hvac", "/tools/facilities-maintenance"]) {
    assert.ok(!xml.includes(`<loc>${origin}${path}</loc>`), path);
    const page = await render(path);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<meta[^>]+name="robots"[^>]+noindex/);
  }
});
