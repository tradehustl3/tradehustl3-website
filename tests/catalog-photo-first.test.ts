import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import authorizations from "../app/tools/tool-photo-authorizations.json";
import test from "node:test";
import { catalogDisplayPhoto, catalogSelectedPicks, catalogPhotoHoldReason } from "../app/tools/catalog-display-photo";
import { TOOL_PICKS, publishablePicks } from "../app/tools/tool-catalog";

test("all 27 exact archive files are hash-pinned; hold mismatched Fiskars model rather than falsely display it", () => {
  assert.equal(TOOL_PICKS.length, 27);
  assert.equal(Object.keys(authorizations.assets).length, 27);
  for (const pick of TOOL_PICKS) {
    const record = (authorizations.assets as Record<string, {src: string; sha256: string}>)[pick.asin];
    assert.ok(record);
    const photo = catalogDisplayPhoto(pick, false, false);
    if (pick.asin === "B00002N66H") {
      assert.equal(photo, undefined);
      assert.equal(catalogPhotoHoldReason(pick), "Exact model photo pending");
    } else {
      assert.equal(photo?.src, record.src);
      assert.equal(photo?.status, "cleared");
    }
    assert.equal(createHash("sha256").update(readFileSync("public" + record.src)).digest("hex"), record.sha256);
  }
  assert.equal(catalogSelectedPicks().length, 27);
  assert.equal(catalogSelectedPicks().reduce((sum, pick) => sum + pick.placements.length, 0), 55);
  assert.equal(catalogSelectedPicks().filter((pick) => catalogDisplayPhoto(pick)).length, 26);
  assert.equal(catalogSelectedPicks().filter((pick) => catalogDisplayPhoto(pick)).reduce((sum, pick) => sum + pick.placements.length, 0), 54);
  const exact = TOOL_PICKS.find((pick) => pick.id === "lhknl-rechargeable-headlamp")!;
  assert.equal(catalogDisplayPhoto({ ...exact, approvedOn: null }), undefined);
  assert.equal(catalogDisplayPhoto({ ...exact, image: { ...exact.image!, src: "/home-products/wrong.webp" } }), undefined);
  assert.equal(catalogDisplayPhoto({ ...exact, image: { ...exact.image!, width: 999 } }), undefined);
  const candidate = { ...TOOL_PICKS.find((pick) => pick.id === "lhknl-rechargeable-headlamp")!, image: undefined };
  assert.equal(catalogDisplayPhoto(candidate, false, true), undefined);
  assert.equal(catalogDisplayPhoto(candidate, true, false), undefined);
  assert.equal(catalogDisplayPhoto(candidate, true, true)?.status, "candidate");
  assert.equal(publishablePicks().length, 0, "photo approval alone does not certify quality");
});

test("product grids lead the hub and trade pages, with the school kit below individual ENTER cards", () => {
  const view = readFileSync("app/tools/tool-store.tsx", "utf8");
  const hub = view.split("export function ToolStoreHub()")[1].split("export function ToolStoreTradePage(")[0];
  const trade = view.split("export function ToolStoreTradePage(")[1];
  const tier = view.split("function TierSection(")[1].split("const STARTER_ITEMS")[0];
  assert.ok(hub.indexOf("<CatalogPicks review={review} />") < hub.indexOf("<SafetyFirst />"));
  assert.ok(trade.indexOf("<TierSection") < trade.indexOf("<StudentChecklist"));
  assert.ok(tier.indexOf('<div className={styles.catalogGrid}>') < tier.indexOf("<SchoolReadyKitPreview"));
  assert.match(view, /review \? approvedPicks\(\) : catalogSelectedPicks\(\)/, "all selected records are shown once on the hub in review");
  assert.match(view, /catalogDisplayPhoto\(pick, review\)/);
  assert.match(view, /review \? undefined : verifiedAffiliateUrl\(pick, placement\)/);
  assert.match(view, /className=\{styles.catalogGrade\}/);
  assert.match(view, /<details id="school-ready-kit-preview"/);
});


test("tool details retain a minimum 44px tap target for the production product grid", () => {
  const css = readFileSync("app/tools/tool-store.module.css", "utf8");
  assert.match(css, /\.catalogDetails summary\s*\{[^}]*min-height:\s*44px\b/);
});
