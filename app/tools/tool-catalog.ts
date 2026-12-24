/**
 * TRADE HUSTL3 Tool Store catalog (affiliate links, no inventory).
 *
 * This file is the single source of truth for every tool recommendation on the
 * site: the /tools hub, the per-trade pages, the homepage entry card and the
 * sitemap all read from here, so a pick is added, changed or removed in one place.
 *
 * Rules (do not loosen without the owner's sign-off):
 * - Only Zachary Ellis approves a pick. A pick without `approvedOn` is a draft:
 *   it is never published or counted toward a trade going live. The explicitly
 *   enabled local/CI review preview can show proposed picks for owner review.
 * - Product descriptions must be supported by the product listing or real field
 *   experience. No invented personal endorsements, prices, ratings or reviews.
 * - No prices anywhere on the site. Amazon prices change and Associates rules
 *   forbid showing stale ones; buttons say "Check price on Amazon".
 * - Use the exact product's photograph when available. Record its source;
 *   never substitute generated product photos or scrape Amazon image assets.
 * - Amazon links go only through `amazonProductUrl`, so every link carries a tag.
 */
import type { TradeFamilySlug } from "../resources/credential-library";
import type { ToolName } from "../tool-silhouettes";
import { TOOL_TRADE_GUIDES, type ToolStoreTradeSlug } from "./trade-tool-guides";
import { ADDITIONAL_TOOL_PICKS } from "./additional-tool-picks";
import photoAuthorizations from "./tool-photo-authorizations.json";
import { PROPOSED_PLACEMENTS } from "./tool-placement-review";
export type { ToolStoreTradeSlug } from "./trade-tool-guides";

export type ToolTier = "enter" | "earn" | "elevate";

export const TOOL_TIERS: readonly { id: ToolTier; label: string; question: string; summary: string }[] = [
  { id: "enter", label: "ENTER", question: "What do I need on day one?", summary: "The starter kit: affordable basics a new helper or apprentice is expected to show up with." },
  { id: "earn", label: "EARN", question: "What makes me better at the job?", summary: "Tools that let you diagnose, test and finish work on your own, the step from helper to technician." },
  { id: "elevate", label: "ELEVATE", question: "What does a pro carry?", summary: "Professional-grade gear for working techs ready to invest in speed, accuracy and their own setup." },
];

export type ToolStoreTrade = {
  slug: ToolStoreTradeSlug;
  /** Links the store trade to the site-wide trade family (Resource Center, Find Your Lane). */
  family: TradeFamilySlug;
  name: string;
  pageTitle: string;
  description: string;
  headline: string;
  intro: string;
  kitTitle: string;
  icon: ToolName;
  focus: string;
  checklist: readonly { name: string; purpose: string }[];
};

export const TOOL_STORE_TRADES: readonly ToolStoreTrade[] = Object.entries(TOOL_TRADE_GUIDES).map(([slug, guide]) => ({
  ...guide,
  slug: slug as ToolStoreTradeSlug,
  pageTitle: `${guide.name} Tools: Enter, Earn, Elevate | TRADE HUSTL3`,
  description: `Plan your ${guide.name.toLowerCase()} tool kit by career stage. Explore starter essentials, working tools, and professional upgrades with TRADE HUSTL3.`,
  headline: `${guide.name} tools, by career stage.`,
}));

/**
 * Amazon Associates tracking IDs, one per placement, so Amazon's reports show
 * which placement actually sells. Every placement uses the store ID until the
 * owner creates the extra IDs in Associates Central (Account settings → Manage
 * tracking IDs); a tag that does not exist in the account loses the sale.
 */
export const AMAZON_STORE_ID = "tradehustl3-20";
export type ToolPlacement = "tools_hub" | "tools_trade_page" | "homepage";
export const AMAZON_TRACKING_IDS: Readonly<Record<ToolPlacement, string>> = {
  tools_hub: AMAZON_STORE_ID,
  tools_trade_page: AMAZON_STORE_ID,
  homepage: AMAZON_STORE_ID,
};

/** Amazon's required wording, with the legal entity named. Shown on every page that carries affiliate links. */
export const AMAZON_DISCLOSURE = "As an Amazon Associate, TRADE HUSTL3 LLC earns from qualifying purchases.";

