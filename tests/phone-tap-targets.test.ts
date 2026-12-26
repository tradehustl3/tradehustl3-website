import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Small text links on phones: footers, help answer links, source lists and the
// book hero/schools links were 18-22px tall. These checks keep the phone-only
// 44px rules in place; tools/visual/phone-audit.mjs measures them in Chrome.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Returns the body of the first `@media (max-width: <width>)` block that contains `needle`.
function phoneBlockWith(css: string, needle: string, width = 760): string {
  const marker = `@media (max-width: ${width}px)`;
  for (let at = css.indexOf(marker); at !== -1; at = css.indexOf(marker, at + 1)) {
    let depth = 0;
    let end = at;
    for (let i = css.indexOf("{", at); i < css.length; i++) {
      if (css[i] === "{") depth++;
      if (css[i] === "}" && --depth === 0) { end = i; break; }
    }
    const block = css.slice(at, end + 1);
    if (block.includes(needle)) return block;
  }
  return "";
}

const fingerSized = (block: string, selector: string) => {
  const rule = block.slice(block.indexOf(selector));
  const body = rule.slice(rule.indexOf("{"), rule.indexOf("}") + 1);
  return /display:\s*inline-flex/.test(body) && /min-height:\s*44px/.test(body);
};

test("every site footer's text links are finger-sized on phones", () => {
  const block = phoneBlockWith(read("app/globals.css"), "[data-th3-footer] nav a[href]");
  assert.ok(block, "globals.css has a phone rule for footer links");
  assert.ok(fingerSized(block, "[data-th3-footer] nav a[href]"));
  assert.match(block, /\[data-th3-footer\] \.rb-footer-links a\[href\]/);
  assert.match(read("app/resources/resource-chrome.tsx"), /<footer data-th3-footer=""/);
  for (const page of ["app/top-10-trades/page.tsx", "app/book/sample/page.tsx", "app/resume-builder/trade-landing.tsx"]) {
    assert.match(read(page), /<ResourceFooter\b/, `${page} uses the marked shared footer`);
  }
});

test("help answer links stack as 44px rows on phones, with the dots hidden from screen readers", () => {
  const page = read("app/help/page.tsx");
  assert.match(page, /<p className="help-links">/);
  assert.match(page, /<span className="help-links-sep" aria-hidden="true"> · <\/span>/);
  const block = phoneBlockWith(read("app/page-shell.css"), ".help-links a");
  assert.ok(fingerSized(block, ".policy-page .help-links a"));
  assert.match(block, /\.policy-page \.help-links-sep \{ display: none; \}/);
});

test("book hero formats link and schools email link are finger-sized on phones", () => {
  const block = phoneBlockWith(read("app/page-shell.css"), ".book-hero-formats a");
  assert.ok(fingerSized(block, ".book-hero-formats a, .book-schools-email a"));
});

test("trade guide bar and source lists are finger-sized on phones", () => {
  assert.ok(fingerSized(phoneBlockWith(read("app/resume-builder/trade-landing.module.css"), ".tradeBar a", 640), ".tradeBar a"));
  assert.match(read("app/editorial-launch.tsx"), /<ul className=\{styles\.sources\}>/);
  assert.ok(fingerSized(phoneBlockWith(read("app/editorial-launch.module.css"), ".sources a"), ".sources a"));
  const resources = read("app/resources/page.tsx");
  assert.match(resources, /<ul className=\{styles\.sourceLinks\} aria-label="BLS Occupational Outlook Handbook pages">/);
  assert.doesNotMatch(resources, /Source: BLS Occupational Outlook Handbook \(/, "source links are a list, not a run-on sentence");
  assert.match(phoneBlockWith(read("app/resources/resources.module.css"), ".sourceLinks a"), /min-height: 44px/);
});

test("the phone audit fails on any tap target under 24px and on short link rows", () => {
  const audit = read("tools/visual/phone-audit.mjs");
  assert.match(audit, /if \(audit\.under24\) guards\.push/);
  assert.match(audit, /const shortRows = await evaluate\(TAP_ROWS\);\n\s+if \(shortRows\.length\) guards\.push/);
});
