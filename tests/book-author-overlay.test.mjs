import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("book author section uses an original, local blueprint overlay with responsive shading", async () => {
  const css = await readFile(new URL("../app/page-shell.css", import.meta.url), "utf8");
  const art = await readFile(new URL("../public/optimized/author-blueprint.svg", import.meta.url), "utf8");
  const author = css.match(/\.book-author\s*\{([^}]+)\}/)?.[1];
  const mobile = css.match(/@media \(max-width: 1000px\)[\s\S]*?\.book-author\s*\{([^}]+)\}/)?.[1];
  assert.ok(author);
  assert.ok(mobile);
  assert.match(author, /background-image:\s*linear-gradient\(90deg/);
  assert.match(author, /url\("\/optimized\/author-blueprint\.svg"\)/);
  assert.match(author, /background-size:\s*cover/);
  assert.match(mobile, /background-image:\s*linear-gradient\(180deg/);
  assert.match(mobile, /url\("\/optimized\/author-blueprint\.svg"\)/);
  assert.match(mobile, /background-size:\s*cover, auto 62%, cover/);
  assert.match(art, /viewBox="0 0 1600 760"/);
  assert.doesNotMatch(art, /<(?:script|image|foreignObject)\b/i);
});
