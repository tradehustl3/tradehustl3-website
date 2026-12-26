import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { catalogProblems, TOOL_PICKS, TOOL_STORE_TRADES, TOOL_TIERS, MAX_PICKS_PER_TIER, reviewPicksFor, publishablePicks } from "../app/tools/tool-catalog";
import { PROPOSED_PLACEMENTS } from "../app/tools/tool-placement-review";
import { HVAC_SCHOOL_READY_KIT, studentKitForReview } from "../app/tools/student-school-ready-kits";

test("all 27 reviewed products have 55 non-duplicated trade placements, valid grades and no overcrowding", () => {
  assert.deepEqual(catalogProblems(), []);
  assert.equal(TOOL_PICKS.length, 27);
  assert.equal(TOOL_PICKS.reduce((sum, pick) => sum + pick.placements.length, 0), 55);
  assert.deepEqual(Object.keys(PROPOSED_PLACEMENTS).sort(), TOOL_PICKS.map((pick) => pick.id).sort());
  for (const pick of TOOL_PICKS) {
    assert.equal(new Set(pick.placements.map((placement) => placement.trade)).size, pick.placements.length);
    assert.ok(pick.proposedGrade);
    assert.ok(pick.gradeRationale?.trim());
  }
  const sizes = TOOL_STORE_TRADES.flatMap((trade) => TOOL_TIERS.map((tier) => reviewPicksFor(trade.slug, tier.id).length));
  assert.equal(sizes.length, 42);
  assert.equal(sizes.filter(Boolean).length, 30);
  assert.ok(sizes.every((size) => size <= MAX_PICKS_PER_TIER));
  assert.equal(publishablePicks().length, 0);
});

test("student foundations stay in ENTER; working tools and professional upgrades are not forced into G1/G2/G3 stage equivalents", () => {
  const ids = (trade: Parameters<typeof reviewPicksFor>[0], tier: Parameters<typeof reviewPicksFor>[1]) => reviewPicksFor(trade, tier).map((pick) => pick.id);
  assert.ok(ids("plumbing", "enter").includes("ridgid-103-tubing-cutter"));
  assert.ok(!ids("plumbing", "earn").includes("ridgid-103-tubing-cutter"));
  assert.ok(ids("hvac", "enter").includes("klein-32500"));
  assert.ok(ids("hvac", "earn").includes("fieldpiece-sc260"));
  assert.ok(ids("hvac", "elevate").includes("fieldpiece-sm480v"));
  assert.equal(TOOL_PICKS.find((pick) => pick.id === "fluke-117")?.proposedGrade, "G3");
  assert.ok(ids("electrical", "earn").includes("fluke-117"));
  assert.equal(TOOL_PICKS.find((pick) => pick.id === "autel-al519")?.proposedGrade, "G1");
  assert.ok(ids("automotive-diesel", "earn").includes("autel-al519"));
});

test("school kit cross-reference and ENTER placement stay aligned without creating a second public catalog product", () => {
  for (const trade of TOOL_STORE_TRADES) for (const tier of TOOL_TIERS) {
    assert.equal(studentKitForReview(trade.slug, tier.id, false), undefined);
    assert.equal(studentKitForReview(trade.slug, tier.id, true), trade.slug === "hvac" && tier.id === "enter" ? HVAC_SCHOOL_READY_KIT : undefined);
  }
  for (const item of HVAC_SCHOOL_READY_KIT.items) {
    if (!item.catalogId) {
      assert.ok(!TOOL_PICKS.some((pick) => pick.id === item.id));
      continue;
    }
    const match = reviewPicksFor("hvac", "enter").find((pick) => pick.id === item.catalogId);
    assert.ok(match);
    assert.equal(match.proposedGrade, item.proposedGrade);
  }
  const view = readFileSync("app/tools/tool-store.tsx", "utf8");
  assert.match(view, /function TierSection[\s\S]*?id=\{\x60stage-\$\{tier\.id\}\x60\}[\s\S]*?<SchoolReadyKitPreview trade=\{trade\} tier=\{tier\.id\} review=\{review\}/);
  assert.doesNotMatch(view, /<SchoolReadyKitPreview trade=\{slug\}/);
});
