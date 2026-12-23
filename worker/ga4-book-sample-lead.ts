import { classifyGa4FunnelDelivery, sendGa4Event, type Ga4Config, type Ga4Context } from "./ga4-measurement-protocol";
import { isSmokeTestEmail, recordGa4DeliveryOutcome, recordGa4DeliveryResult } from "./resume-builder-base";

const EVENT = "book_sample_lead_v2";

/**
 * Called only after actual seven-page sample acceptance. One consented GA4
 * claim per normalized subscriber/email for this one offer, across browser
 * sessions and replays. The nullable claim lives on the existing subscriber
 * row; no new email storage and no email, claim ID or content is sent to GA.
 * Delivery and subscription are unchanged even if analytics is unavailable.
 */
export async function recordBookSampleGa4Lead(
  request: Request,
  env: Ga4Config & { DB: D1Database },
  ctx: Ga4Context,
  email: string,
  analyticsConsent: unknown,
  fetchImpl?: typeof fetch,
): Promise<void> {
  if (isSmokeTestEmail(email)) return;
  try {
    const delivery = classifyGa4FunnelDelivery(request, analyticsConsent, undefined, env);
    // An opt-out or a non-attributable request must not consume the consented claim.
    if (delivery.outcome !== "sent" || !delivery.identity) return;
    const claim = await env.DB.prepare(
      `UPDATE subscribers SET book_sample_analytics_claimed_at = CURRENT_TIMESTAMP
       WHERE email = ? AND book_sample_analytics_claimed_at IS NULL`,
    ).bind(email.trim().toLowerCase()).run();
    if ((claim.meta?.changes ?? 0) !== 1) return;

    // A claim is at most once even when an HTTP result is lost; no replay
    // based on ambiguous transport. Actual GA ingestion is a separate gate.
    const event = { name: EVENT, params: { content_name: "book_sample", signup_source: "book_sample" } };
    sendGa4Event(delivery.identity, event, {
      config: env, context: ctx, fetchImpl,
      onResult: (result, status) => recordGa4DeliveryResult(env.DB, EVENT, result, status),
    });
    ctx.waitUntil(recordGa4DeliveryOutcome(env.DB, EVENT, delivery.outcome));
  } catch {
    // Missing additive migration or analytics outage never prevents fulfillment.
  }
}
