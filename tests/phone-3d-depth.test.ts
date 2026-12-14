import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// The owner asked for the 3D look across the full page on phones: raised buttons,
// cards and sections, like the homepage bookshelf. These checks keep that layer in
// place, keep the press inside reduced-motion's no-preference, keep tilts flat in
// forced colors, and keep the phone audit guard that checks it in a real browser.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// The homepage takes its depth values from the shared --th3-3d-* tokens in
// app/site-design.css, so other pages can match it. Inline them so the checks
// below see the actual shadows.
const TOKENS = new Map(
  [...read("app/site-design.css").matchAll(/(--th3-3d-[a-z-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
);
const readHome = () =>
  read("app/home-experience.css").replace(/var\((--th3-3d-[a-z-]+)\)/g, (match, name: string) => TOKENS.get(name) ?? match);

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

function rule(block: string, selector: string): string {
  const at = block.indexOf(selector);
  assert.notEqual(at, -1, `missing rule for ${selector}`);
  return block.slice(at, block.indexOf("}", at) + 1);
}

// A shadow layer with no blur that drops at least 3px reads as a solid 3D edge.
const SOLID_EDGE = /(?:^|,)\s*(?!inset)-?\d+p?x? \d+px 0(?:px)? #[0-9a-f]{3,8}/m;

test("homepage buttons, cards, guide rows and footer stand on a 3D edge on phones", () => {
  const css = readHome();
  const block = mediaBlock(css, "@media (max-width: 900px) {", ".home-resources-more > .home-extra {");
  assert.ok(block, "a 900px block raises the homepage parts");
  for (const selector of [
    ".thHome .careerHero .action .outline {",
    ".thHome .resources a {\n    box-shadow",
    ".thHome .footrow {",
    ".home-resources-more > .home-extra {",
  ]) {
    assert.match(rule(block, selector), /0 [3-9]px(?: 0)? #/, `${selector} has a solid edge`);
  }
  assert.match(block, /\.thHome \.paths a,\s*\.thHome article,\s*\.thHome \.resources a \{\s*box-shadow:[^}]*3px 11px 0 #/);
  assert.match(rule(block, ".thHome .careerHero .action .outline {"), /min-height: 44px/);
  assert.match(rule(block, ".home-resources-more > .home-extra > summary {"), /min-height: 44px/);
  assert.match(rule(block, ".thHome .work .grid article img {"), /transform: perspective\(\d+px\) rotateY\(-\d+deg\)/);
  assert.match(block, /\.thHome \.shelf h2 \{\s*text-shadow:/);
  assert.ok(SOLID_EDGE.test(block));
});

test("homepage taps press the 3D parts down only when motion is welcome", () => {
  const css = readHome();
  const block = mediaBlock(css, "@media (max-width: 900px) and (prefers-reduced-motion: no-preference)", ".thHome .btn:active");
  assert.ok(block, "the press lives in a no-preference block");
  assert.match(block, /\.thHome \.btn:active,[^{]*\{\s*transform: translateY\(3px\)/);
  assert.match(block, /summary:active \{\s*transform: translateY\(4px\)/);
  const plain = mediaBlock(css, "@media (max-width: 900px) {", ".home-resources-more > .home-extra {");
  assert.doesNotMatch(plain, /:active/, "no press outside the reduced-motion guard");
});

test("forced colors mode flattens the homepage tilts", () => {
  const css = readHome();
  const block = mediaBlock(css, "@media (forced-colors: active)", ".thHome .work .grid article img");
  assert.match(block, /transform: none;/);
});

test("/book hero buttons, header button and cards stand on a 3D edge on phones", () => {
  const css = read("app/book-promotion.module.css");
  const block = mediaBlock(css, "@media (max-width: 900px) {", ".book-hero .button-primary");
  assert.ok(block, "a 900px block raises the /book parts");
  for (const selector of [".book-hero .button-primary)", ".book-hero .button-secondary)", ".nav-cta-buy)", ".reader-review)"]) {
    assert.match(rule(block, selector), /0 [3-9]px 0 #/, `${selector} has a solid edge`);
  }
  const press = mediaBlock(css, "@media (max-width: 900px) and (prefers-reduced-motion: no-preference)", ".button:active");
  assert.match(press, /transform: translateY\(3px\)/);
});

test("the phone audit fails the run when a raised part goes flat", () => {
  const audit = read("tools/visual/phone-audit.mjs");
  assert.match(audit, /buttons or cards lost their 3D edge/);
  for (const selector of [".thHome .btn.red", ".thHome .work article", ".home-resources-more > .home-extra", ".book-hero .button-primary", ".book-page .nav-cta-buy"]) {
    assert.ok(audit.includes(selector), `audit checks ${selector}`);
  }
});

test("the 3D tokens hold the homepage's shadows, and the certifications page uses them", () => {
  for (const name of ["--th3-3d-slab", "--th3-3d-pressed", "--th3-3d-raised", "--th3-3d-lifted", "--th3-3d-lifted-gold", "--th3-3d-hero-texture"]) {
    assert.ok(TOKENS.get(name), `${name} is defined`);
  }
  assert.match(TOKENS.get("--th3-3d-slab") ?? "", /3px 11px 0 #8fa7c1/);
  const css = read("app/resources/certifications/credential-art.module.css");
  assert.match(css, /background-image:var\(--th3-3d-hero-texture\)/, "hero uses the homepage stripes");
  assert.match(css, /\.heroHeadline \{[^}]*text-shadow:var\(--th3-3d-lifted\)/);
  assert.match(css, /\.heroHeadline span \{text-shadow:var\(--th3-3d-lifted-gold\);\}/);
  const phone = mediaBlock(css, "@media (max-width:900px) {", "--th3-3d-slab");
  assert.ok(phone, "cards sit on the slab on phones");
  assert.match(phone, /text-shadow:var\(--th3-3d-raised\)/);
  const press = mediaBlock(css, "@media (max-width:900px) and (prefers-reduced-motion:no-preference)", ":active");
  assert.match(press, /box-shadow:var\(--th3-3d-pressed\)/, "cards press down only when motion is welcome");
});
