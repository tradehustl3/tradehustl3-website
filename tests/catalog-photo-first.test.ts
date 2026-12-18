import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { catalogDisplayPhoto } from "../app/tools/catalog-display-photo";
import { TOOL_PICKS, publishablePicks } from "../app/tools/tool-catalog";

test("all existing catalog product views can be composed with archived exact-product photo candidates for private review only", () => {
  assert.equal(TOOL_PICKS.length, 27);
  const malco = TOOL_PICKS.find((pick) => pick.id === "malco-mshc");
  assert.ok(malco);
  assert.equal(catalogDisplayPhoto(malco, false, false)?.status, "cleared");
  for (const pick of TOOL_PICKS.filter((entry) => entry.id !== malco.id)) {
    assert.equal(catalogDisplayPhoto(pick, false, true), undefined, "never use candidates in public mode");
    assert.equal(catalogDisplayPhoto(pick, true, false), undefined, "CI review does not expand permission");
    assert.equal(catalogDisplayPhoto(pick, true, true)?.status, "candidate");
  }
  assert.equal(publishablePicks().length, 0, "photo review does not authorize a product");
});

test("product grids lead the hub and trade pages, with the school kit below individual ENTER cards", () => {
  const view = readFileSync("app/tools/tool-store.tsx", "utf8");
  const hub = view.split("export function ToolStoreHub()")[1].split("export function ToolStoreTradePage(")[0];
  const trade = view.split("export function ToolStoreTradePage(")[1];
  const tier = view.split("function TierSection(")[1].split("const STARTER_ITEMS")[0];
  assert.ok(hub.indexOf("<CatalogPicks review={review} />") < hub.indexOf("<SafetyFirst />"));
  assert.ok(trade.indexOf("<TierSection") < trade.indexOf("<StudentChecklist"));
  assert.ok(tier.indexOf('<div className={styles.catalogGrid}>') < tier.indexOf("<SchoolReadyKitPreview"));
  assert.match(view, /review \? approvedPicks\(\) : publishablePicks\(\)/, "all selected records are shown once on the hub in review");
  assert.match(view, /catalogDisplayPhoto\(pick, review\)/);
  assert.match(view, /review \? undefined : verifiedAffiliateUrl\(pick, placement\)/);
  assert.match(view, /className=\{styles.catalogGrade\}/);
  assert.match(view, /<details id="school-ready-kit-preview"/);
});
