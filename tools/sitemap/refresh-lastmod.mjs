/**
 * Records sitemap dates from page content: `npm run sitemap:refresh`.
 *
 * Builds the site (via the npm script), fingerprints every sitemap page, and
 * updates app/sitemap-lastmod.json:
 * - a page whose text changed gets today's date (America/New_York) and its new fingerprint;
 * - a new sitemap page is added with today's date;
 * - a page no longer in the sitemap is removed;
 * - unchanged pages keep their date.
 *
 * For a wording change too small to count as an update (a typo fix), run
 * `npm run sitemap:refresh -- --keep-date` to store the new fingerprints but
 * keep the existing dates. Then rebuild: the sitemap reads the file at build time.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fingerprintPaths, freezeClock, sitemapEntries } from "./page-fingerprint.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const MANIFEST = `${ROOT}app/sitemap-lastmod.json`;
const WORKER = `${ROOT}dist/server/index.js`;
const keepDate = process.argv.includes("--keep-date");

// Today's date must come from the real clock, before fingerprinting freezes it.
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

if (!existsSync(WORKER)) {
  console.error("No build found. Run `npm run sitemap:refresh`, which builds first.");
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
freezeClock();
const worker = (await import(pathToFileURL(WORKER).href)).default;
const paths = (await sitemapEntries(worker)).map((entry) => entry.path);
const fingerprints = await fingerprintPaths(worker, paths);

const pages = {};
const report = [];
for (const path of [...paths].sort()) {
  const fingerprint = fingerprints[path];
  if (!fingerprint) throw new Error(`${path} is in the sitemap but does not render (non-200)`);
  const previous = manifest.pages[path];
  if (!previous) {
    pages[path] = { lastModified: today, fingerprint };
    report.push(`  added    ${path} → ${today}`);
  } else if (previous.fingerprint !== fingerprint) {
    pages[path] = { lastModified: keepDate ? previous.lastModified : today, fingerprint };
    report.push(`  ${keepDate ? "re-hashed" : "updated "} ${path} → ${pages[path].lastModified}`);
  } else {
    pages[path] = previous;
  }
}
for (const path of Object.keys(manifest.pages)) {
  if (!(path in pages)) report.push(`  removed  ${path}`);
}

writeFileSync(MANIFEST, `${JSON.stringify({ ...manifest, pages }, null, 2)}\n`);
console.log(report.length ? `app/sitemap-lastmod.json:\n${report.join("\n")}` : "Sitemap dates already match page content.");
