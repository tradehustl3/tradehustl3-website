import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { BOOK_CHAPTERS } from "../app/book/chapters";
import { FIRST_STEP_SOURCES } from "../app/home-first-steps-sources";
import { PATHWAYS, PATHWAY_CHECKED_ON, PATHWAY_PAY_PERIOD } from "../app/pathways/pathway-data";
import { credentialBySlug } from "../app/resources/credential-library";

const pageExists = (href: string) => {
  const path = href.split("#")[0].split("?")[0].replace(/^\//, "");
  return existsSync(path ? `app/${path}/page.tsx` : "app/page.tsx");
};
const BLS = /^https:\/\/www\.bls\.gov\/ooh\//;
const OFFICIAL_FINDERS = new Set<string>([FIRST_STEP_SOURCES.apprenticeshipFinder.url, FIRST_STEP_SOURCES.licenseFinder.url]);

test("Phase 1 publishes the HVAC and facilities maintenance pathway maps, each with a page", () => {
  assert.deepEqual(PATHWAYS.map((pathway) => pathway.slug), ["hvac-refrigeration", "facilities-maintenance"]);
  for (const pathway of PATHWAYS) assert.ok(pageExists(pathway.path), pathway.path);
});

test("every fact names its official BLS source, and the check date is real and recent", () => {
  assert.match(PATHWAY_CHECKED_ON, /^\d{4}-\d{2}-\d{2}$/);
  const checked = new Date(`${PATHWAY_CHECKED_ON}T00:00:00Z`).getTime();
  assert.ok(checked <= Date.now(), "not in the future");
  for (const pathway of PATHWAYS) {
    assert.match(pathway.pay.source.url, BLS);
    assert.match(pathway.source.url, BLS);
    for (const fact of [...pathway.licenseFacts, ...pathway.advancement.facts]) assert.match(fact.source.url, BLS, fact.text);
    assert.ok(pathway.licenseFacts.length > 0, `${pathway.slug}: license facts`);
    assert.ok(pathway.entryRoutes.length >= 2, `${pathway.slug}: entry routes`);
  }
});

test("pay is the BLS median with its period, never a range or a promise", () => {
  assert.equal(PATHWAY_PAY_PERIOD, "May 2025");
  for (const pathway of PATHWAYS) {
    assert.ok(Number.isInteger(pathway.pay.annual) && pathway.pay.annual > 20_000 && pathway.pay.annual < 200_000);
    // Hourly and annual medians from BLS line up at about 2,080 hours a year.
    assert.ok(Math.abs(pathway.pay.hourly * 2080 - pathway.pay.annual) < 100, `${pathway.slug}: hourly and annual pay disagree`);
    assert.equal(pathway.pay.period, PATHWAY_PAY_PERIOD);
  }
});

test("credentials come from the Credential Library and are mapped to the trade", () => {
  for (const pathway of PATHWAYS) {
    assert.ok(pathway.credentials.length >= 2);
    for (const credential of pathway.credentials) {
      const record = credentialBySlug(credential.slug);
      assert.ok(record, credential.slug);
      assert.ok(record.tradeSlugs.includes(pathway.family), `${credential.slug} not mapped to ${pathway.family}`);
      assert.equal(credential.name, record.name, "names are not retyped");
      assert.ok(pageExists(credential.href), credential.href);
    }
  }
});

test("every link goes to a live page or an official government finder", () => {
  for (const pathway of PATHWAYS) {
    const links = [...Object.values(pathway.links), pathway.stateRules, ...pathway.advancement.links, ...pathway.entryRoutes.flatMap((route) => (route.link ? [route.link] : []))];
    for (const link of links) {
      if (/^https?:/.test(link.href)) assert.ok(OFFICIAL_FINDERS.has(link.href), `${pathway.slug}: unexpected external ${link.href}`);
      else assert.ok(pageExists(link.href), `${pathway.slug}: ${link.href}`);
      assert.match(link.item, /^[a-z0-9_]+$/);
    }
  }
});

test("book chapters exist, state rules are flagged, and advice is kept apart from facts", () => {
  for (const pathway of PATHWAYS) {
    assert.ok(pathway.bookChapters.length >= 2);
    for (const chapter of pathway.bookChapters) assert.ok(BOOK_CHAPTERS.includes(chapter));
    assert.equal(pathway.stateRules.href, FIRST_STEP_SOURCES.licenseFinder.url);
    assert.ok(pathway.advancement.advice.length + pathway.advancement.facts.length > 0);
    const copy = [...pathway.advancement.advice, ...pathway.entryRoutes.map((route) => route.text)].join(" ");
    assert.doesNotMatch(copy, /guarantee|get hired|you will earn|placement rate/i);
  }
});
