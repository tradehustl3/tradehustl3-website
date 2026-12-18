import test from "node:test";
import assert from "node:assert/strict";
import { homeGuide } from "../app/home-guide";
import { TOOL_PICKS, clearedProductPhoto, verifiedAffiliateUrl, publishablePicks } from "../app/tools/tool-catalog";

test("homepage renders only editorially verified products with cleared photos and verified affiliate destinations", () => {
  const guide = homeGuide();
  const eligible = publishablePicks().filter((pick) => clearedProductPhoto(pick) && verifiedAffiliateUrl(pick, "homepage"));
  assert.equal(guide.trades.length, 14);
  for (const trade of guide.trades) {
    assert.equal(trade.stages.length, 3);
    for (const stage of trade.stages) for (const rendered of stage) {
      const pick = eligible.find((entry) => entry.id === rendered.id);
      assert.ok(pick);
      assert.equal(rendered.href, verifiedAffiliateUrl(pick, "homepage"));
      assert.equal(rendered.image.src, clearedProductPhoto(pick)?.src);
    }
  }
  assert.equal(TOOL_PICKS.length, 27);
  assert.equal(eligible.length, 0, "Pending evidence must not expose a catalog photo or link");
});
