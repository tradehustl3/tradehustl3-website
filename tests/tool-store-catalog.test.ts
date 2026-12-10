import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  AMAZON_DISCLOSURE,
  AMAZON_STORE_ID,
  AMAZON_TRACKING_IDS,
  MAX_PICKS_PER_TIER,
  TOOL_PICKS,
  TOOL_STORE_TRADES,
  TOOL_TIERS,
  amazonProductUrl,
  catalogProblems,
  isToolStoreLive,
  isTradeLive,
  liveTrades,
  picksFor,
  type ToolPick,
} from "../app/tools/tool-catalog";

const pick = (overrides: Partial<ToolPick> = {}): ToolPick => ({
  id: "test-pick",
  name: "Test multimeter",
  trades: ["hvac"],
  tier: "earn",
  asin: "B000TEST01",
  why: "A real reason from the field that is long enough to pass the check.",
  whoFor: "Second-year helpers",
  silhouette: "multimeter",
  approvedOn: "2026-12-08",
  lastCheckedOn: "2026-12-08",
  ...overrides,
});

const fullTrade = (trade: "hvac" | "facilities-maintenance"): ToolPick[] =>
  TOOL_TIERS.map((tier) => pick({ id: `${trade}-${tier.id}`, trades: [trade], tier: tier.id }));

test("the shipped catalog passes every rule", () => {
  assert.deepEqual(catalogProblems(TOOL_PICKS), []);
});

test("every Amazon link is a canonical /dp/ URL carrying the store's tracking tag", () => {
  assert.equal(AMAZON_STORE_ID, "tradehustl3-20");
  for (const placement of Object.keys(AMAZON_TRACKING_IDS) as (keyof typeof AMAZON_TRACKING_IDS)[]) {
    const url = new URL(amazonProductUrl("B000TEST01", placement));
    assert.equal(url.origin, "https://www.amazon.com");
    assert.equal(url.pathname, "/dp/B000TEST01");
    assert.match(url.searchParams.get("tag") ?? "", /-20$/);
  }
  assert.throws(() => amazonProductUrl("not-an-asin", "tools_hub"));
});

test("drafts are never shown or counted; a trade goes live only with every tier filled", () => {
  const drafts = fullTrade("hvac").map((entry) => ({ ...entry, approvedOn: null }));
  assert.equal(isTradeLive("hvac", drafts), false);
  assert.equal(picksFor("hvac", "earn", drafts).length, 0);

  const missingElevate = fullTrade("hvac").filter((entry) => entry.tier !== "elevate");
  assert.equal(isTradeLive("hvac", missingElevate), false);
  assert.equal(isToolStoreLive(missingElevate), false);

  const live = fullTrade("hvac");
  assert.equal(isTradeLive("hvac", live), true);
  assert.equal(isTradeLive("facilities-maintenance", live), false);
  assert.deepEqual(liveTrades(live).map((trade) => trade.slug), ["hvac"]);
  assert.equal(isToolStoreLive(live), true);
});

test("catalog rules catch bad picks", () => {
  const problems = (entry: Partial<ToolPick>) => catalogProblems([pick(entry)]);
  assert.ok(problems({ asin: "123" }).some((p) => p.includes("invalid ASIN")));
  assert.ok(problems({ why: "Too short" }).some((p) => p.includes('real "why"')));
  assert.ok(problems({ why: "Only $19.99 and it works great for every single job." }).some((p) => p.includes("no prices")));
  assert.ok(problems({ lastCheckedOn: null }).some((p) => p.includes("lastCheckedOn")));
  assert.ok(problems({ id: "Bad ID" }).some((p) => p.includes("kebab-case")));
  assert.ok(catalogProblems([pick(), pick()]).some((p) => p.includes("duplicate id")));
  const tooMany = Array.from({ length: MAX_PICKS_PER_TIER + 1 }, (_, index) => pick({ id: `earn-${index}` }));
  assert.ok(catalogProblems(tooMany).some((p) => p.includes(`max ${MAX_PICKS_PER_TIER}`)));
  // Drafts may be incomplete while the owner is still deciding.
  assert.deepEqual(problems({ approvedOn: null, lastCheckedOn: null, why: "", whoFor: "" }), []);
});

test("store trades map to real site trade families and have pages", () => {
  assert.deepEqual(TOOL_STORE_TRADES.map((trade) => trade.slug), ["hvac", "facilities-maintenance"]);
  for (const trade of TOOL_STORE_TRADES) {
    readFileSync(`app/tools/${trade.slug}/page.tsx`, "utf8");
  }
});

test("the disclosure uses Amazon's required wording", () => {
  assert.match(AMAZON_DISCLOSURE, /As an Amazon Associate.*earns from qualifying purchases\./);
});

test("affiliate links are marked sponsored and the store is gated everywhere it is linked", () => {
  const store = readFileSync("app/tools/tool-store.tsx", "utf8");
  assert.match(store, /rel="sponsored nofollow noopener noreferrer"/);
  assert.doesNotMatch(store, /amazon\.com/, "links are built only by amazonProductUrl");
  assert.match(store, /index: false/, "unfinished lists are noindex");
  assert.match(readFileSync("app/home-tool-store.tsx", "utf8"), /if \(!isToolStoreLive\(\)\) return null;/);
  assert.match(readFileSync("app/sitemap.ts", "utf8"), /isToolStoreLive\(\)\s*\?/);
  assert.match(readFileSync("app/page.tsx", "utf8"), /isToolStoreLive\(\) \? <Link href=\{toolStorePath\(\)\}>/);
});

test("both starter cards use their exact listings without opening incomplete trade lists", () => {
  const picks = TOOL_PICKS.filter((pick) => pick.approvedOn !== null && pick.tier === "enter");
  const expected = { "malco-mshc": "B07BFQCJLF", "lhknl-rechargeable-headlamp": "B08D66HCXW" };
  for (const [id, asin] of Object.entries(expected)) {
    assert.equal(picks.find((pick) => pick.id === id)?.asin, asin);
    assert.equal(amazonProductUrl(asin, "tools_hub"), `https://www.amazon.com/dp/${asin}?tag=tradehustl3-20`);
  }
  assert.equal(isToolStoreLive(picks), false);
});

test("the featured tools link independently to the book and label paid links", () => {
  const store = readFileSync("app/tools/tool-store.tsx", "utf8");
  assert.match(store, /Paid link · Opens in a new tab/);
  assert.match(store, /href="\/book".*data-location="tools_featured_book"/);
  assert.match(store, /No tool purchase needed/);
});
