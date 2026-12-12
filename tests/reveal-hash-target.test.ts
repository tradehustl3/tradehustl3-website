import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openCollapsedAncestors, samePageHashId } from "../app/reveal-hash-target";

type FakeNode = { tagName: string; open?: boolean; parentElement: FakeNode | null };
const node = (tagName: string, parentElement: FakeNode | null, open?: boolean): FakeNode => ({ tagName, open, parentElement });

test("opens every closed <details> around a folded target", () => {
  const outer = node("DETAILS", node("MAIN", null), false);
  const section = node("SECTION", outer);
  const inner = node("details", section, false);
  const target = node("DIV", inner);
  assert.equal(openCollapsedAncestors(target), 2);
  assert.equal(outer.open, true);
  assert.equal(inner.open, true);
});

test("leaves an already visible target alone", () => {
  const open = node("DETAILS", null, true);
  const target = node("H2", node("SECTION", open));
  assert.equal(openCollapsedAncestors(target), 0);
  assert.equal(open.open, true);
  assert.equal(openCollapsedAncestors(node("H2", node("BODY", null))), 0);
});

test("reads the target id only for links that stay on the current page", () => {
  const home = "https://tradehustl3.com/";
  assert.equal(samePageHashId("#book-preview", home), "book-preview");
  assert.equal(samePageHashId("#lane-title", home), "lane-title");
  assert.equal(samePageHashId("/#resume-start", home), "resume-start");
  assert.equal(samePageHashId("https://tradehustl3.com/#resume-start", home), "resume-start");
  assert.equal(samePageHashId("#resume-start", "https://tradehustl3.com/?trade=hvac"), "resume-start");
  // Leaving the page, or changing its query, is a normal navigation.
  assert.equal(samePageHashId("/#resume-start", "https://tradehustl3.com/?trade=hvac"), null);
  assert.equal(samePageHashId("/book#availability", home), null);
  assert.equal(samePageHashId("https://example.com/#resume-start", home), null);
  assert.equal(samePageHashId("/resume-builder/start", home), null);
  assert.equal(samePageHashId("#", home), null);
  assert.equal(samePageHashId("", home), null);
});

test("the homepage mounts the reveal helper for both layouts", () => {
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /import \{ RevealHashTarget \} from '\.\/reveal-hash-target';/);
  assert.equal((page.match(/<RevealHashTarget \/>/g) ?? []).length, 1);
});
