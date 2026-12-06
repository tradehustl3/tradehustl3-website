import { ga4MeasurementProtocolConfigured, type Ga4Config } from "./ga4-measurement-protocol";

export type AnalyticsDeliveryHealth = {
  status: "ok" | "degraded";
  reason: "transport_accepted" | "not_configured" | "no_recent_delivery" | "delivery_failed" | "results_missing" | "monitoring_unavailable";
  windowHours: 24;
  /** HTTP acceptance does not prove ingestion into GA4 reports. */
  reportIngestion: "unverified";
  attempts: number;
  accepted: number;
  rejected: number;
  failed: number;
  missingResults: number;
};

/** Read existing evidence only. A health request never creates test events. */
export async function analyticsDeliveryHealth(db: D1Database, config: Ga4Config, now = Date.now()): Promise<AnalyticsDeliveryHealth> {
  const health: AnalyticsDeliveryHealth = {
    status: "degraded", reason: "not_configured", windowHours: 24, reportIngestion: "unverified",
    attempts: 0, accepted: 0, rejected: 0, failed: 0, missingResults: 0,
  };
  if (!ga4MeasurementProtocolConfigured(config)) return health;
  try {
    const start = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const end = new Date(now).toISOString();
    // The sender times out at 5s. Allow 60s for waitUntil and D1 recording
    // before flagging an eligible send without a corresponding completion.
    const settled = new Date(now - 60_000).toISOString();
    const outcomes = await db.prepare(
      `SELECT COUNT(*) AS attempts,
         SUM(CASE WHEN julianday(occurred_at) < julianday(?) THEN 1 ELSE 0 END) AS settled_attempts
       FROM ga4_delivery_outcomes
       WHERE outcome = 'sent' AND julianday(occurred_at) >= julianday(?) AND julianday(occurred_at) <= julianday(?)`,
    ).bind(settled, start, end).first<{ attempts: number; settled_attempts: number | null }>();
    const results = await db.prepare(
      `SELECT
         SUM(CASE WHEN result = 'accepted' THEN 1 ELSE 0 END) AS accepted,
         SUM(CASE WHEN result = 'rejected' THEN 1 ELSE 0 END) AS rejected,
         SUM(CASE WHEN result = 'failed' THEN 1 ELSE 0 END) AS failed
       FROM ga4_delivery_results
       WHERE julianday(occurred_at) >= julianday(?) AND julianday(occurred_at) <= julianday(?)`,
    ).bind(start, end).first<{ accepted: number | null; rejected: number | null; failed: number | null }>();
    health.attempts = Number(outcomes?.attempts) || 0;
    health.accepted = Number(results?.accepted) || 0;
    health.rejected = Number(results?.rejected) || 0;
    health.failed = Number(results?.failed) || 0;
    health.missingResults = Math.max(0, (Number(outcomes?.settled_attempts) || 0) - health.accepted - health.rejected - health.failed);
    health.reason = health.rejected + health.failed > 0 ? "delivery_failed"
      : health.missingResults > 0 ? "results_missing"
      : health.accepted === 0 ? "no_recent_delivery" : "transport_accepted";
    health.status = health.reason === "transport_accepted" ? "ok" : "degraded";
  } catch {
    // Includes unapplied telemetry migrations and a failing D1 query.
    health.reason = "monitoring_unavailable";
  }
  return health;
}
