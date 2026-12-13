import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// The owner asked for the 3D book look to show on phones. The homepage and /book
// hero covers tilt as 3D books at 900px and below, like the homepage bookshelf.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function mediaBlock(css: string, marker: string, needle: string): string {
  for (let at = css.indexOf(marker); at !== -1; at = css.indexOf(marker, at + 1)) {
    let depth = 0;
    let end = at;
    for (let i = css.indexOf("{", at); i < css.length; i++) {
      if (css[i] === "{") depth++;
      if (css[i] === "}" && --depth === 0) { end = i; break; }
    }
    const block = css.slice(at, end + 1);
    if (block.includes(needle)) return block;
  }
  return "";
}

test("hero covers on the homepage and /book stand as 3D books on phones", () => {
  const css = read("app/book-promotion.module.css");
  const block = mediaBlock(css, "@media (max-width: 900px)", "rotateY(");
  assert.ok(block, "a 900px phone block tilts the covers");
  assert.match(block, /\.home \.homeCover, \.bookPage \.bookProducts \{ perspective: \d+px; \}/);
  assert.match(block, /\.home \.homeCover \.productCover, \.bookPage \.bookProducts \.productCover \{[^}]*transform: rotateY\(-\d+deg\)/);
});

test("forced colors mode keeps the covers flat and bordered", () => {
  const css = read("app/book-promotion.module.css");
  const block = mediaBlock(css, "@media (forced-colors: active)", ".productCover");
  assert.match(block, /\.bookPage \.bookProducts \.productCover \{ transform: none; \}/);
});

test("both hero cover groups keep the label the phone audit looks for", () => {
  assert.match(read("app/book/page.tsx"), /role="group" aria-label="The book and Teacher's Guide"/);
  assert.match(read("app/home-storefront.tsx"), /role="group" aria-label="The book and Teacher’s Guide"/);
  assert.match(read("tools/visual/phone-audit.mjs"), /book covers lost their 3D tilt/);
});
