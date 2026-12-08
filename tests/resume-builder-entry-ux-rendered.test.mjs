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

test("hub header links to the store and Resume Builder, preserving book sample and mobile discovery", async () => {
  const html = await render();
  const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
  // Desktop keeps all six destinations; the native mobile More menu repeats
  // the Tools and discovery destinations while Book, Shop, and Resume stay visible.
  const desktop = header.replace(/<details\b[\s\S]*?<\/details>/g, "");
  const links = [...desktop.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1]).filter((href) => href !== "#top" && href !== "#book-preview");
  assert.deepEqual(links, ["/book", "/shop", "/resume-builder/start", "/tools", "#lane-title", "/resources"]);
  const more = header.match(/<details\b[\s\S]*?<\/details>/)?.[0] || "";
  assert.match(more, /<summary>More<\/summary>/);
  assert.deepEqual([...more.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1]), ["/tools", "#lane-title", "/resources"]);
  assert.match(header, /href="\/resume-builder\/start"[^>]*>Resume Builder</);
  assert.match(header, /data-location="header_nav"/);
  assert.match(header, /href="#book-preview"[^>]*data-item="book_sample"[^>]*>Free book sample/);
});

test("hub shows the free-preview entry right after the book hero, with the current price terms", async () => {
  const html = await render();
  const hero = html.indexOf('id="storefront-heading"');
  const bookForm = html.indexOf('id="book-preview"');
  const quick = html.indexOf('id="resume-quick-start"');
  const benefits = html.indexOf('id="book-next-move"');
  assert.ok(hero >= 0 && bookForm > hero && quick > bookForm && benefits > quick, "book hero, then quick start, then book benefits");
  const section = html.slice(quick, html.indexOf("</section>", quick));
  assert.match(section, /See it free before you pay\./);
  assert.match(section, /Free preview · \$9\.99 one-time to unlock · No subscription/);
  const link = tagWith(section, 'data-location="homepage_resume_quick_start"');
  assert.match(link, /href="\/resume-builder\/start"/);
  assert.match(link, /data-primary-cta="true"/);
  assert.match(section, /Start My Free Preview/);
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
