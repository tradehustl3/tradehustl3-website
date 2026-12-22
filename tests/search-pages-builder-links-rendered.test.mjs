import assert from "node:assert/strict";
import test from "node:test";

// Dec 14 2026 Search Console review: the pages that earn impressions sent
// Resume Builder clicks to "/#resume-start", which opens a folded section in the
// middle of the book-first homepage. Trade-free builder links now go to the
// builder's own start page; trade pages keep their preselected trade.

async function render(pathname) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const worker = (await import(workerUrl.href)).default;
  const response = await worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200, pathname);
  return (await response.text()).replace(/<!-- -->/g, "");
}

const anchors = (html) => [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((match) => match[0]);
const hrefOf = (anchor) => anchor.match(/\bhref="([^"]*)"/)?.[1] ?? null;

test("search-landing pages send Resume Builder clicks to the builder start page", async () => {
  for (const path of [
    "/top-10-trades",
    "/resources/certifications",
    "/resources",
    "/resume-examples",
    "/resume-examples/skilled-trades",
    "/join",
    "/subscribed",
    "/privacy",
  ]) {
    const html = await render(path);
    assert.doesNotMatch(html, /href="\/#resume-start"/, `${path} links into the folded homepage section`);
    assert.doesNotMatch(html, /href="\/resume-builder"/, `${path} links to the redirecting /resume-builder route`);
    assert.match(html, /href="\/resume-builder\/start"/, `${path} links to the builder start page`);
  }
});

test("analytics destinations match the links they describe", async () => {
  for (const path of ["/resources", "/resume-examples", "/resume-examples/skilled-trades"]) {
    for (const anchor of anchors(await render(path))) {
      const destination = anchor.match(/\bdata-destination="([^"]*)"/)?.[1];
      if (destination) assert.equal(destination, hrefOf(anchor), `${path}: ${anchor.slice(0, 120)}`);
    }
  }
});

test("trade page footer Resume Builder link keeps the trade instead of the trade guide list", async () => {
  for (const [path, slug] of [
    ["/resume-builder/electrician", "electrician"],
    ["/resume-builder/construction-carpentry", "construction-carpentry"],
    ["/resume-builder/facilities-maintenance", "facilities-maintenance"],
    ["/resume-builder/plumbing", "plumbing"],
  ]) {
    const html = await render(path);
    const footer = html.match(/<footer data-th3-footer=""[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, `${path} footer renders`);
    const builder = anchors(footer).find((anchor) => />Resume Builder</.test(anchor));
    assert.ok(builder, `${path} footer has a Resume Builder link`);
    assert.equal(hrefOf(builder), `/resume-builder/intake?trade=${slug}`, path);
    assert.match(html, /href="\/resume-examples#career-catalog"[^>]*>All trades</, `${path} links to the full trade list`);
  }
});

test("maintenance resume tips footer keeps the facilities trade", async () => {
  const html = await render("/resume-examples/maintenance-resume-tips");
  assert.doesNotMatch(html, /href="\/#resume-start"/);
  const footer = html.match(/<footer data-th3-footer=""[\s\S]*?<\/footer>/)?.[0] ?? "";
  assert.match(footer, /href="\/resume-builder\/intake\?trade=facilities-maintenance"[^>]*>(?:<span[^>]*>▦<\/span>)?Resume Builder</);
});

test("homepage resources link opens the builder start page, not a redirect back to the homepage", async () => {
  const html = await render("/");
  assert.match(html, /<a href="\/resume-builder\/start">See how the Resume Builder works<\/a>/);
  assert.doesNotMatch(html, /href="\/resume-builder"/);
});

test("only interior pages share the Resources footer", async () => {
  for (const path of ["/", "/resources", "/book", "/tools", "/reviews", "/privacy", "/resume-builder/start", "/resume-examples"]) {
    const html = await render(path);
    const footers = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/g) ?? [];
    assert.equal(footers.length, 1, path);
    assert.equal((html.match(/id="standards-title"/g) ?? []).length, path === "/" ? 0 : 1, path);
    if (path === "/") {
      assert.match(footers[0], /data-site-footer/);
      assert.doesNotMatch(footers[0], /aria-label="Footer resources"/);
    } else {
      assert.match(footers[0], /aria-label="Footer resources"/, path);
      assert.match(footers[0], /How we keep this accurate/, path);
      assert.match(footers[0], /aria-label="TRADE HUSTL3 social media links"/, path);
      assert.match(footers[0], /alt="TRADE HUSTL3 logo"/, path);
      assert.match(footers[0], /aria-label="Footer legal and support"/, path);
    }
  }
});
