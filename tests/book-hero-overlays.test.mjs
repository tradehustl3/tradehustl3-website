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
  assert.match(css, /background-size: cover, auto 57%;/);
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
