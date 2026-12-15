/**
 * Trade preselection for the guided Resume Builder intake.
 *
 * Each trade family has its own page (for example `/resume-builder/hvac`) whose
 * buttons open the *existing* intake with that trade already chosen
 * (`/resume-builder/intake?trade=<slug>`). There is no second intake system.
 * Older `/?trade=<slug>` links redirect to the trade's page. A short-lived
 * `localStorage` note bridges the magic-link email round trip, where the query
 * string cannot survive.
 *
 * The trade names below must stay byte-for-byte identical to `TRADE_TRACKS`
 * (and therefore `ALLOWED_TRADES` in `worker/resume-builder.ts`).
 */

import { type TradeTrack, isTradeTrack } from "./trade-content";

/**
 * Accepted `?trade=` values -> canonical trade track. Multiple slugs can map to
 * one track (for example `electrician` and `electrical`) so inbound links from
 * different landing pages and campaigns all resolve.
 */
export const TRADE_SLUGS = {
  hvac: "HVAC & Refrigeration",
  "hvac-refrigeration": "HVAC & Refrigeration",
  electrician: "Electrical",
  electrical: "Electrical",
  plumbing: "Plumbing",
  plumber: "Plumbing",
  "construction-carpentry": "Construction & Carpentry",
  construction: "Construction & Carpentry",
  carpentry: "Construction & Carpentry",
  "facilities-maintenance": "Facilities Maintenance",
  "maintenance-technician": "Facilities Maintenance",
  "welding-fabrication": "Welding & Fabrication",
  welding: "Welding & Fabrication",
  "general-labor": "General Labor / Trade Helper",
  "commercial-driving-transportation": "Commercial Driving & Transportation",
  "cdl-driver": "Commercial Driving & Transportation",
  transportation: "Commercial Driving & Transportation",
  "school-bus-driver": "Commercial Driving & Transportation",
  "public-transit-bus-driver": "Commercial Driving & Transportation",
  chauffeur: "Commercial Driving & Transportation",
  "dump-truck-driver": "Commercial Driving & Transportation",
  "local-delivery-driver": "Commercial Driving & Transportation",
  "warehouse-logistics-material-handling": "Warehouse, Logistics & Material Handling",
  warehouse: "Warehouse, Logistics & Material Handling",
  "industrial-warehouse-maintenance": "Industrial & Warehouse Maintenance",
  "industrial-maintenance": "Industrial & Warehouse Maintenance",
  "warehouse-maintenance": "Industrial & Warehouse Maintenance",
  "landscaping-grounds-maintenance": "Landscaping & Grounds Maintenance",
  landscaping: "Landscaping & Grounds Maintenance",
  "grounds-maintenance": "Landscaping & Grounds Maintenance",
  "roadwork-paving-concrete-heavy-equipment": "Roadwork, Paving, Concrete & Heavy Equipment",
  paving: "Roadwork, Paving, Concrete & Heavy Equipment",
  "heavy-equipment": "Roadwork, Paving, Concrete & Heavy Equipment",
  "heavy-equipment-operator": "Roadwork, Paving, Concrete & Heavy Equipment",
  "roofing-exterior-trades": "Roofing & Exterior Trades",
  roofing: "Roofing & Exterior Trades",
  "automotive-diesel-fleet-maintenance": "Automotive, Diesel & Fleet Maintenance",
  "diesel-mechanic": "Automotive, Diesel & Fleet Maintenance",
  "fleet-maintenance": "Automotive, Diesel & Fleet Maintenance",
} as const satisfies Record<string, TradeTrack>;

export type TradeSlug = keyof typeof TRADE_SLUGS;

