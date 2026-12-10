/**
 * TRADE HUSTL3 Tool Store catalog (affiliate links, no inventory).
 *
 * This file is the single source of truth for every tool recommendation on the
 * site: the /tools hub, the per-trade pages, the homepage entry card and the
 * sitemap all read from here, so a pick is added, changed or removed in one place.
 *
 * Rules (do not loosen without the owner's sign-off):
 * - Only Zachary Ellis approves a pick. A pick without `approvedOn` is a draft:
 *   it is never rendered, linked or counted toward a trade going live.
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

export type ToolTier = "enter" | "earn" | "elevate";

export const TOOL_TIERS: readonly { id: ToolTier; label: string; question: string; summary: string }[] = [
  { id: "enter", label: "ENTER", question: "What do I need on day one?", summary: "The starter kit: affordable basics a new helper or apprentice is expected to show up with." },
  { id: "earn", label: "EARN", question: "What makes me better at the job?", summary: "Tools that let you diagnose, test and finish work on your own, the step from helper to technician." },
  { id: "elevate", label: "ELEVATE", question: "What does a pro carry?", summary: "Professional-grade gear for working techs ready to invest in speed, accuracy and their own setup." },
];

export type ToolStoreTradeSlug = "hvac" | "facilities-maintenance";

export type ToolStoreTrade = {
  slug: ToolStoreTradeSlug;
  /** Links the store trade to the site-wide trade family (Resource Center, Find Your Lane). */
  family: TradeFamilySlug;
  name: string;
  pageTitle: string;
  description: string;
  headline: string;
  intro: string;
};

export const TOOL_STORE_TRADES: readonly ToolStoreTrade[] = [
  {
    slug: "hvac",
    family: "hvac-refrigeration",
    name: "HVAC & Refrigeration",
    pageTitle: "HVAC Starter Tool List: Enter, Earn, Elevate | TRADE HUSTL3",
    description: "HVAC tools picked by a working HVAC and facilities tech, from the day-one starter kit to professional gauges, sorted by career stage.",
    headline: "HVAC tools, by career stage.",
    intro: "Picked by a working HVAC and facilities maintenance tech. Start with what you need on day one, then add tools as your skills grow.",
  },
  {
    slug: "facilities-maintenance",
    family: "facilities-property-apartment-maintenance",
    name: "Facilities Maintenance",
    pageTitle: "Maintenance Technician Tool List: Enter, Earn, Elevate | TRADE HUSTL3",
    description: "Facilities and apartment maintenance tools picked by a working maintenance tech, from the starter kit to pro gear, sorted by career stage.",
    headline: "Maintenance tech tools, by career stage.",
    intro: "Maintenance techs touch a little of every trade. These are the tools that earn their spot in the bag, picked by a tech who does the work.",
  },
];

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

export type ToolPick = {
  /** Stable, unique, kebab-case; used in analytics. */
  id: string;
  name: string;
  trades: readonly ToolStoreTradeSlug[];
  tier: ToolTier;
  /** 10-character Amazon product ID from the product page URL (/dp/XXXXXXXXXX). */
  asin: string;
  /** Useful product details, without inventing a personal testimonial. */
  why: string;
  /** Who it is for, e.g. "First-year helpers". */
  whoFor: string;
  silhouette: ToolName;
  /** Exact product photo and its source, kept alongside the recommendation. */
  image?: { src: string; alt: string; width: number; height: number; source: string };
  /** Concise, verified specifications displayed above the product description. */
  features?: readonly string[];
  brand?: string;
  model?: string;
  /** ISO date the owner approved this pick; null keeps it a hidden draft. */
  approvedOn: string | null;
  /** ISO date the product identity and specifications were last checked. */
  lastCheckedOn: string | null;
};

/**
 * The owner approved the Malco MSHC and rechargeable headlamp on 2026-12-09.
 * LHKNL’s product page links to the exact black two-pack ASIN. Its photo is
 * omitted until a usable product photo is cleared for publication.
 * Individual approved picks can appear on the hub before a full trade list is
 * ready; the per-trade indexing and homepage gates still require all tiers.
 */
export const TOOL_PICKS: readonly ToolPick[] = [
  {
    id: "malco-mshc",
    name: "Malco C-RHEX Reversible Hex Driver",
    brand: "Malco",
    model: "MSHC",
    trades: ["hvac", "facilities-maintenance"],
    tier: "enter",
    asin: "B07BFQCJLF",
    why: "Switch between ¼″ and ⁵⁄₁₆″ hex fasteners with one reversible socket. Remove the socket to clear metal shavings from the magnet before the next job.",
    whoFor: "HVAC & facilities maintenance",
    silhouette: "screwdriver",
    features: ["¼″ + ⁵⁄₁₆″", "2″ length", "Cleanable magnet"],
    image: {
      src: "/tools/products/malco-mshc.jpg",
      alt: "Malco MSHC black reversible hex driver with red and yellow size rings",
      width: 500,
      height: 500,
      source: "https://d3501hjdis3g5w.cloudfront.net/images/products/zoom/mshcmalco01jan26.jpg",
    },
    approvedOn: "2026-12-09",
    lastCheckedOn: "2026-12-09",
  },
  {
    id: "lhknl-rechargeable-headlamp",
    name: "LHKNL Rechargeable Headlamps",
    brand: "LHKNL",
    model: "TG-T069",
    trades: ["hvac", "facilities-maintenance"],
    tier: "enter",
    asin: "B08D66HCXW",
    why: "Keep both hands free when working in a dark cabinet or equipment room. A second lamp gives you a spare while the first one charges.",
    whoFor: "HVAC & facilities maintenance",
    silhouette: "headlamp",
    features: ["Black 2-pack", "USB-C rechargeable", "Motion sensor"],
    approvedOn: "2026-12-09",
    lastCheckedOn: "2026-12-10",
  },
];

/** A trade page goes live with at least one approved pick in every tier. */
export const MIN_PICKS_PER_TIER = 1;
/** Three picks per tier at most: budget, Mr. HUSTL3's pick, pro upgrade. */
export const MAX_PICKS_PER_TIER = 3;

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

export function picksFor(trade: ToolStoreTradeSlug, tier: ToolTier, picks: readonly ToolPick[] = TOOL_PICKS): ToolPick[] {
  return approvedPicks(picks).filter((pick) => pick.tier === tier && pick.trades.includes(trade));
}

export function isTradeLive(trade: ToolStoreTradeSlug, picks: readonly ToolPick[] = TOOL_PICKS): boolean {
  return TOOL_TIERS.every((tier) => picksFor(trade, tier.id, picks).length >= MIN_PICKS_PER_TIER);
}

export function liveTrades(picks: readonly ToolPick[] = TOOL_PICKS): ToolStoreTrade[] {
  return TOOL_STORE_TRADES.filter((trade) => isTradeLive(trade.slug, picks));
}

/** The store is public (indexed, in the sitemap, linked from the homepage) once any trade is live. */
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
    if (pick.trades.length === 0) problems.push(`${pick.id}: needs at least one trade`);
    if (pick.name.trim().length === 0) problems.push(`${pick.id}: missing name`);
    if (pick.approvedOn !== null) {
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
