import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import manifest from "../app/home-product-photos.json";
import { clearedManifestPhoto, homeGuide } from "../app/home-guide";
import { AMAZON_TRACKING_IDS, homepageApprovedPicks } from "../app/tools/tool-catalog";

type Photo = { src: string; source: string; permission?: string };
const photos: Record<string, Photo> = manifest;

function renderedProducts() {
  return homeGuide().trades.flatMap((trade) => trade.stages.flat());
}

test("homepage keeps 14 trades with three stages each", () => {
  const guide = homeGuide();
  assert.equal(guide.trades.length, 14);
  for (const trade of guide.trades) assert.equal(trade.stages.length, 3);
});

test("every homepage product has a cleared photo and a tagged Amazon link", () => {
  const products = renderedProducts();
  assert.ok(products.length > 0, "at least one cleared product should still render");
  for (const product of products) {
    const url = new URL(product.href);
    assert.equal(url.origin, "https://www.amazon.com");
    assert.equal(url.searchParams.get("tag"), AMAZON_TRACKING_IDS.homepage);
    assert.ok(existsSync("public" + product.image.src));
    assert.equal(product.image.alt, product.name);
  }
});

test("homepage never publishes a photo without a written-permission record", () => {
  const rendered = new Set(renderedProducts().map((p) => p.image.src));
  for (const pick of homepageApprovedPicks()) {
    const photo = photos[pick.asin];
    if (!photo || pick.image?.permissionSource) continue;
    if (!photo.permission?.trim()) {
      assert.equal(clearedManifestPhoto(pick.asin), undefined, `${pick.id} has no permission record`);
      assert.ok(!rendered.has(photo.src), `${pick.id} photo must not render without permission`);
    }
  }
});

test("homepage never publishes a photo copied from Amazon's image servers", () => {
  const rendered = new Set(renderedProducts().map((p) => p.image.src));
  for (const photo of Object.values(photos)) {
    if (new URL(photo.source).hostname.endsWith("media-amazon.com")) assert.ok(!rendered.has(photo.src));
  }
});

test("the Malco MSHC photo with its recorded permission still renders", () => {
  const malco = renderedProducts().find((p) => p.id === "malco-mshc");
  assert.ok(malco);
  assert.equal(malco.image.src, "/tools/products/malco-mshc-official.webp");
});

test("catalog-only photo permissions do not expand homepage affiliate links", () => {
  assert.deepEqual([...new Set(renderedProducts().map((p) => p.id))], ["malco-mshc"]);
});