/** Canonical slug per track, used whenever we build an outbound Resume Builder URL. */
export const CANONICAL_TRADE_SLUG: Record<TradeTrack, string> = {
  "HVAC & Refrigeration": "hvac",
  Electrical: "electrician",
  Plumbing: "plumbing",
  "Construction & Carpentry": "construction-carpentry",
  "Facilities Maintenance": "facilities-maintenance",
  "Welding & Fabrication": "welding-fabrication",
  "General Labor / Trade Helper": "general-labor",
  "Commercial Driving & Transportation": "commercial-driving-transportation",
  "Warehouse, Logistics & Material Handling": "warehouse-logistics-material-handling",
  "Industrial & Warehouse Maintenance": "industrial-warehouse-maintenance",
  "Landscaping & Grounds Maintenance": "landscaping-grounds-maintenance",
  "Roadwork, Paving, Concrete & Heavy Equipment": "roadwork-paving-concrete-heavy-equipment",
  "Roofing & Exterior Trades": "roofing-exterior-trades",
  "Automotive, Diesel & Fleet Maintenance": "automotive-diesel-fleet-maintenance",
};

export function tradeTrackFromSlug(slug: string | null | undefined): TradeTrack | null {
  if (!slug) return null;
  const key = slug.trim().toLowerCase();
  return (TRADE_SLUGS as Record<string, TradeTrack>)[key] ?? null;
}

/** Resolve a raw `?trade=` value, accepting either a slug or the exact track name. */
export function resolveTradeParam(value: string | null | undefined): TradeTrack | null {
  if (!value) return null;
  const raw = value.trim();
  if (isTradeTrack(raw)) return raw;
  return tradeTrackFromSlug(raw);
}

export function slugForTradeTrack(track: TradeTrack): string {
  return CANONICAL_TRADE_SLUG[track];
}

/** Trade pages whose address is not the canonical intake slug. */
const TRADE_PAGE_SLUG: Partial<Record<TradeTrack, string>> = {
  "Roadwork, Paving, Concrete & Heavy Equipment": "heavy-equipment-operator",
};

/** The trade's own page. Every builder track has one, and it covers that trade only. */
export function tradePageHref(track: TradeTrack): string {
  return `/resume-builder/${TRADE_PAGE_SLUG[track] ?? slugForTradeTrack(track)}`;
}

/**
 * The Resume Builder's own start page (sample, price, steps and the "Pick your
 * trade and start" button). Links from guides, resources and policy pages use it
 * when no trade is known: "/#resume-start" opens a folded section in the middle
 * of the book-first homepage instead. Trade pages use intakeWizardHref.
 */
export const BUILDER_START_HREF = "/resume-builder/start";

/** Guided intake with the trade already chosen: the target of every trade-page button. */
export function intakeWizardHref(track: TradeTrack): string {
  return `/resume-builder/intake?trade=${slugForTradeTrack(track)}`;
}

// --- magic-link bridge -------------------------------------------------------
// The confirmation link opens from the user's inbox, so the `?trade=` query
// string is gone by the time they return. A short TTL keeps a stale trade from
// a previous visit out of a brand-new resume; an explicit `?trade=` always wins.

const TRADE_MEMORY_KEY = "tradehustl3_intake_trade";
const TRADE_MEMORY_TTL_MS = 1000 * 60 * 60 * 2;

export function rememberIntakeTrade(track: TradeTrack): void {
  try {
    window.localStorage.setItem(TRADE_MEMORY_KEY, JSON.stringify({ track, ts: Date.now() }));
  } catch {
    // Storage disabled — preselection falls back to the query string.
  }
}

export function recallIntakeTrade(): TradeTrack | null {
  try {
    const raw = window.localStorage.getItem(TRADE_MEMORY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { track?: unknown; ts?: unknown };
    if (typeof parsed.track !== "string" || typeof parsed.ts !== "number") return null;
    if (Date.now() - parsed.ts > TRADE_MEMORY_TTL_MS) {
      clearIntakeTrade();
      return null;
    }
    return isTradeTrack(parsed.track) ? parsed.track : null;
  } catch {
    return null;
  }
}

export function clearIntakeTrade(): void {
  try {
    window.localStorage.removeItem(TRADE_MEMORY_KEY);
  } catch {
    // ignore
  }
}
