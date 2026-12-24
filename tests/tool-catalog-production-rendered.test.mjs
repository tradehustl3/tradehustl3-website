import assert from "node:assert/strict";
import test from "node:test";
import worker from "../dist/server/index.js";
import { TOOL_PICKS, TOOL_STORE_TRADES, TOOL_TIERS, AMAZON_DISCLOSURE } from "../app/tools/tool-catalog.ts";
import { catalogDisplayPhoto } from "../app/tools/catalog-display-photo.ts";

const origin = "https://tradehustl3.com";
const render = async (path) => {
  const response = await worker.fetch(new Request(origin + path), {}, { waitUntil() {} });
  assert.equal(response.status, 200, path);
  return response.text();
};
function cards(html) {
  return [...html.matchAll(/<article\b[^>]*\bdata-product-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)]
    .map(([, id, markup]) => ({ id, markup }));
}
function verifyCard(card, pick) {
  const photo = catalogDisplayPhoto(pick, false, false);
  if (photo) {
    const imgs = [...card.markup.matchAll(/<img\b[^>]*>/g)];
    assert.equal(imgs.length, 1, pick.id);
    assert.ok(imgs[0][0].includes(photo.src) || imgs[0][0].includes(encodeURIComponent(photo.src)), pick.id);
  } else {
    assert.equal(pick.asin, "B00002N66H");
    assert.match(card.markup, /Exact model photo pending/);
    assert.doesNotMatch(card.markup, /<img\b|B00002N66H\.webp/);
  }
  assert.doesNotMatch(card.markup, /href="https:\/\/www\.amazon\.com/);
}

test("production catalog shows all 27 approved product identities and 55 planned placements, with exact authorized photos and the known model mismatch safely held", async () => {
  const hub = await render("/tools");
  assert.match(hub, /As an Amazon Associate, TRADE HUSTL3 LLC earns from qualifying purchases\./);
  assert.doesNotMatch(hub, /Catalog preview/);
  const hubCards = cards(hub);
  assert.equal(hubCards.length, 27);
  assert.deepEqual(hubCards.map((card) => card.id).sort(), TOOL_PICKS.map((p) => p.id).sort());
  for (const card of hubCards) verifyCard(card, TOOL_PICKS.find((p) => p.id === card.id));
  let placements = 0, photoPlacements = 0;
  for (const trade of TOOL_STORE_TRADES) {
    const html = await render("/tools/" + trade.slug);
    const found = cards(html);
    const expected = TOOL_PICKS.flatMap((p) => p.placements.filter((entry) => entry.trade === trade.slug).map(() => p));
    assert.deepEqual(found.map((c) => c.id).sort(), expected.map((p) => p.id).sort(), trade.slug);
    for (const { id } of TOOL_TIERS) assert.match(html, new RegExp('id="stage-' + id + '"'));
    for (const card of found) {
      const pick = TOOL_PICKS.find((p) => p.id === card.id);
      verifyCard(card, pick);
      if (catalogDisplayPhoto(pick)) photoPlacements++;
    }
    placements += found.length;
  }
  assert.equal(placements, 55);
  assert.equal(photoPlacements, 54);
  assert.equal(AMAZON_DISCLOSURE, "As an Amazon Associate, TRADE HUSTL3 LLC earns from qualifying purchases.");
});
