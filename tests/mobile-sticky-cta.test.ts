import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  SCROLL_SETTLE_MS,
  STICKY_BAND_PX,
  STICKY_EDGE_PX,
  shouldShowStickyCta,
  sitsInStickyBand,
  type ControlBox,
  type StickyCtaState,
} from "../app/mobile-sticky-cta";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const box = (top: number, height = 44, left = 20, width = 120): ControlBox => ({
  top, bottom: top + height, left, right: left + width, width, height,
});
const PHONE = { width: 390, height: 844 };

test("a control counts only when it overlaps the reserved bottom band", () => {
  const bandTop = PHONE.height - STICKY_BAND_PX;
  assert.equal(sitsInStickyBand(box(bandTop - 44), PHONE.width, PHONE.height), false, "ends exactly at the band");
  assert.equal(sitsInStickyBand(box(bandTop - 43), PHONE.width, PHONE.height), true, "reaches 1px into the band");
  assert.equal(sitsInStickyBand(box(PHONE.height - 20), PHONE.width, PHONE.height), true, "inside the band");
  assert.equal(sitsInStickyBand(box(PHONE.height), PHONE.width, PHONE.height), false, "below the screen");
  assert.equal(sitsInStickyBand(box(200), PHONE.width, PHONE.height), false, "mid-screen");
});

test("hidden and edge-hugging controls never block the button", () => {
  const inBand = PHONE.height - 40;
  assert.equal(sitsInStickyBand(box(inBand, 0, 20, 0), PHONE.width, PHONE.height), false, "no layout box (display:none)");
  assert.equal(sitsInStickyBand(box(inBand, 44, 0, STICKY_EDGE_PX), PHONE.width, PHONE.height), false, "left gutter");
  assert.equal(sitsInStickyBand(box(inBand, 44, PHONE.width - STICKY_EDGE_PX, 12), PHONE.width, PHONE.height), false, "right gutter");
});

test("the band follows the visible viewport (phone address bar shown)", () => {
  const visible = 760;
  assert.equal(sitsInStickyBand(box(680), PHONE.width, visible), true);
  assert.equal(sitsInStickyBand(box(680), PHONE.width, PHONE.height), false);
});

test("the button shows only when every page condition allows it", () => {
  const clear: StickyCtaState = {
    isPhone: true, pastBoundary: true, finalCtaVisible: false, exclusionVisible: false, editing: false, bandBlocked: false,
  };
  assert.equal(shouldShowStickyCta(clear), true);
  assert.equal(shouldShowStickyCta({ ...clear, isPhone: false }), false, "desktop");
  assert.equal(shouldShowStickyCta({ ...clear, pastBoundary: false }), false, "still in the hero");
  assert.equal(shouldShowStickyCta({ ...clear, finalCtaVisible: true }), false, "final call to action on screen");
  assert.equal(shouldShowStickyCta({ ...clear, exclusionVisible: true }), false, "offer section on screen");
  assert.equal(shouldShowStickyCta({ ...clear, editing: true }), false, "keyboard up");
  assert.equal(shouldShowStickyCta({ ...clear, bandBlocked: true }), false, "a link rests in the band");
});

test("the band check waits for scrolling to settle and ignores the button's own links", () => {
  assert.ok(SCROLL_SETTLE_MS >= 100 && SCROLL_SETTLE_MS <= 250, `settle delay ${SCROLL_SETTLE_MS}ms`);
  const cta = read("app/cta-analytics.tsx");
  // The /book bar is a container with two links; counting them hid it every frame it showed.
  assert.match(cta, /stickyCta\.contains\(control\)/);
  assert.doesNotMatch(cta, /control === stickyCta/);
  // The per-frame scroll path only updates the boundary; the band is checked on settle.
  const onScroll = cta.slice(cta.indexOf("const onScroll = () => {"), cta.indexOf("const onScrollEnd"));
  assert.match(onScroll, /settleSoon\(\);/);
  assert.doesNotMatch(onScroll, /refreshBandBlocked|querySelectorAll/);
  assert.match(cta, /window\.addEventListener\("scrollend", onScrollEnd\);/);
  assert.match(cta, /window\.removeEventListener\("scrollend", onScrollEnd\);/);
  assert.match(cta, /clearTimeout\(settleTimer\);/);
  // State changes only touch the DOM (and move the help launcher) on a real change.
  assert.match(cta, /if \(stickyCta\.style\.display === nextDisplay\) return;/);
});