export type ToolGrade = "G1" | "G2" | "G3";
export const TOOL_GRADE_LABELS: Record<ToolGrade, string> = {
  G1: "G1 · Starter-grade", G2: "G2 · Trade-grade", G3: "G3 · Professional-grade",
};
export type ToolPick = {
  /** Stable, unique, kebab-case; used in analytics. */
  id: string;
  name: string;
  /** A shared product can serve different stages in different trades. */
  placements: readonly { trade: ToolStoreTradeSlug; tier: ToolTier }[];
  /** 10-character Amazon product ID from the product page URL (/dp/XXXXXXXXXX). */
  asin: string;
  /** Useful product details, without inventing a personal testimonial. */
  why: string;
  /** Who it is for, e.g. "First-year helpers". */
  whoFor: string;
  silhouette: ToolName;
  /** Exact product photo and its source, kept alongside the recommendation. */
  image?: { src: string; alt: string; width: number; height: number; source: string; publicationApprovedOn?: string; permissionSource?: string };
  /** Concise, verified specifications displayed above the product description. */
  features?: readonly string[];
  brand?: string;
  model?: string;
  featured?: boolean;
  /** Product identity/specification sources; prices and availability are not cached. */
  sources?: readonly string[];
  proposedGrade?: ToolGrade;
  gradeRationale?: string;
  /** Separate from career stage; never treat a provisional grade as verified. */
  editorialReview?: { grade: ToolGrade; score: number; evidence: string; verifiedOn: string; };
  /** Retailer variant and exact tagged destination independently checked in the account. */
  affiliateReview?: { asin: string; trackingId: string; verifiedOn: string; evidence: string; };
  /** ISO date the owner approved this pick; null keeps it a hidden draft. */
  approvedOn: string | null;
  /** ISO date the product identity and specifications were last checked. */
  lastCheckedOn: string | null;
};

/**
 * The owner approved the Malco MSHC and rechargeable headlamp on 2026-12-09.
 * LHKNL’s product page links to the exact black two-pack ASIN. Its photo is
 * omitted until a usable product photo is cleared for publication.
 * The owner approved all 27 product selections on 2026-12-11. A product photo
 * still requires separate publication clearance. Editorial verification, photo
 * rights and retailer attribution are independent publication gates.
 */
const ORIGINAL_TOOL_PICKS: readonly ToolPick[] = [
  {
    id: "malco-mshc",
    name: "Malco C-RHEX Reversible Hex Driver",
    brand: "Malco",
    model: "MSHC",
    placements: [{ trade: "hvac", tier: "enter" }, { trade: "facilities-maintenance", tier: "enter" }],
    featured: true,
    asin: "B07BFQCJLF",
    why: "Switch between ¼″ and ⁵⁄₁₆″ hex fasteners with one reversible socket. Remove the socket to clear metal shavings from the magnet before the next job.",
    whoFor: "HVAC & facilities maintenance",
    silhouette: "screwdriver",
    features: ["¼″ + ⁵⁄₁₆″", "2″ length", "Cleanable magnet"],
    image: {
      src: "/tools/products/malco-mshc-official.webp",
      alt: "Malco MSHC black reversible hex driver with red and yellow size rings",
      width: 600,
      height: 600,
      source: "https://www.malcotools.com/product/c-rhex-dual-sided-magnetic-hex-drivers/",
      publicationApprovedOn: "2026-12-14",
      permissionSource: "Recorded in home-product-photos.json: Malco marketing, website card; Malco_MSHC_CAT1.png supplied through MSHC Media Stack.",
    },
    approvedOn: "2026-12-09",
    lastCheckedOn: "2026-12-09",
  },
  {
    id: "lhknl-rechargeable-headlamp",
    name: "LHKNL Rechargeable Headlamps",
    brand: "LHKNL",
    model: "TG-T069",
    placements: [{ trade: "hvac", tier: "enter" }, { trade: "facilities-maintenance", tier: "enter" }, { trade: "electrical", tier: "enter" }, { trade: "commercial-driving", tier: "enter" }, { trade: "automotive-diesel", tier: "enter" }],
    featured: true,
    asin: "B08D66HCXW",
    why: "Keep both hands free when working in a dark cabinet or equipment room. A second lamp gives you a spare while the first one charges.",
    whoFor: "HVAC & facilities maintenance",
    silhouette: "headlamp",
    features: ["Black 2-pack", "USB-C rechargeable", "Motion sensor"],
    approvedOn: "2026-12-09",
    lastCheckedOn: "2026-12-10",
  },
  ...ADDITIONAL_TOOL_PICKS,
];

