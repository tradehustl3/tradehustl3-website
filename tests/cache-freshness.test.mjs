import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("public marketing pages opt out of stale Cloudflare HTML caching", async () => {
  const config = await readFile(new URL("../next.config.ts", import.meta.url), "utf8");

  assert.match(config, /Cache-Control[\s\S]*no-store, max-age=0/i);
  assert.match(config, /Cloudflare-CDN-Cache-Control[\s\S]*no-store/i);
  assert.match(config, /CDN-Cache-Control[\s\S]*no-store/i);
  assert.match(config, /2026-10-22-audit-cleanup/i);

  for (const route of [
    "/",
    "/book",
    "/book/sample",
    "/top-10-trades",
    "/resume-examples",
    "/resources",
    "/resources/certifications",
    "/resume-builder",
    "/resume-builder/hvac",
    "/resume-builder/facilities-maintenance",
    "/resume-builder/electrician",
    "/resume-builder/plumbing",
    "/resume-builder/welding-fabrication",
    "/resume-builder/construction-carpentry",
    "/resume-builder/general-labor",
  ]) {
    assert.ok(config.includes(`source: "${route}"`), `missing freshness headers for ${route}`);
  }
  // Every standalone credential guide (/resources/certifications/<slug>).
  assert.ok(config.includes('source: "/resources/certifications/:slug", headers: crawlerFreshnessHeaders'), "missing freshness headers for credential guides");
});

test("policy pages are never stored by browsers or CDNs", async () => {
  const config = await readFile(new URL("../next.config.ts", import.meta.url), "utf8");

  assert.match(config, /const policyNoStoreHeaders[\s\S]*Cache-Control[^\n]*no-store, max-age=0/i);
  assert.match(config, /const policyNoStoreHeaders[\s\S]*Cloudflare-CDN-Cache-Control[^\n]*no-store/i);
  assert.match(config, /const policyNoStoreHeaders[\s\S]*CDN-Cache-Control[^\n]*no-store/i);
  assert.match(config, /2026-09-24-policy-refresh/);

  for (const route of [
    "/privacy",
    "/terms",
    "/data-deletion",
    "/resume-builder/ai-disclosure",
  ]) {
    assert.ok(config.includes(`source: "${route}"`), `missing no-store headers for ${route}`);
  }
});

test("crawler discovery files are never stored by browsers or CDNs", async () => {
  const config = await readFile(new URL("../next.config.ts", import.meta.url), "utf8");

  const definition = config.match(/const discoveryNoStoreHeaders = \[([\s\S]*?)\n\];/);
  assert.ok(definition, "next.config.ts must define discoveryNoStoreHeaders");
  assert.match(definition[1], /key: "Cache-Control", value: "no-store, max-age=0"/);
  assert.match(definition[1], /key: "Cloudflare-CDN-Cache-Control", value: "no-store"/);
  assert.match(definition[1], /key: "CDN-Cache-Control", value: "no-store"/);

  for (const route of ["/sitemap.xml", "/robots.txt"]) {
    assert.ok(
      config.includes(`{ source: "${route}", headers: discoveryNoStoreHeaders }`),
      `${route} must map to discoveryNoStoreHeaders`,
    );
  }
});

test("sitemap dates come from the content manifest", async () => {
  const sitemap = await readFile(new URL("../app/sitemap.ts", import.meta.url), "utf8");

  // Dates are recorded per page in app/sitemap-lastmod.json (see tests/sitemap-lastmod.test.mjs).
  assert.match(sitemap, /from "\.\/sitemap-lastmod\.json"/);
  assert.doesNotMatch(sitemap, /\d{4}-\d{2}-\d{2}T00:00:00/, "no hand-typed dates");
  assert.match(sitemap, /changeFrequency: "daily"/);
  for (const route of ["/book", "/book/sample", "/top-10-trades", "/resume-examples", "/resume-builder"]) {
    assert.ok(sitemap.includes(route), `missing sitemap route ${route}`);
  }
  // The trade landing pages are pulled into the sitemap from TRADE_LANDING_PAGES.
  assert.match(sitemap, /TRADE_LANDING_PAGES/);
});
