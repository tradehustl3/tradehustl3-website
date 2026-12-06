import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FlowSteps } from "../app/resume-builder/flow-steps";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("progress bar marks Account done for a signed-in visitor", () => {
  const html = renderToStaticMarkup(createElement(FlowSteps, { current: 2 }));
  assert.match(html, /class="rb-step rb-step-complete"><span aria-hidden="true">✓<\/span><strong>Account<\/strong>/);
  assert.match(html, /\(completed\)/);
  assert.doesNotMatch(html, /not saved yet/);
});

test("progress bar does not mark Account done for a guest", () => {
  const html = renderToStaticMarkup(createElement(FlowSteps, { current: 2, accountPending: true }));
  assert.match(html, /class="rb-step rb-step-pending"><span aria-hidden="true">1<\/span><strong>Account<\/strong><em class="rb-sr-only"> \(not saved yet\)<\/em>/);
  assert.doesNotMatch(html, /✓/);
  assert.match(html, /class="rb-step rb-step-current" aria-current="step"><span aria-hidden="true">2<\/span><strong>Experience/);
});

test("accountPending never changes the Account step on the account page itself", () => {
  const html = renderToStaticMarkup(createElement(FlowSteps, { current: 1, accountPending: true }));
  assert.match(html, /class="rb-step rb-step-current" aria-current="step"><span aria-hidden="true">1<\/span><strong>Account/);
});

test("the intake reports guest state to the progress bar", () => {
  const shell = read("app/resume-builder/intake/intake-shell.tsx");
  assert.match(shell, /<FlowSteps current=\{2\} accountPending=\{guest\} \/>/);
  assert.match(shell, /<ResumeWizard onGuestChange=\{setGuest\} \/>/);
  const wizard = read("app/resume-builder/intake/wizard.tsx");
  assert.match(wizard, /useEffect\(\(\) => \{ onGuestChange\?\.\(guest\); \}, \[guest, onGuestChange\]\);/);
});

test("guests see Start from scratch before the upload option; signed-in visitors keep upload first", () => {
  const wizard = read("app/resume-builder/intake/wizard.tsx");
  const section = wizard.slice(wizard.indexOf('<section className="rb-start-upload"'), wizard.indexOf('<section className="rb-start-trades"'));
  const guestScratch = section.indexOf("{guest ? scratchChoice : null}");
  const upload = section.indexOf('id="upload-title"');
  const signedInScratch = section.indexOf("{guest ? null : scratchChoice}");
  assert.ok(guestScratch >= 0 && guestScratch < upload, "guest: scratch first");
  assert.ok(signedInScratch > section.lastIndexOf('id="upload-title"'), "signed in: scratch after upload");
  // Upload still requires saving with the email code for a guest.
  assert.match(section, /onClick=\{\(\) => openSavePrompt\("upload"\)\}/);
});

test("the hub sticky button stays out of the book hero and every offer section", () => {
  const cta = read("app/cta-analytics.tsx");
  for (const selector of ["#free-guides form", "#resume-quick-start", '[aria-labelledby="book-next-move"]', "#opportunity", "#resume-start", "#join-the-movement"]) {
    assert.ok(cta.includes(selector), `excludes ${selector}`);
  }
  assert.match(cta, /stickyLayout === "hub" \? document\.getElementById\("book-preview"\)/);
  assert.match(cta, /stickyCta\.tabIndex = shouldShow \? 0 : -1;/);
  // Visibility follows the boundary's real position, so an instant jump back to
  // the top (no observer callback) still hides the button over the book hero.
  assert.match(cta, /heroPassed = stickyBoundary \? stickyBoundary\.getBoundingClientRect\(\)\.bottom <= 62 : false;/);
  assert.match(cta, /window\.addEventListener\("scroll", onScroll, \{ passive: true \}\);/);
  assert.match(cta, /window\.removeEventListener\("scroll", onScroll\);/);
  // Hidden by default on phones until the script decides, so it never flashes over the book hero.
  assert.match(read("app/home-traffic-director.module.css"), /\.mobileStickyCta\.hubStickyCta\{display:none\}/);
});

test("start page sample resume is larger and shown on the smallest phones", () => {
  const css = read("app/resume-builder/resume-builder.css");
  assert.match(css, /\.rb-start-value-row \{ display: grid; grid-template-columns: 180px minmax\(0, 1fr\);/);
  assert.match(css, /\.rb-start-value-row \{ grid-template-columns: 124px minmax\(0, 1fr\); gap: 12px; \}/);
  assert.doesNotMatch(css, /\.rb-start-sample \{ display: none; \}/);
});

test("the quick-start button is outlined so the book keeps the only solid red button up top", () => {
  const quick = read("app/home-resume-quick-start.tsx");
  assert.match(quick, /<ConversionCta href="\/resume-builder\/start" variant="secondary" className=\{styles\.outlined\}/);
  const css = read("app/home-resume-quick-start.module.css");
  assert.match(css, /\.action > \.outlined \{\s*color: #f1c357;\s*background-color: #183558;\s*border-color: #f1c357a6;/);
});

test("on phones the start page puts the guest start above the sample without changing DOM order", () => {
  const css = read("app/resume-builder/resume-builder.css");
  // The builder's phone block (max-width: 640px) that holds the start page rules.
  const phone = css.slice(css.lastIndexOf("@media (max-width: 640px)"), css.lastIndexOf("@media (max-width: 380px)"));
  assert.match(phone, /\.rb-confirm-card:has\(> \.rb-start-value\) \{ display: flex; flex-direction: column; \}/);
  assert.match(phone, /\.rb-confirm-card:has\(> \.rb-start-value\) > \.rb-entry-choices \{ display: contents; \}/);
  assert.match(phone, /\.rb-confirm-card:has\(> \.rb-start-value\) \.rb-guest-start \{ order: 1;/);
  assert.match(phone, /\.rb-confirm-card:has\(> \.rb-start-value\) > \.rb-start-value \{ order: 2;/);
  assert.match(phone, /\.rb-confirm-card:has\(> \.rb-start-value\) > \.rb-entry-choices > :not\(\.rb-guest-start\) \{ order: 3; \}/);
  // Desktop rules do not reorder.
  const desktop = css.slice(0, css.indexOf("@media"));
  assert.doesNotMatch(desktop, /rb-guest-start \{ order/);
  // Sample stays at the enlarged phone size.
  assert.match(phone, /\.rb-start-value-row \{ grid-template-columns: 124px minmax\(0, 1fr\); gap: 12px; \}/);
});
