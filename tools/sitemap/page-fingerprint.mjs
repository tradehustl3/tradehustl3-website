/**
 * Content fingerprints for sitemap <lastmod> dates.
 *
 * A sitemap date should move only when a page's words change, never for
 * styling, markup, or scripts. This module renders a page through the built
 * worker, keeps only what a reader (or search engine) reads — the visible
 * text plus the title and meta description — and hashes it.
 *
 * Used by tests/sitemap-lastmod.test.mjs (to catch a text change without a
 * date change) and tools/sitemap/refresh-lastmod.mjs (to record new dates).
 */
import { createHash } from "node:crypto";

/**
 * Pages are fingerprinted at a fixed instant so content that depends on the
 * clock (the footer's copyright year, the seasonal /book gift banner) cannot
 * change a fingerprint on its own. Call before the worker is imported.
 */
export const FINGERPRINT_CLOCK = "2026-07-01T12:00:00.000Z";

export function freezeClock(iso = FINGERPRINT_CLOCK) {
  const RealDate = globalThis.Date;
  const fixed = RealDate.parse(iso);
  class FrozenDate extends RealDate {
    constructor(...args) {
      super(...(args.length === 0 ? [fixed] : args));
    }
    static now() {
      return fixed;
    }
  }
  globalThis.Date = FrozenDate;
  return () => {
    globalThis.Date = RealDate;
  };
}

const INLINE_TAG = /<\/?(?:a|abbr|b|bdi|bdo|cite|code|data|dfn|em|i|kbd|mark|q|s|samp|small|span|strong|sub|sup|time|u|var)\b[^>]*>/gi;

const ENTITIES = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

/**
 * The page's own words, in order, with whitespace collapsed: its title, meta
 * description, and the text inside <main>. Site chrome is left out so a menu,
 * footer, or site-wide widget edit does not re-date every page at once:
 * anything outside <main> (e.g. the help bot), <nav> and <footer> elements,
 * and any <header> that holds navigation (the site header). Section <header>s
 * with headings stay, since they are content.
 */
export function pageText(html) {
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
  const main = html.match(/<main\b[\s\S]*<\/main>/)?.[0];
  if (!main) throw new Error("Page has no <main> element; its content cannot be fingerprinted");
  const body = main
    // React's text-node separators and inline tags join words, so restyling a
    // word (e.g. wrapping the brand name in <i>) leaves the text unchanged.
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, (block) => (/<nav\b/i.test(block) ? " " : block))
    .replace(/<(nav|footer)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(INLINE_TAG, "")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(`${title} ${description} ${body}`).replace(/\s+/g, " ").trim();
}

export function fingerprint(html) {
  return createHash("sha256").update(pageText(html)).digest("hex").slice(0, 16);
}

/** Same stub environment the rendered-page tests use. */
const ENV = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const CTX = { waitUntil() {}, passThroughOnException() {} };

export async function renderPath(worker, pathname) {
  return worker.fetch(
    new Request(`https://tradehustl3.com${pathname}`, { headers: { accept: "text/html" } }),
    ENV,
    CTX,
  );
}

/** Paths and <lastmod> values exactly as the built sitemap publishes them. */
export async function sitemapEntries(worker) {
  const xml = await (await renderPath(worker, "/sitemap.xml")).text();
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => ({
    path: new URL(entry.match(/<loc>([^<]+)<\/loc>/)[1]).pathname,
    lastmod: entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? null,
  }));
}

/** Fingerprint of each path, or null when it does not render (e.g. 404 before the page existed). */
export async function fingerprintPaths(worker, paths) {
  const result = {};
  for (const path of paths) {
    const response = await renderPath(worker, path);
    result[path] = response.status === 200 ? fingerprint(await response.text()) : null;
  }
  return result;
}
