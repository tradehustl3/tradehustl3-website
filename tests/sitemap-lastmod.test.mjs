import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fingerprint, fingerprintPaths, freezeClock, pageText, sitemapEntries } from "../tools/sitemap/page-fingerprint.mjs";

// The real time, captured before the clock is frozen for rendering.
const realNow = Date.now();
freezeClock();
const worker = (await import("../dist/server/index.js")).default;

const manifest = JSON.parse(readFileSync(new URL("../app/sitemap-lastmod.json", import.meta.url), "utf8"));
const entries = await sitemapEntries(worker);

const REFRESH_HINT =
  "Run `npm run sitemap:refresh` to record today's date for pages whose wording changed " +
  "(or `npm run sitemap:refresh -- --keep-date` for a typo-level fix), then commit app/sitemap-lastmod.json.";

test("every sitemap page has a recorded date, and no stale pages remain", () => {
  const sitemapPaths = entries.map((entry) => entry.path).sort();
  assert.deepEqual(sitemapPaths, Object.keys(manifest.pages).sort(), REFRESH_HINT);
});

test("the published <lastmod> of every page is its recorded date", () => {
  for (const { path, lastmod } of entries) {
    assert.equal(lastmod, `${manifest.pages[path].lastModified}T00:00:00.000Z`, `${path} <lastmod>`);
  }
});

test("recorded dates are real calendar days and never in the future", () => {
  for (const [path, { lastModified }] of Object.entries(manifest.pages)) {
    assert.match(lastModified, /^\d{4}-\d{2}-\d{2}$/, path);
    const day = new Date(`${lastModified}T00:00:00.000Z`);
    assert.equal(day.toISOString().slice(0, 10), lastModified, `${path} has an impossible date`);
    assert.ok(day.getTime() <= realNow, `${path} is dated in the future (${lastModified})`);
  }
});

test("a page's date changes only with its wording: fingerprints match the recorded content", async () => {
  const current = await fingerprintPaths(worker, Object.keys(manifest.pages));
  const changed = Object.entries(manifest.pages)
    .filter(([path, { fingerprint: recorded }]) => current[path] !== recorded)
    .map(([path]) => path);
  assert.deepEqual(changed, [], `Page wording changed without a sitemap date update: ${changed.map((path) => `${path} (fingerprint now ${current[path]})`).join(", ")}. ${REFRESH_HINT}`);
});

test("fingerprints ignore site chrome and markup, but not words", () => {
  const page = (main, extra = "") =>
    `<html><head><title>Guide | TRADE HUSTL3</title><meta name="description" content="About &amp; more"/></head><body>` +
    `${extra}<main><header class="site"><nav><a href="/">Home</a></nav></header>` +
    `<section><header><h2>Section title</h2></header>${main}</section><footer>© 2026</footer></main>` +
    `<script>window.x=1</script></body></html>`;
  const base = page("<p>Hold the card.</p>");

  assert.equal(pageText(base), "Guide | TRADE HUSTL3 About & more Section title Hold the card.");
  assert.equal(fingerprint(page('<p class="lead">Hold   the <strong>card</strong>.</p>')), fingerprint(base), "markup and spacing");
  assert.equal(fingerprint(page('<p>Hold the <i class="brand">card</i>.</p>')), fingerprint(base), "restyled word");
  assert.equal(fingerprint(page("<p>Hold the <!-- -->card.</p>")), fingerprint(base), "React text separators");
  assert.equal(fingerprint(page("<p>Hold the card.</p>", "<aside>Need help?</aside>")), fingerprint(base), "outside <main>");
  assert.equal(fingerprint(base.replace("© 2026", "© 2027")), fingerprint(base), "footer");
  assert.notEqual(fingerprint(page("<p>Keep the card.</p>")), fingerprint(base), "wording");
  assert.notEqual(fingerprint(base.replace("About &amp; more", "About it")), fingerprint(base), "meta description");
  assert.throws(() => pageText("<html><body><p>No main</p></body></html>"), /no <main>/);
});
