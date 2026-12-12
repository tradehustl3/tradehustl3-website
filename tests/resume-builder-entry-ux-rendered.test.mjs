import assert from "node:assert/strict";
import test from "node:test";

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const worker = (await import(workerUrl.href)).default;
  const response = await worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  return (await response.text()).replace(/<!-- -->/g, "");
}

const tagWith = (html, marker) => {
  const at = html.indexOf(marker);
  assert.ok(at >= 0, `expected ${marker}`);
  return html.slice(html.lastIndexOf("<", at), html.indexOf(">", at) + 1);
};

test("hub header links to the Resume Builder entry and keeps the book sample button", async () => {
  const html = await render();
  const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
  // Every header link except the brand (#top) and the book sample button (#book-preview), in order.
  const links = [...header.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1]).filter((href) => href !== "#top" && href !== "#book-preview");
  assert.deepEqual(links, ["/book", "/resume-builder/start", "#tools", "#trade-guides", "/resources"]);
  assert.match(header, /href="\/resume-builder\/start"[^>]*>Resume Builder</);
  assert.match(header, /data-location="header_nav"/);
  assert.match(header, /href="#book-preview"[^>]*data-item="book_sample"[^>]*>Free book sample/);
});

test("hub first screen states the scaffold's price line and links the builder entry once", async () => {
  const html = await render();
  const hero = html.slice(html.indexOf("<h1"), html.indexOf('id="homepage-help"'));
  assert.match(hero, /Free preview · \$9\.99 one-time download/);
  assert.doesNotMatch(hero, /Preview free · \$9\.99 one-time resume download/);
  // The separate quick-start band below the book was a duplicate of the hero button.
  assert.doesNotMatch(html, /id="resume-quick-start"|data-location="homepage_resume_quick_start"/);
  // #resume-start (which drives resume_builder_start) stays single and unchanged.
  assert.equal((html.match(/id="resume-start"/g) ?? []).length, 1);
});

test("hub renders a phone sticky button to the builder entry; campaign keeps its own", async () => {
  const hub = await render();
  const sticky = tagWith(hub, 'data-location="mobile_sticky"');
  assert.match(sticky, /href="\/resume-builder\/start"/);
  assert.match(sticky, /hubStickyCta/);
  assert.match(sticky, /aria-hidden="true"/);
  assert.match(hub, /data-location="mobile_sticky"[^>]*>Free Resume Preview/);

  const campaign = await render("/?trade=hvac");
  const campaignSticky = tagWith(campaign, 'data-location="mobile_sticky"');
  assert.match(campaignSticky, /href="#resume-start"/);
  assert.doesNotMatch(campaignSticky, /hubStickyCta/);
  assert.match(campaign, /data-location="mobile_sticky"[^>]*>Build Free Preview/);
  assert.doesNotMatch(campaign, /id="resume-quick-start"/);
});

test("start page keeps the guest start, sample and price above the email box", async () => {
  const html = await render("/resume-builder/start");
  assert.match(html, /<figcaption>Sample resume · Field Pro style<\/figcaption>/);
  assert.ok(html.indexOf('src="/resume-templates/plain.png"') < html.indexOf('type="email"'));
  assert.ok(html.indexOf('data-cta="resume-builder-guest-start"') < html.indexOf('type="email"'));
});
