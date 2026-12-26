import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  AMAZON_ACCOUNT_REVIEW,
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
  reviewPicksFor,
  approvedPicks,
  publishablePicks,
  clearedProductPhoto,
  verifiedAffiliateUrl,
  type ToolPick,
  type ToolStoreTradeSlug,
} from "../app/tools/tool-catalog";
import { homeGuide } from "../app/home-guide";
import { TRADE_CAREER_FAMILIES } from "../app/resume-examples/trade-career-catalog";

const pick = (overrides: Partial<ToolPick> = {}): ToolPick => ({
  id: "test-pick",
  name: "Test multimeter",
  placements: [{ trade: "hvac", tier: "earn" }],
  asin: "B000TEST01",
  why: "A real reason from the field that is long enough to pass the check.",
  whoFor: "Second-year helpers",
  silhouette: "multimeter",
  approvedOn: "2026-12-08",
  lastCheckedOn: "2026-12-08",
  editorialReview: { grade: "G2", score: 85, verifiedOn: "2026-12-08", evidence: "Test fixture only" },
  image: { src: "/tools/products/test.png", alt: "Test product photo", width: 100, height: 100, source: "https://example.com/photo", publicationApprovedOn: "2026-12-08", permissionSource: "Owner-supplied test fixture" },
  ...overrides,
});

const fullTrade = (trade: ToolStoreTradeSlug): ToolPick[] =>
  TOOL_TIERS.map((tier) => pick({ id: `${trade}-${tier.id}`, placements: [{ trade, tier: tier.id }] }));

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

  const missingElevate = fullTrade("hvac").filter((entry) => entry.placements[0].tier !== "elevate");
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
  assert.deepEqual(problems({ approvedOn: null, editorialReview: undefined, lastCheckedOn: null, why: "", whoFor: "" }), []);
});

test("store trades map to real site trade families and have pages", () => {
  assert.deepEqual(TOOL_STORE_TRADES.map((trade) => trade.family).sort(), TRADE_CAREER_FAMILIES.map((family) => family.slug).sort());
  assert.equal(TOOL_STORE_TRADES.length, 14);
  readFileSync("app/tools/[trade]/page.tsx", "utf8");
  readFileSync("app/tools/hvac/page.tsx", "utf8");
  readFileSync("app/tools/facilities-maintenance/page.tsx", "utf8");
});

test("the disclosure uses Amazon's required wording", () => {
  assert.match(AMAZON_DISCLOSURE, /As an Amazon Associate.*earns from qualifying purchases\./);
});

test("affiliate links are sponsored and unfinished trade lists stay gated", () => {
  const store = readFileSync("app/tools/tool-store.tsx", "utf8");
  assert.match(store, /rel="sponsored nofollow noopener noreferrer"/);
  assert.doesNotMatch(store, /amazon\.com/, "links are built only by amazonProductUrl");
  assert.match(store, /index: false/, "unfinished lists are noindex");
  assert.match(readFileSync("app/home-tool-store.tsx", "utf8"), /if \(!isToolStoreLive\(\)\) return null;/);
  assert.match(readFileSync("app/sitemap.ts", "utf8"), /liveTrades\(\)\.map/);
  assert.match(readFileSync("app/page.tsx", "utf8"), /isToolStoreLive\(\) \? <Link href=\{toolStorePath\(\)\}>/);
});

test("the original five selections retain the exact listing and tracking tag", () => {
  const picks = TOOL_PICKS.filter((pick) => pick.featured);
  const expected = { "malco-mshc": "B07BFQCJLF", "lhknl-rechargeable-headlamp": "B08D66HCXW", "klein-32500": "B0015SBILG", "vidar-five-pocket-pouch": "B0C9PZNQHJ", "neotril-microfoam-gloves": "B0BW91YXM4" };
  assert.equal(picks.length, 5);
  for (const [id, asin] of Object.entries(expected)) {
    assert.equal(picks.find((pick) => pick.id === id)?.asin, asin);
    assert.equal(amazonProductUrl(asin, "tools_hub"), `https://www.amazon.com/dp/${asin}?tag=tradehustl3-20`);
  }
  assert.equal(isToolStoreLive(picks), false);
});

test("reviewed placement audit accounts for every trade/stage, including documented gaps", () => {
  const gaps: string[] = [];
  for (const trade of TOOL_STORE_TRADES) for (const tier of TOOL_TIERS) {
    const picks = reviewPicksFor(trade.slug, tier.id);
    if (!picks.length) gaps.push(`${trade.slug}/${tier.id}`);
    assert.ok(picks.length <= MAX_PICKS_PER_TIER, `${trade.slug}/${tier.id} is overcrowded`);
    for (const entry of picks) {
      assert.match(entry.asin, /^[A-Z0-9]{10}$/);
      assert.ok(entry.lastCheckedOn);
      assert.ok(entry.why.length >= 40);
      assert.ok(entry.sources?.length || entry.image?.source || entry.id === "lhknl-rechargeable-headlamp");
      assert.equal(new URL(amazonProductUrl(entry.asin, "tools_trade_page")).searchParams.get("tag"), AMAZON_STORE_ID);
    }
  }
  assert.equal(gaps.length, 12);
  assert.deepEqual(gaps.sort(), ["electrical/elevate", "plumbing/earn", "plumbing/elevate", "construction-carpentry/elevate", "facilities-maintenance/elevate", "welding-fabrication/elevate", "general-labor/elevate", "warehouse-logistics/elevate", "industrial-maintenance/elevate", "roadwork-heavy-equipment/elevate", "roofing-exterior/elevate", "commercial-driving/earn"].sort());
  assert.equal(liveTrades().length, 0, "selection approval does not bypass editorial review");
});

