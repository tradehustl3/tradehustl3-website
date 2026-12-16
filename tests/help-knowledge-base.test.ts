import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  AMAZON_HARDCOVER,
  AMAZON_KINDLE,
  AMAZON_PAPERBACK,
  DIRECT_EBOOK,
  GOOGLE_PLAY_EBOOK,
  GOOGLE_PLAY_TEACHERS_EDITION,
  TEACHERS_GUIDE,
} from "../app/book/editions";
import { HELP_CHIP_SET_VERSION, HELP_ENTRIES, HELP_FALLBACK, HELP_QUICK_PICKS, HELP_SUPPORT_EMAIL, HELP_TOPICS, helpEntry } from "../app/help/knowledge-base";
import { helpLinkDestination } from "../app/help/help-analytics";
import { HELP_MATCH_THRESHOLD, HELP_QUERY_MAX_LENGTH, normalizeHelpText, searchHelp } from "../app/help/help-search";
import { buildLlmsTxt } from "../app/help/llms-text";
import { helpFaqStructuredData, jsonForScript } from "../app/help/structured-data";
import { isHelpBotHiddenOn } from "../app/help/visibility";
import { RESUME_BUILDER_PRICE } from "../app/site";
import { isToolStoreLive } from "../app/tools/tool-catalog";

const APP_DIR = new URL("../app/", import.meta.url);

function pageExists(pathname: string): boolean {
  const relative = pathname === "/" ? "" : pathname.replace(/^\//, "");
  return existsSync(new URL(`${relative ? `${relative}/` : ""}page.tsx`, APP_DIR));
}

function allAppSource(dir = APP_DIR.pathname): string {
  let text = "";
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) text += allAppSource(path);
    else if (/\.tsx?$/.test(name)) text += readFileSync(path, "utf8");
  }
  return text;
}

const allLinks = [...HELP_ENTRIES.flatMap((entry) => entry.links), ...HELP_FALLBACK.links];

test("help entries have unique ids, a known topic, a source page and at least one keyword", () => {
  const ids = HELP_ENTRIES.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate help entry id");
  const topics = new Set(HELP_TOPICS.map((topic) => topic.id));
  for (const entry of HELP_ENTRIES) {
    assert.ok(topics.has(entry.topic), `${entry.id} has an unknown topic`);
    assert.ok(entry.question.endsWith("?"), `${entry.id} question should be a question`);
    assert.ok(entry.answer.length > 20, `${entry.id} needs a real answer`);
    assert.ok(entry.keywords.length > 0, `${entry.id} needs keywords`);
    for (const keyword of entry.keywords) assert.equal(keyword, keyword.toLowerCase(), `${entry.id} keyword "${keyword}" must be lowercase`);
    assert.ok(pageExists(entry.source.split("#")[0]), `${entry.id} cites a page that doesn't exist: ${entry.source}`);
  }
  for (const topic of HELP_TOPICS) {
    assert.ok(HELP_ENTRIES.some((entry) => entry.topic === topic.id), `topic ${topic.id} has no entries`);
  }
});

test("every help link goes to a real page, a real anchor, support email or a verified Teacher's Guide listing", () => {
  const source = allAppSource();
  for (const link of allLinks) {
    if (link.href.startsWith("mailto:")) {
      assert.equal(link.href, `mailto:${HELP_SUPPORT_EMAIL}`);
      continue;
    }
    if (/^https?:/.test(link.href)) {
      assert.ok(([TEACHERS_GUIDE.url, GOOGLE_PLAY_TEACHERS_EDITION.url] as string[]).includes(link.href), `unexpected external link ${link.href}`);
      continue;
    }
    const [path, anchor] = link.href.split("#");
    assert.ok(pageExists(path || "/"), `no page for ${link.href}`);
    if (anchor) assert.match(source, new RegExp(`id="${anchor}"`), `no element with id="${anchor}" for ${link.href}`);
  }
  assert.equal(HELP_SUPPORT_EMAIL, "support@tradehustl3.com");
});

test("quick picks all open a real answer", () => {
  assert.ok(HELP_QUICK_PICKS.length >= 4 && HELP_QUICK_PICKS.length <= 6);
  for (const pick of HELP_QUICK_PICKS) assert.ok(helpEntry(pick.entryId), `quick pick ${pick.entryId} has no entry`);
});

