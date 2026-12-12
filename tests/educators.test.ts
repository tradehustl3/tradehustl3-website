import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { BOOK_CHAPTERS, BOOK_CHAPTER_COUNT, BOOK_PARTS, bookChapter } from "../app/book/chapters";
import { CURRICULUM_MAP } from "../app/educators/curriculum-map";

const pageExists = (href: string) => {
  const path = href.split("#")[0].split("?")[0].replace(/^\//, "");
  return existsSync(path ? `app/${path}/page.tsx` : "app/page.tsx");
};

test("the book has 21 chapters in 4 parts, numbered in print order", () => {
  assert.equal(BOOK_PARTS.length, 4);
  assert.equal(BOOK_CHAPTER_COUNT, 21);
  assert.deepEqual(BOOK_CHAPTERS.map((chapter) => chapter.number), Array.from({ length: 21 }, (_, index) => index + 1));
  assert.equal(bookChapter("The No-Experience Path").number, 4);
  assert.throws(() => bookChapter("Not a chapter"));
});

test("the /book page reads the shared chapter list instead of its own copy", () => {
  const page = readFileSync("app/book/page.tsx", "utf8");
  assert.match(page, /from "\.\/chapters"/);
  assert.doesNotMatch(page, /"What a Skilled Trade Really Is"/, "chapter titles live only in app/book/chapters.ts");
});

test("the curriculum map covers every chapter in order and links only to live pages", () => {
  assert.equal(CURRICULUM_MAP.length, BOOK_CHAPTER_COUNT);
  assert.deepEqual(CURRICULUM_MAP.map((row) => row.chapter.number), BOOK_CHAPTERS.map((chapter) => chapter.number));
  for (const row of CURRICULUM_MAP) {
    for (const link of row.links) {
      assert.ok(link.href.startsWith("/"), `chapter ${row.chapter.number}: internal links only`);
      assert.ok(pageExists(link.href), `chapter ${row.chapter.number}: ${link.href}`);
    }
  }
  assert.ok(CURRICULUM_MAP.filter((row) => row.links.length > 0).length >= 15, "most chapters have a free page to go with them");
});

test("learning objectives are only ever the book's own, so none are filled in yet", () => {
  // Objectives must be copied from the book's "What You Will Learn" lists by the
  // founder. Update this test when they are supplied.
  for (const row of CURRICULUM_MAP) assert.deepEqual(row.objectives, [], `chapter ${row.chapter.number}`);
});

test("the educator page exists and promises no unreleased features", () => {
  assert.ok(pageExists("/educators"));
  const page = readFileSync("app/educators/page.tsx", "utf8");
  assert.doesNotMatch(page, /class code|cohort|dashboard|progress report|coming soon/i);
});
