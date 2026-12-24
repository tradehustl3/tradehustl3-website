import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// The owner asked for the start page's phone treatment on the Guided intake too
// (Dec 13 2026). Layout and presentation only: the questions, saved answers, resume
// facts, sign-in, price, checkout and entitlement are untouched.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const css = read("app/resume-builder/resume-builder.css");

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

const phone = mediaBlock(css, "@media (max-width: 720px)", ".rb-intake-page .rb-wiz-main");

test("the intake phone styles are scoped to the intake page", () => {
  assert.ok(phone, "intake phone block");
  assert.match(read("app/resume-builder/intake/page.tsx"), /className="rb-page rb-intake-page rb-wiz-page"/);
  const body = phone.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^@media[^{]*\{/, "");
  for (const rule of body.match(/[^{}]+\{/g) ?? []) {
    if (rule.trim().startsWith("html:has(.rb-intake-page)")) continue;
    for (const selector of rule.replace("{", "").split(/,(?![^(]*\))/)) assert.match(selector.trim(), /^\.rb-intake-page /, selector);
  }
});

test("focused fields stay clear of the sticky Back/Continue bar", () => {
  assert.match(phone, /html:has\(\.rb-intake-page\) \{ scroll-padding-bottom: calc\(140px \+ env\(safe-area-inset-bottom\)\); \}/);
  assert.match(phone, /\.rb-intake-page \.rb-wiz-nav \{[^}]*padding-bottom: calc\(12px \+ env\(safe-area-inset-bottom\)\);/);
});

test("the save panel scrolls in with its top edge on screen", () => {
  assert.match(read("app/resume-builder/intake/wizard.tsx"), /savePromptRef\.current\?\.scrollIntoView\(\{ block: "start", behavior: "smooth" \}\);/);
  assert.match(read("app/resume-builder/rb-foundation.css"), /\.rb-save-progress h2 \{[^}]*scroll-margin-top: 37px; \}/);
});

test("step dots, chips, toggles and Exit builder are finger-sized on phones", () => {
  assert.match(phone, /\.rb-intake-page \.rb-wiz-dots \{ gap: 0; \}/);
  assert.match(phone, /\.rb-intake-page \.rb-wiz-dot button \{ min-height: 48px;/);
  assert.match(phone, /\.rb-intake-page \.rb-chip \{ min-height: 44px;/);
  assert.match(phone, /\.rb-intake-page \.rb-value-rail-toggle \{ min-height: 44px; \}/);
  assert.match(phone, /\.rb-intake-page \.rb-exit \{ min-height: 44px;/);
  assert.match(phone, /\.rb-intake-page \.rb-brand \{ min-height: 44px; \}/);
  assert.match(phone, /\.rb-intake-page \.rb-save-progress \.rb-text-button \{ min-height: 44px;/, "Not now, go back to my answers");
});

test("the question heading takes focus without a dark box on phones", () => {
  assert.match(read("app/resume-builder/intake/wizard.tsx"), /headingRef\.current\?\.focus\(\);/, "focus still moves to each new question");
  assert.match(phone, /\.rb-intake-page \.rb-wiz-step h1:focus-visible,\s*\.rb-intake-page \.rb-save-progress h2:focus-visible \{ outline: 0; \}/);
});

test("phones get the homepage 3D edges and a press that respects reduced motion", () => {
  assert.match(phone, /inset 0 2px #fff, 0 3px 0 #d6e2ee, 0 6px 0 #9fb6cc, 2px 9px 0 #f3f8ff, 3px 11px 0 #8fa7c1/);
  assert.match(phone, /\.rb-intake-page \.rb-wiz-nav \.rb-button-primary \{ box-shadow: inset 0 2px 1px #ff7676, 0 5px 0 #850819, 0 10px 16px #17070b44; \}/);
  assert.match(phone, /\.rb-intake-page \.rb-wiz-nav \.rb-button-ghost:not\(:disabled\) \{ border-color: #0f2d5b; box-shadow: 0 4px 0 #0f2d5b; \}/);
  assert.doesNotMatch(phone, /:active/, "the press lives in the no-preference block");
  const press = mediaBlock(css, "@media (max-width: 720px) and (prefers-reduced-motion: no-preference)", ".rb-intake-page");
  assert.match(press, /\.rb-intake-page \.rb-wiz-nav \.rb-button-primary:active:not\(:disabled\)/);
  assert.match(press, /translateY\(3px\)/);
  assert.match(mediaBlock(css, "@media (forced-colors: active)", ".rb-intake-page"), /transform: none;/);
});

test("the consent wording and the build button stay exactly as they were", () => {
  const wizard = read("app/resume-builder/intake/wizard.tsx");
  assert.match(wizard, /I confirm this resume belongs to me, that the corrected information is accurate, and that I am at least 18 years old\./);
  assert.match(wizard, /: "Build my watermarked resume"\}/);
});

test("the phone audit walks the intake at every size, as a guest and signed in", () => {
  const audit = read("tools/visual/phone-audit.mjs");
  assert.match(audit, /const INTAKE = /);
  assert.match(audit, /if \(path === "\/resume-builder\/intake"\) \{ await auditIntake\(phone\);/);
  for (const state of ["trade", "experience", "skills", "target-job", "save", "signed-in"]) assert.match(audit, new RegExp(`run\\("${state}"\\)`));
  assert.match(audit, /Back\/Continue bar covers the focused field/);
  assert.match(audit, /draws a focus box around the question/);
  assert.match(audit, /has tap targets under 44px/);
  assert.match(audit, /parts have no 3D edge/);
  assert.doesNotMatch(audit, /rb-account-form[^"`]*submit|requestSubmit/, "the audit never sends the email form");
});

test("intake reuses the expandable sample after both start options", () => {
  const wizard = read("app/resume-builder/intake/wizard.tsx");
  const start = wizard.slice(wizard.indexOf('<section className="rb-start-upload"'), wizard.indexOf('<section className="rb-start-trades"'));
  assert.match(start, /\{guest \? null : scratchChoice\}\s*<SampleResume \/>/);
  assert.match(css, /\.rb-intake-page \.rb-sample-open img \{[^}]*box-shadow:/);
  const narrow = mediaBlock(css, "@media (max-width: 900px)", ".rb-intake-page .rb-sample-open");
  assert.match(narrow, /\.rb-intake-page \.rb-sample-open \{[^}]*flex-direction: row/);
  assert.match(css, /\.rb-intake-page \.rb-sample-dialog-heading \{ flex-wrap: wrap;/);
});
