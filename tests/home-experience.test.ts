import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { homeGuide } from "../app/home-guide";
import { AMAZON_TRACKING_IDS } from "../app/tools/tool-catalog";

test("homepage has a photo and tagged link for each approved kit product", () => {
  const guide = homeGuide();
  assert.equal(guide.trades.length, 14);
  const ids = new Set<string>();
  for (const trade of guide.trades) {
    assert.equal(trade.stages.length, 3);
    for (const stage of trade.stages) {
      assert.ok(stage.length > 0);
      for (const product of stage) {
        const url = new URL(product.href);
        assert.equal(url.origin, "https://www.amazon.com");
        assert.equal(url.searchParams.get("tag"), AMAZON_TRACKING_IDS.homepage);
        assert.ok(existsSync("public" + product.image.src));
        assert.equal(product.image.alt, product.name);
        ids.add(product.id);
      }
    }
  }
  assert.equal(ids.size, 27);
});