/** Reviewed placements are kept separate from historical selection records. */
export const TOOL_PICKS: readonly ToolPick[] = ORIGINAL_TOOL_PICKS.map((pick) => {
  const proposal = PROPOSED_PLACEMENTS[pick.id];
  const archived = (photoAuthorizations.assets as Record<string, {src: string; source: string; width: number; height: number; sha256: string} | undefined>)[pick.asin];
  // This fixed authorization snapshot covers only these exact archived files.
  // The regression test binds each approved path to its recorded SHA-256.
  const image = pick.image ?? (archived ? {
    src: archived.src, source: archived.source, width: archived.width, height: archived.height,
    alt: pick.name, publicationApprovedOn: photoAuthorizations.date,
    permissionSource: photoAuthorizations.evidence + " " + photoAuthorizations.scope,
  } : undefined);
  return proposal ? { ...pick, image, placements: proposal.placements, proposedGrade: proposal.grade, gradeRationale: proposal.rationale } : { ...pick, image };
});

/** A trade page goes live with an editorially verified product in every tier. */
export const MIN_PICKS_PER_TIER = 1;
/** The owner selected five starter essentials; keep each stage focused. */
export const MAX_PICKS_PER_TIER = 5;

const ASIN_PATTERN = /^[A-Z0-9]{10}$/;
const TAG_PATTERN = /^[a-z0-9-]+-20$/;

export function isValidAsin(asin: string): boolean {
  return ASIN_PATTERN.test(asin);
}

/** Builds the only Amazon link format the site uses: canonical /dp/ URL plus the placement's tracking tag. */
export function amazonProductUrl(asin: string, placement: ToolPlacement): string {
  if (!isValidAsin(asin)) throw new Error(`Invalid ASIN: ${asin}`);
  const tag = AMAZON_TRACKING_IDS[placement];
  if (!TAG_PATTERN.test(tag)) throw new Error(`Invalid Amazon tracking ID for ${placement}: ${tag}`);
  return `https://www.amazon.com/dp/${asin}?tag=${encodeURIComponent(tag)}`;
}

export function approvedPicks(picks: readonly ToolPick[] = TOOL_PICKS): ToolPick[] {
  return picks.filter((pick) => pick.approvedOn !== null);
}

/** Preserve the already-live homepage photo and placement scope. Catalog-only
 * owner photo authorization does not grant additional homepage affiliate links. */
export function homepageApprovedPicks(): ToolPick[] {
  return approvedPicks(ORIGINAL_TOOL_PICKS);
}

/** Owner selection, editorial quality, photo rights and affiliate attribution are separate gates. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export function hasEditorialClearance(pick: ToolPick): boolean {
  const review = pick.editorialReview;
  return Boolean(pick.approvedOn && review && Object.hasOwn(TOOL_GRADE_LABELS, review.grade)
    && Number.isFinite(review.score) && review.score >= 80 && review.score <= 100
    && ISO_DATE.test(review.verifiedOn) && review.evidence.trim());
}
export function clearedProductPhoto(pick: ToolPick): ToolPick["image"] {
  const image = pick.image;
  return image?.publicationApprovedOn && ISO_DATE.test(image.publicationApprovedOn)
    && image.permissionSource?.trim() && image.source.trim() && image.alt.trim()
    && image.width > 0 && image.height > 0 ? image : undefined;
}
export function publishablePicks(picks: readonly ToolPick[] = TOOL_PICKS): ToolPick[] {
  return picks.filter(hasEditorialClearance);
}

/** Account and site's eligibility must be documented before changing null.
 * The existing tag is not proof that an account is approved or commissions accrue.
 */
export type AffiliateAccountReview = { trackingId: string; site: string; verifiedOn: string; evidence: string };
export const AMAZON_ACCOUNT_REVIEW: AffiliateAccountReview | null = {
  trackingId: AMAZON_STORE_ID, site: "tradehustl3.com", verifiedOn: "2026-12-18",
  evidence: "Founder Zachary Ellis attested the tracking ID is active and tradehustl3.com is registered. Account status is founder-confirmed; Associates Central screenshot not independently inspected.",
};
export function verifiedAffiliateUrl(pick: ToolPick, placement: ToolPlacement, account: AffiliateAccountReview | null = AMAZON_ACCOUNT_REVIEW): string | undefined {
  const review = pick.affiliateReview;
  const tag = AMAZON_TRACKING_IDS[placement];
  if (!hasEditorialClearance(pick) || !account || !review
    || account.site !== "tradehustl3.com" || account.trackingId !== tag || review.trackingId !== tag
    || !ISO_DATE.test(account.verifiedOn) || !account.evidence.trim()
    || !ISO_DATE.test(review.verifiedOn) || !review.evidence.trim()
    || review.asin !== pick.asin || !isValidAsin(review.asin)) return undefined;
  return amazonProductUrl(pick.asin, placement);
}

export function picksFor(trade: ToolStoreTradeSlug, tier: ToolTier, picks: readonly ToolPick[] = TOOL_PICKS): ToolPick[] {
  return approvedPicks(picks).filter((pick) => pick.placements.some((placement) => placement.trade === trade && placement.tier === tier));
}

