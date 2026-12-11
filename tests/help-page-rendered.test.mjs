import assert from "node:assert/strict";
import test from "node:test";

async function renderPath(pathname) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const worker = (await import(workerUrl.href)).default;
  return worker.fetch(new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
}

function faqPage(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
    .map((match) => JSON.parse(match[1]))
    .find((item) => item["@type"] === "FAQPage");
}

test("/help renders every answer with matching FAQPage data and a canonical URL", async () => {
  const response = await renderPath("/help");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<link rel="canonical" href="https:\/\/tradehustl3\.com\/help"/);
  assert.match(html, /HELP AND FAQ/);
  const data = faqPage(html);
  assert.ok(data, "FAQPage structured data is present");
  assert.ok(data.mainEntity.length >= 30);
  const visibleText = html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
  for (const question of data.mainEntity) {
    assert.ok(visibleText.includes(question.name), `visible page shows "${question.name}"`);
    assert.ok(visibleText.includes(question.acceptedAnswer.text), `visible page shows the answer to "${question.name}"`);
  }
  assert.match(html, /\$9\.99/);
  assert.match(html, /mailto:support@tradehustl3\.com/);
  // The floating helper doesn't repeat itself on the page that lists every answer.
  assert.doesNotMatch(html, /Open HUSTL3 BOT help/);
});

test("the HUSTL3 BOT launcher is on public pages and off checkout and builder steps", async () => {
  for (const path of ["/", "/book", "/resume-builder/start"]) {
    const html = await (await renderPath(path)).text();
    assert.match(html, /aria-label="Open HUSTL3 BOT help"/, `${path} shows the launcher`);
    assert.match(html, /aria-expanded="false"/, `${path} launcher starts closed`);
  }
  for (const path of ["/resume-builder/intake", "/book/order-confirmed"]) {
    const html = await (await renderPath(path)).text();
    assert.doesNotMatch(html, /Open HUSTL3 BOT help/, `${path} hides the launcher`);
  }
});

test("the book FAQ names all five formats", async () => {
  const html = await (await renderPath("/book")).text();
  assert.match(html, /Five: the paperback/);
  assert.match(html, /Google Play eBook \(\$(?:<!-- -->)?9\.99(?:<!-- -->)?\)/);
  assert.doesNotMatch(html, /Four: the paperback/);
});

test("sitemap lists the Help page", async () => {
  const xml = await (await renderPath("/sitemap.xml")).text();
  assert.match(xml, /<loc>https:\/\/tradehustl3\.com\/help<\/loc>/);
});
