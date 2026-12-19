import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

// The owner flagged /resume-builder/start on his Android phone (Dec 13 2026): the page
// was wider than the screen, the verified email showed twice, the help button sat on
// the price line and the sample was a thumbnail. Layout and presentation only: sign-in,
// price, checkout and entitlement are untouched.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const css = read("app/resume-builder/resume-builder.css");
const foundation = read("app/resume-builder/rb-foundation.css");

/** The body of the first `@media` block that starts with `marker` and contains `needle`. */
function mediaBlock(source: string, marker: string, needle: string): string {
  for (let at = source.indexOf(marker); at !== -1; at = source.indexOf(marker, at + 1)) {
    let depth = 0;
    for (let i = source.indexOf("{", at); i < source.length; i++) {
      if (source[i] === "{") depth++;
      else if (source[i] === "}" && --depth === 0) {
        const block = source.slice(at, i + 1);
        if (block.includes(needle)) return block;
        break;
      }
    }
  }
  return "";
}

test("a long verified email wraps instead of widening the page", () => {
  assert.match(foundation, /\.rb-account-ready \{[^}]*grid-template-columns: auto minmax\(0, 1fr\);/);
  assert.doesNotMatch(foundation, /grid-template-columns: auto 1fr;/);
  assert.match(foundation, /\.rb-account-ready strong, \.rb-account-ready small \{ min-width: 0; overflow-wrap: anywhere; \}/);
});

test("the verified email shows once when there is no saved name", () => {
  const start = read("app/resume-builder/account-start.tsx");
  assert.match(start, /<strong>\{user\.fullName \|\| user\.email\}<\/strong>/);
  assert.match(start, /\{user\.fullName \? <small>\{user\.email\}<\/small> : null\}/);
});

test("the start page keeps clear room under the card for the help button", () => {
  const phone = mediaBlock(css, "@media (max-width: 720px)", ".rb-start-page .rb-centered-stage");
  assert.ok(phone, "start page phone block");
  assert.match(phone, /\.rb-start-page \.rb-centered-stage \{ min-height: 0; padding: 18px 14px calc\(96px \+ env\(safe-area-inset-bottom\)\); \}/);
  assert.match(read("app/resume-builder/start/page.tsx"), /className="rb-page rb-flow-page rb-start-page"/);
});

test("phones get a full-width, sharp sample and the homepage 3D edges", () => {
  const phone = mediaBlock(css, "@media (max-width: 720px)", ".rb-start-page .rb-start-card");
  assert.match(phone, /\.rb-start-page \.rb-start-value-row \{ grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(phone, /\.rb-start-page \.rb-start-sample \{ width: min\(100%, 480px\);/);
  assert.match(phone, /inset 0 2px #fff, 0 3px 0 #d6e2ee, 0 6px 0 #9fb6cc, 2px 9px 0 #f3f8ff, 3px 11px 0 #8fa7c1/);
  assert.match(phone, /box-shadow: inset 0 2px 1px #ff7676, 0 5px #850819, 0 10px 16px #17070b44;/);
  assert.match(phone, /min-height: 56px;/);
  assert.match(phone, /list-style-type: "\\200B";/, "numbered list keeps its list semantics in Safari");
  assert.doesNotMatch(phone, /:active/, "the press lives in the no-preference block");
  const press = mediaBlock(css, "@media (max-width: 720px) and (prefers-reduced-motion: no-preference)", ".rb-start-page");
  assert.match(press, /\.rb-start-page \.rb-guest-start \.rb-button-primary:active/);
  assert.match(press, /translateY\(3px\)/);
  assert.match(mediaBlock(css, "@media (forced-colors: active)", ".rb-start-page"), /transform: none;/);
  const sample = read("app/resume-builder/sample-resume.tsx");
  assert.match(sample, /srcSet="\/resume-templates\/plain\.png 371w, \/resume-templates\/plain-2x\.webp 742w"/);
  assert.ok(existsSync(new URL("../public/resume-templates/plain-2x.webp", import.meta.url)));
});

test("the price line and its wording stay exactly as sold", () => {
  const page = read("app/resume-builder/start/page.tsx");
  assert.match(page, /<p className="rb-start-price"><strong>\$0<\/strong> to build and preview · <strong>\$9\.99<\/strong> one-time to unlock · No subscription<\/p>/);
});

test("the phone audit checks the start page signed out and signed in at every size", () => {
  const audit = read("tools/visual/phone-audit.mjs");
  assert.match(audit, /const START_PAGE = /);
  assert.match(audit, /const vw = screen\.width \|\| innerWidth;/);
  assert.match(audit, /r\.right > vw \+ 1 \|\| r\.left < -1/);
  assert.match(audit, /audit\.scrollWidth > Math\.min\(audit\.innerWidth, phone\.width\) \+ 1/);
  assert.match(audit, /fullName: null/);
  assert.match(audit, /example-mechanical\.com/, "fictional address on a reserved example domain");
  assert.match(audit, /Fetch\.fulfillRequest/);
  assert.match(audit, /checkStartPage\(phone, "signed out", startPage\)/);
  assert.match(audit, /checkStartPage\(phone, "signed in", signedIn\)/);
  assert.match(audit, /is wider than the screen/);
  assert.match(audit, /shows the verified email \$\{result\.email\} times/);
  assert.match(audit, /help button covers/);
});

test("desktop shows the sample beside the full start flow", () => {
  const desktop = mediaBlock(css, "@media (min-width: 721px)", ".rb-start-page .rb-start-sample");
  assert.match(desktop, /\.rb-start-page \.rb-start-sample \{[^}]*grid-column: 2;[^}]*grid-row: 1 \/ -1;/);
  assert.match(read("app/resume-builder/sample-resume.tsx"), /sizes="[^"]*500px/);
});