/** Only the local/CI review server supplies this flag; it never approves a product. */
export function toolCatalogReviewEnabled(): boolean {
  return process.env.TH3_TOOL_CATALOG_REVIEW === "1";
}

export function reviewPicksFor(trade: ToolStoreTradeSlug, tier: ToolTier, picks: readonly ToolPick[] = TOOL_PICKS): ToolPick[] {
  return picks.filter((pick) => pick.placements.some((placement) => placement.trade === trade && placement.tier === tier));
}

export function isTradeLive(trade: ToolStoreTradeSlug, picks: readonly ToolPick[] = TOOL_PICKS): boolean {
  return TOOL_TIERS.every((tier) => picksFor(trade, tier.id, publishablePicks(picks)).length >= MIN_PICKS_PER_TIER);
}

export function liveTrades(picks: readonly ToolPick[] = TOOL_PICKS): ToolStoreTrade[] {
  return TOOL_STORE_TRADES.filter((trade) => isTradeLive(trade.slug, picks));
}

/** Complete trade catalogs qualify for homepage promotion once any trade is live; the editorial /tools hub is indexed independently. */
export function isToolStoreLive(picks: readonly ToolPick[] = TOOL_PICKS): boolean {
  return liveTrades(picks).length > 0;
}

export function toolStoreTrade(slug: ToolStoreTradeSlug): ToolStoreTrade {
  const trade = TOOL_STORE_TRADES.find((entry) => entry.slug === slug);
  if (!trade) throw new Error(`Unknown tool store trade: ${slug}`);
  return trade;
}

export function toolStorePath(slug?: ToolStoreTradeSlug): string {
  return slug ? `/tools/${slug}` : "/tools";
}

/** Returns every problem with the catalog; the test suite requires an empty list. */
export function catalogProblems(picks: readonly ToolPick[] = TOOL_PICKS): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  for (const pick of picks) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(pick.id)) problems.push(`${pick.id}: id must be kebab-case`);
    if (ids.has(pick.id)) problems.push(`${pick.id}: duplicate id`);
    ids.add(pick.id);
    if (!isValidAsin(pick.asin)) problems.push(`${pick.id}: invalid ASIN "${pick.asin}"`);
    if (pick.placements.length === 0) problems.push(`${pick.id}: needs at least one trade`);
    const assignments = new Set<string>();
    for (const placement of pick.placements) {
      if (!TOOL_STORE_TRADES.some((trade) => trade.slug === placement.trade)) problems.push(`${pick.id}: unknown trade ${placement.trade}`);
      if (!TOOL_TIERS.some((tier) => tier.id === placement.tier)) problems.push(`${pick.id}: unknown tier ${placement.tier}`);
      const assignment = `${placement.trade}/${placement.tier}`;
      if (assignments.has(assignment)) problems.push(`${pick.id}: duplicate placement ${assignment}`);
      assignments.add(assignment);
    }
    if (pick.name.trim().length === 0) problems.push(`${pick.id}: missing name`);
    if (pick.image?.publicationApprovedOn && (!isoDate.test(pick.image.publicationApprovedOn) || !pick.image.permissionSource)) problems.push(`${pick.id}: cleared photos need a valid approval date and permission source`);
    if (pick.approvedOn !== null) {
      if (pick.editorialReview && !hasEditorialClearance(pick)) problems.push(`${pick.id}: invalid editorial clearance`);
      if (!isoDate.test(pick.approvedOn)) problems.push(`${pick.id}: approvedOn must be YYYY-MM-DD`);
      if (pick.lastCheckedOn === null || !isoDate.test(pick.lastCheckedOn)) problems.push(`${pick.id}: approved picks need lastCheckedOn (YYYY-MM-DD)`);
      if (pick.why.trim().length < 40) problems.push(`${pick.id}: approved picks need a real "why" (40+ characters)`);
      if (pick.whoFor.trim().length === 0) problems.push(`${pick.id}: approved picks need "whoFor"`);
      if (/\$\s?\d/.test(`${pick.why} ${pick.whoFor} ${pick.name}`)) problems.push(`${pick.id}: no prices in copy`);
    }
  }
  for (const trade of TOOL_STORE_TRADES) {
    for (const tier of TOOL_TIERS) {
      const count = picksFor(trade.slug, tier.id, picks).length;
      if (count > MAX_PICKS_PER_TIER) problems.push(`${trade.slug}/${tier.id}: ${count} picks, max ${MAX_PICKS_PER_TIER}`);
    }
  }
  return problems;
}