test("all 27 selections and 55 placements are retained; editorial and photo gates independent", () => {
  assert.equal(approvedPicks().length, 27);
  assert.equal(TOOL_PICKS.reduce((sum, entry) => sum + entry.placements.length, 0), 55);
  assert.deepEqual(publishablePicks(), [], "selection approval alone is not editorial verification");
  assert.equal(isToolStoreLive(), false);
  const noPhotos = fullTrade("hvac").map((entry) => ({ ...entry, image: undefined }));
  assert.equal(isTradeLive("hvac", noPhotos), true);
  assert.ok(noPhotos.every((entry) => !clearedProductPhoto(entry)));
  const uncleared = fullTrade("hvac").map((entry) => ({ ...entry, image: { ...entry.image!, publicationApprovedOn: undefined, permissionSource: undefined } }));
  assert.equal(isTradeLive("hvac", uncleared), true);
  assert.ok(uncleared.every((entry) => !clearedProductPhoto(entry)));
  assert.equal(isTradeLive("hvac", fullTrade("hvac")), true);
});

test("foundational tools are not forced into later stages; shared picks stay single records", () => {
  const tape = TOOL_PICKS.find((entry) => entry.id === "stanley-fatmax-25");
  assert.ok(tape);
  assert.ok(reviewPicksFor("construction-carpentry", "enter").includes(tape));
  assert.ok(reviewPicksFor("warehouse-logistics", "enter").includes(tape));
  assert.ok(!reviewPicksFor("warehouse-logistics", "earn").includes(tape));
  assert.equal(tape.proposedGrade, "G2");
  const gradeCounts = TOOL_PICKS.reduce((counts, entry) => {
    assert.ok(entry.proposedGrade);
    counts[entry.proposedGrade] = (counts[entry.proposedGrade] ?? 0) + 1;
    return counts;
  }, {} as Record<string, number>);
  assert.deepEqual(gradeCounts, { G2: 16, G1: 6, G3: 5 });
});

test("the featured tools link independently to the book and label paid links", () => {
  const store = readFileSync("app/tools/tool-store.tsx", "utf8");
  assert.match(store, /Paid link · Opens in a new tab/);
  assert.match(store, /href="\/book".*data-location="tools_featured_book"/);
  assert.match(store, /No tool purchase needed/);
});

test("recorded Malco website permission does not imply affiliate or editorial clearance", () => {
  const malco = TOOL_PICKS.find((entry) => entry.id === "malco-mshc");
  assert.ok(malco);
  const photo = clearedProductPhoto(malco);
  assert.equal(photo?.src, "/tools/products/malco-mshc-official.webp");
  assert.ok(photo && existsSync("public" + photo.src));
  assert.equal(verifiedAffiliateUrl(malco, "homepage"), undefined);
  assert.deepEqual([...new Set(homeGuide().trades.flatMap((trade) => trade.stages.flat().map((entry) => entry.id)))], ["malco-mshc"], "preserve the existing homepage link only");
  assert.deepEqual(liveTrades(), []);
});

test("affiliate URL requires account, site, exact ASIN, editorial and destination evidence", () => {
  const account = { trackingId: AMAZON_STORE_ID, site: "tradehustl3.com", verifiedOn: "2026-12-17", evidence: "Test only" };
  const entry = pick({ affiliateReview: { asin: "B000TEST01", trackingId: AMAZON_STORE_ID, verifiedOn: "2026-12-17", evidence: "Test only" } });
  assert.equal(verifiedAffiliateUrl(entry, "tools_hub", null), undefined);
  assert.equal(verifiedAffiliateUrl(entry, "tools_hub"), amazonProductUrl("B000TEST01", "tools_hub"), "fixture only: account attestation does not grant real destination clearance");
  assert.match(AMAZON_ACCOUNT_REVIEW?.evidence ?? "", /Founder.*attested/);
  assert.ok(TOOL_PICKS.every((real) => !verifiedAffiliateUrl(real, "tools_hub")));
  assert.equal(verifiedAffiliateUrl(entry, "tools_hub", account), amazonProductUrl("B000TEST01", "tools_hub"));
  assert.equal(verifiedAffiliateUrl({ ...entry, image: undefined }, "tools_hub", account), amazonProductUrl("B000TEST01", "tools_hub"));
  assert.equal(verifiedAffiliateUrl({ ...entry, approvedOn: null }, "tools_hub", account), undefined);
  assert.equal(verifiedAffiliateUrl({ ...entry, editorialReview: undefined }, "tools_hub", account), undefined);
  assert.equal(verifiedAffiliateUrl({ ...entry, asin: "B000TEST02" }, "tools_hub", account), undefined);
  assert.equal(verifiedAffiliateUrl(entry, "tools_hub", { ...account, site: "wrong.example" }), undefined);
  assert.equal(verifiedAffiliateUrl(entry, "tools_hub", { ...account, trackingId: "wrong-20" }), undefined);
  assert.equal(verifiedAffiliateUrl(entry, "tools_hub", { ...account, evidence: "" }), undefined);
});