test("chip set v1 is the locked six, in order, with stable analytics ids", () => {
  assert.equal(HELP_CHIP_SET_VERSION, "v1");
  assert.deepEqual(
    HELP_QUICK_PICKS.map((chip) => [chip.id, chip.entryId]),
    [
      ["build_resume", "what-is-resume-builder"],
      ["price", "resume-what-you-get"],
      ["trust", "resume-no-made-up-facts"],
      ["book_vs_builder", "book-or-builder"],
      ["new_start", "new-to-the-trades"],
      ["order_help", "contact-support"],
    ],
    "changing the chip set means a new HELP_CHIP_SET_VERSION and an entry in docs/help-bot-chips.md",
  );
  const ids = HELP_QUICK_PICKS.map((chip) => chip.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate chip id");
  for (const chip of HELP_QUICK_PICKS) {
    assert.match(chip.id, /^[a-z][a-z0-9_]*$/, `chip id ${chip.id} must be snake_case`);
    assert.ok(chip.label.length <= 34, `chip label "${chip.label}" is too long for a phone chip`);
  }
  assert.equal(HELP_QUICK_PICKS[1].label, `What does $${RESUME_BUILDER_PRICE} get me?`);
});

test("book-or-builder answer compares both, with every price from its source file", () => {
  const answer = helpEntry("book-or-builder")!.answer;
  for (const edition of [AMAZON_PAPERBACK, AMAZON_HARDCOVER, AMAZON_KINDLE, GOOGLE_PLAY_EBOOK, DIRECT_EBOOK]) {
    assert.ok(answer.includes(`$${edition.price}`), `book-or-builder is missing $${edition.price}`);
  }
  assert.equal(AMAZON_KINDLE.price, DIRECT_EBOOK.price, "answer says the three eBooks cost the same");
  assert.equal(GOOGLE_PLAY_EBOOK.price, DIRECT_EBOOK.price, "answer says the three eBooks cost the same");
  assert.ok(answer.includes(`$${RESUME_BUILDER_PRICE} one time`));
  assert.match(answer, /free sample/);
  assert.match(answer, /preview is free/);
});

test("help link destinations never carry query strings, anchors or addresses", () => {
  assert.equal(helpLinkDestination("/resume-builder/start?utm=x#top"), "/resume-builder/start");
  assert.equal(helpLinkDestination(`mailto:${HELP_SUPPORT_EMAIL}`), "mailto");
  assert.equal(helpLinkDestination("https://www.amazon.com/dp/123"), "external");
  assert.equal(helpLinkDestination("#faq"), "/");
});

test("the Resume Builder price shown to visitors matches what Stripe checkout charges", () => {
  const worker = readFileSync(new URL("../worker/resume-builder-base.ts", import.meta.url), "utf8");
  const cents = Number(worker.match(/const RESUME_PRICE_CENTS = (\d+);/)?.[1]);
  assert.equal(Math.round(Number(RESUME_BUILDER_PRICE) * 100), cents);
  assert.match(helpEntry("resume-price")!.answer, new RegExp(`\\$${RESUME_BUILDER_PRICE.replace(".", "\\.")}`));
});

test("book prices in answers come from editions.ts", () => {
  const formats = helpEntry("book-formats-and-prices")!.answer;
  for (const edition of [AMAZON_PAPERBACK, AMAZON_HARDCOVER, AMAZON_KINDLE, DIRECT_EBOOK, GOOGLE_PLAY_EBOOK]) {
    assert.ok(formats.includes(`$${edition.price}`), `formats answer is missing $${edition.price}`);
  }
  // No price may be typed into the knowledge base by hand.
  const kb = readFileSync(new URL("../app/help/knowledge-base.ts", import.meta.url), "utf8");
  assert.doesNotMatch(kb, /\$\d/, "type prices through the edition and site constants, not as literals");
});

test("the tools answer follows whether the tool store is live", () => {
  const answer = helpEntry("tools")!.answer;
  if (isToolStoreLive()) assert.match(answer, /^Yes/);
  else assert.match(answer, /^Not yet/);
  assert.match(answer, /Amazon/);
});

test("typed questions reach the expected answer", () => {
  const cases: Array<[string, string]> = [
    ["how much is the book", "book-formats-and-prices"],
    ["how much does the resume cost", "resume-price"],
    ["is there a free sample", "book-sample"],
    ["where is my ebook", "ebook-delivery"],
    ["paperback shipping", "print-shipping"],
    ["i teach a class", "schools-and-programs"],
    ["teacher guide", "teachers-guide"],
    ["can I upload my old resume", "resume-upload"],
    ["what trades do you support", "resume-trades"],
    ["hvac resume", "resume-trades"],
    ["delete my data", "data-deletion"],
    ["newsletter", "hustl3-news"],
    ["I didn't get the confirmation email", "confirm-signup"],
    ["who wrote the book", "who-is-behind-it"],
    ["will this get me a job", "resume-no-guarantee"],
    ["what's free", "whats-free"],
    ["How old do I have to be?", "age"],
    // Typed versions of the v1 chips.
    ["Build my resume", "what-is-resume-builder"],
    ["will it invent experience", "resume-no-made-up-facts"],
    ["will it make things up on my resume", "resume-no-made-up-facts"],
    ["book or builder", "book-or-builder"],
    ["which do I need, the book or the resume", "book-or-builder"],
    ["I'm new, where do I start", "new-to-the-trades"],
    ["help with an order", "contact-support"],
  ];
  for (const [query, expected] of cases) {
    assert.equal(searchHelp(query)[0]?.entry.id, expected, `"${query}" should open ${expected}`);
  }
});

test("nonsense, empty and oversized input fall back instead of guessing", () => {
  assert.deepEqual(searchHelp("asdfgh qwerty"), []);
  assert.deepEqual(searchHelp(""), []);
  assert.deepEqual(searchHelp("   ?!  "), []);
  assert.ok(HELP_MATCH_THRESHOLD >= 2);
  assert.equal(normalizeHelpText("x".repeat(HELP_QUERY_MAX_LENGTH + 50)).length, HELP_QUERY_MAX_LENGTH);
  assert.ok(searchHelp("refund").length <= 3);
});

test("FAQPage structured data repeats every visible answer and can't break out of its script tag", () => {
  const data = helpFaqStructuredData();
  assert.equal(data["@type"], "FAQPage");
  assert.equal(data.mainEntity.length, HELP_ENTRIES.length);
  data.mainEntity.forEach((question, index) => {
    assert.equal(question.name, HELP_ENTRIES[index].question);
    assert.equal(question.acceptedAnswer.text, HELP_ENTRIES[index].answer);
  });
  assert.doesNotMatch(jsonForScript({ text: "</script><script>alert(1)</script>" }), /</);
});

test("public/llms.txt is generated from the knowledge base and stays current", () => {
  const onDisk = readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8");
  assert.equal(onDisk, buildLlmsTxt(), "public/llms.txt is out of date: run npm run llms:generate");
  assert.match(onDisk, /^# TRADE HUSTL3\n\n> /);
  assert.doesNotMatch(onDisk, /Preview starts with email verification/);
  for (const entry of HELP_ENTRIES) assert.ok(onDisk.includes(`### ${entry.question}`), `llms.txt is missing ${entry.id}`);
  assert.doesNotMatch(onDisk, /\/resume-builder\/(intake|review)/, "llms.txt cites only public pages");
});

test("the floating helper stays off checkout, builder steps, admin and the Help page itself", () => {
  for (const path of ["/admin/reviews", "/reviews", "/help", "/book/order-confirmed", "/resume-builder/intake", "/resume-builder/review", "/resume-builder/confirm", "/resume-builder/payment-confirmed"]) {
    assert.equal(isHelpBotHiddenOn(path), true, path);
  }
  for (const path of ["/", "/book", "/book/sample", "/resume-builder/start", "/resume-builder/hvac", "/top-10-trades", "/contact", "/helpers"]) {
    assert.equal(isHelpBotHiddenOn(path), false, path);
  }
});

test("phone launcher clears the band the homepage sticky CTA keeps free", () => {
  // CtaAnalytics hides the sticky action button while any visible control sits in
  // the bottom N px of the viewport. The help launcher sits low in the corner on
  // phones, so CtaAnalytics must ignore it, flag when the button shows, and the
  // launcher must then step up above that band.
  const analytics = readFileSync(new URL("../app/cta-analytics.tsx", import.meta.url), "utf8");
  const rules = readFileSync(new URL("../app/mobile-sticky-cta.ts", import.meta.url), "utf8");
  const band = Number(/STICKY_BAND_PX = (\d+);/.exec(rules)?.[1]);
  assert.ok(band > 0, "sticky reserve band found in mobile-sticky-cta.ts");
  assert.match(analytics, /closest\([^)]*\[data-floating-help\]/, "sticky check ignores the floating help launcher");
  assert.match(analytics, /dataset\.mobileSticky = "shown"/, "sticky check flags when the button shows");
  assert.match(analytics, /delete document\.documentElement\.dataset\.mobileSticky/, "flag is cleared when the button hides");

  const bot = readFileSync(new URL("../app/help/help-bot.tsx", import.meta.url), "utf8");
  assert.match(bot, /className=\{styles\.root\} data-floating-help=""/, "launcher root carries data-floating-help");

  const css = readFileSync(new URL("../app/help/help-bot.module.css", import.meta.url), "utf8");
  const phone = css.slice(css.indexOf("@media (max-width: 720px)"));
  const resting = Number(/\n {2}\.root\s*\{[^}]*bottom:\s*(?:calc\()?(\d+)px/.exec(phone)?.[1]);
  assert.ok(resting > 0 && resting <= 24, `launcher rests low in the corner (${resting}px)`);
  const raised = Number(/html\[data-mobile-sticky="shown"\]\) \.root\s*\{[^}]*bottom:\s*(?:calc\()?(\d+)px/.exec(phone)?.[1]);
  assert.ok(raised > band, `launcher bottom offset ${raised}px must exceed the ${band}px sticky band while the button shows`);
});
