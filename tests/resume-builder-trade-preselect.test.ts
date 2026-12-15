import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import {
  CANONICAL_TRADE_SLUG,
  intakeWizardHref,
  resolveTradeParam,
  slugForTradeTrack,
  tradePageHref,
  tradeTrackFromSlug,
} from "../app/resume-builder/trade-preselect";
import { TRADE_TRACKS } from "../app/resume-builder/trade-content";
import { JOBSITE_TRUTHS } from "../app/resume-builder/jobsite-truths";
import { TRADE_LANDING_PAGES, tradeLandingPath } from "../app/resume-builder/trade-landing-content";

test("resolveTradeParam accepts trade slugs from the landing pages", () => {
  assert.equal(resolveTradeParam("hvac"), "HVAC & Refrigeration");
  assert.equal(resolveTradeParam("HVAC"), "HVAC & Refrigeration");
  assert.equal(resolveTradeParam("hvac-refrigeration"), "HVAC & Refrigeration");
  assert.equal(resolveTradeParam("electrician"), "Electrical");
  assert.equal(resolveTradeParam("facilities-maintenance"), "Facilities Maintenance");
  assert.equal(resolveTradeParam("cdl-driver"), "Commercial Driving & Transportation");
  assert.equal(resolveTradeParam("school-bus-driver"), "Commercial Driving & Transportation");
  assert.equal(resolveTradeParam("industrial-maintenance"), "Industrial & Warehouse Maintenance");
  assert.equal(resolveTradeParam("roofing"), "Roofing & Exterior Trades");
  assert.equal(resolveTradeParam("heavy-equipment-operator"), "Roadwork, Paving, Concrete & Heavy Equipment");
});

test("resolveTradeParam also accepts the exact trade-track name", () => {
  assert.equal(resolveTradeParam("HVAC & Refrigeration"), "HVAC & Refrigeration");
  assert.equal(resolveTradeParam("Welding & Fabrication"), "Welding & Fabrication");
});

test("resolveTradeParam rejects unknown or empty values", () => {
  assert.equal(resolveTradeParam(null), null);
  assert.equal(resolveTradeParam(""), null);
  assert.equal(resolveTradeParam("welder-supreme"), null);
  assert.equal(resolveTradeParam("<script>"), null);
});

test("every trade track has a canonical slug that round-trips", () => {
  for (const track of TRADE_TRACKS) {
    const slug = slugForTradeTrack(track);
    assert.equal(CANONICAL_TRADE_SLUG[track], slug);
    assert.equal(tradeTrackFromSlug(slug), track);
  }
});

test("trade pages and intake links keep the trade", () => {
  assert.equal(intakeWizardHref("HVAC & Refrigeration"), "/resume-builder/intake?trade=hvac");
  assert.equal(tradePageHref("HVAC & Refrigeration"), "/resume-builder/hvac");
  assert.equal(tradePageHref("Electrical"), "/resume-builder/electrician");
  assert.equal(tradePageHref("Automotive, Diesel & Fleet Maintenance"), "/resume-builder/automotive-diesel-fleet-maintenance");
  // The roadwork family keeps its existing page address.
  assert.equal(tradePageHref("Roadwork, Paving, Concrete & Heavy Equipment"), "/resume-builder/heavy-equipment-operator");
});

test("every one of the 14 builder tracks has exactly one page of its own", () => {
  assert.deepEqual(TRADE_LANDING_PAGES.map((page) => page.trade).sort(), [...TRADE_TRACKS].sort());
  for (const page of TRADE_LANDING_PAGES) {
    assert.equal(tradePageHref(page.trade), tradeLandingPath(page), page.trade);
    assert.ok(existsSync(`app${tradeLandingPath(page)}/page.tsx`), `${page.slug} route`);
  }
});

test("jobsite truths stay on the trade they belong to", () => {
  assert.deepEqual(Object.keys(JOBSITE_TRUTHS).sort(), [
    "Construction & Carpentry", "Electrical", "Facilities Maintenance", "HVAC & Refrigeration", "Plumbing", "Welding & Fabrication",
  ]);
  for (const truth of Object.values(JOBSITE_TRUTHS)) assert.ok(existsSync(`public${truth.image}`), truth.image);
});

test("every published trade landing page preselects a real, resolvable trade", () => {
  const slugs = TRADE_LANDING_PAGES.map((page) => page.slug);
  assert.deepEqual(slugs, [
    "hvac",
    "facilities-maintenance",
    "electrician",
    "plumbing",
    "welding-fabrication",
    "construction-carpentry",
    "general-labor",
    "heavy-equipment-operator",
    "automotive-diesel-fleet-maintenance",
    "commercial-driving-transportation",
    "warehouse-logistics-material-handling",
    "industrial-warehouse-maintenance",
    "landscaping-grounds-maintenance",
    "roofing-exterior-trades",
  ]);
  // Heavy Equipment Operator has a focused SEO slug but shares the canonical roadwork intake track.
  assert.equal(TRADE_LANDING_PAGES.length, 14);
  assert.equal(TRADE_TRACKS.length, 14);
  assert.equal(new Set(slugs).size, slugs.length);

  for (const page of TRADE_LANDING_PAGES) {
    // An SEO landing slug may be an alias of a broader canonical intake trade.
    // Both the visible page path and the canonical intake slug must resolve to the same track.
    assert.equal(resolveTradeParam(page.slug), page.trade, `${page.slug} does not resolve`);
    assert.equal(tradeTrackFromSlug(slugForTradeTrack(page.trade)), page.trade, `${page.slug} canonical track mismatch`);
    // The CTA must use the supported canonical trade slug (not an unsupported new track).
    assert.equal(intakeWizardHref(page.trade), `/resume-builder/intake?trade=${slugForTradeTrack(page.trade)}`);
    assert.equal(resolveTradeParam(new URL(`https://x${intakeWizardHref(page.trade)}`).searchParams.get("trade")), page.trade);
    // metadata sanity
    assert.ok(page.seoTitle.includes("TRADE HUSTL3"), `${page.slug} title missing brand`);
    assert.ok(page.seoDescription.length > 60 && page.seoDescription.length <= 320, `${page.slug} description length`);
    assert.equal(page.faq.items.length >= 6, true, `${page.slug} needs a real FAQ`);
  }

  // titles and descriptions are all distinct (no "HVAC page with the name swapped")
  assert.equal(new Set(TRADE_LANDING_PAGES.map((p) => p.seoTitle)).size, TRADE_LANDING_PAGES.length);
  assert.equal(new Set(TRADE_LANDING_PAGES.map((p) => p.seoDescription)).size, TRADE_LANDING_PAGES.length);
});
