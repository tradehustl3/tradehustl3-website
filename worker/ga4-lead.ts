import { classifyGa4FunnelDelivery, sendGa4Event, type Ga4Config, type Ga4Context } from "./ga4-measurement-protocol";
import { isSmokeTestEmail, recordGa4DeliveryOutcome, recordGa4DeliveryResult } from "./resume-builder-base";

export const GA4_LEAD_EVENT = "lead_v2";
export type Ga4LeadOffer = "book_sample" | "top_10_trades" | "newsletter" | "school_program_inquiry";

export function ga4LeadOfferForInterest(interest: string): Ga4LeadOffer {
  if (interest === "Book 7-Page Sample") return "book_sample";
  if (interest === "Top 10 Trades" || interest === "The TRADE HUSTL3 Book") return "top_10_trades";
  if (interest === "School / Workforce Partnership") return "school_program_inquiry";
  return "newsletter";
}

async function leadKey(email: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${GA4_LEAD_EVENT}:${email.trim().toLowerCase()}`));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Counts one lead per person across every offer: the first consented request
 * the server accepted since migration 0016. Call only after the request is
 * stored. The claim is a hash, and neither it nor the email is sent to GA.
 * Never throws: a missing migration or analytics outage only skips the count.
 */
export async function recordAcceptedGa4Lead(
  request: Request,
  env: Ga4Config & { DB: D1Database },
  ctx: Ga4Context,
  lead: { email: string; offer: Ga4LeadOffer; analyticsConsent: unknown },
  fetchImpl?: typeof fetch,
): Promise<void> {
  if (isSmokeTestEmail(lead.email)) return;
  try {
    const delivery = classifyGa4FunnelDelivery(request, lead.analyticsConsent, undefined, env);
    // An opt-out, QA or non-attributable request must not use up the claim.
    if (delivery.outcome !== "sent" || !delivery.identity) return;
    const claim = await env.DB.prepare(
      `INSERT INTO ga4_lead_claims (lead_key, offer, claimed_at) VALUES (?, ?, ?)
       ON CONFLICT(lead_key) DO NOTHING`,
    ).bind(await leadKey(lead.email), lead.offer, new Date().toISOString()).run();
    if ((claim.meta?.changes ?? 0) !== 1) return;

    // At most once: a lost reply is never resent.
    sendGa4Event(delivery.identity, { name: GA4_LEAD_EVENT, params: { content_name: lead.offer } }, {
      config: env, context: ctx, fetchImpl,
      onResult: (result, status) => recordGa4DeliveryResult(env.DB, GA4_LEAD_EVENT, result, status),
    });
    ctx.waitUntil(recordGa4DeliveryOutcome(env.DB, GA4_LEAD_EVENT, delivery.outcome));
  } catch {
    // The visitor's request has already been accepted.
  }
}
