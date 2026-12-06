import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("book hero reuses the author blueprint and balances gold eyebrow strokes", async () => {
  const css = await read("../app/book-promotion.module.css");
  const heroOverlay = css.match(/\.bookPage :global\(\.book-hero\)::after\s*\{([^}]+)\}/)?.[1];
  assert.ok(heroOverlay);
  assert.match(heroOverlay, /url\("\/optimized\/author-blueprint\.svg"\)/);
  const art = await read("../public/optimized/author-blueprint.svg");
  assert.match(art, /<svg\b/);
  assert.match(css, /:global\(\.book-hero-eyebrow\)::before,\s*\.bookPage :global\(\.book-hero-eyebrow\)::after\s*\{[^}]*display: block;[^}]*max-width: 64px;/);
  assert.doesNotMatch(css, /:global\(\.book-hero-eyebrow\)::before\s*\{\s*display: none/);
  assert.match(heroOverlay, /z-index: 0;/);
  assert.match(heroOverlay, /mask-image: linear-gradient\(180deg[^;]*linear-gradient\(90deg/);
  assert.match(css, /background-size: auto 64%;/);
});

test("career guide reuses three credential examples as an inert, responsive background", async () => {
  const [css, page, library] = await Promise.all([
    read("../app/book-promotion.module.css"),
    read("../app/book/page.tsx"),
    read("../app/resources/certifications/page.tsx"),
  ]);
  assert.match(page, /<section className="book-discover" id="inside">\s*<div className=\{promotion\.discoverCredentials\} aria-hidden="true"><span \/><span \/><span \/><\/div>/);
  for (const name of ["epa-608", "cpo", "cdl"]) {
    const path = "/credentials/" + name + ".webp";
    assert.ok(css.includes('url("' + path + '")'));
    assert.ok(library.includes('"' + path + '"'));
  }
  assert.match(css, /\.discoverCredentials\s*\{[^}]*pointer-events: none;[^}]*z-index: 0;/);
  assert.match(css, /\.discoverCredentials span\s*\{[^}]*opacity: \.16;/);
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*?\.discoverCredentials span:nth-child\(2\)\s*\{ display: none; \}/);
  assert.match(css, /:global\(\.book-discover > \.book-discover-grid\)\s*\{[^}]*z-index: 1;/);
});

test("book hero preserves four face-free silhouettes in a separate bottom row", async () => {
  const [css, page, clipboard] = await Promise.all([
    read("../app/book-promotion.module.css"),
    read("../app/book/page.tsx"),
    read("../public/optimized/book-clipboard-worker.svg"),
  ]);
  assert.match(page, /<div className=\{promotion\.bookFigures\} aria-hidden="true"><span \/><span \/><span \/><span \/><\/div>/);
  assert.match(css, /\.bookFigures\s*\{[^}]*z-index: 1;[^}]*grid-row: 2;[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.bookFigures span\s*\{[^}]*background-color: #294f70;[^}]*mask: var\(--figure\) center bottom \/ contain no-repeat;/);
  assert.match(css, /\.bookFigures\s*\{ grid-row: 12;/);
  for (const path of ["atmosphere/book-tradeswoman.webp", "book-clipboard-worker.svg", "atmosphere/worker-kneeling-hvac.webp", "book-welder-mobile-v1.webp"]) {
    assert.ok(css.includes('url("/optimized/' + path + '")'));
  }
  assert.match(clipboard, /<svg\b/);
  assert.doesNotMatch(clipboard, /<(?:script|image|foreignObject)\b/i);
});
