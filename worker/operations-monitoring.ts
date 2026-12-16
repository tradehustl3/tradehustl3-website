import { mailConfigured } from "./transactional-email";
import { campaignsConfigured, campaignsMode, type ZohoCampaignsEnv } from "./zoho-campaigns";
import { analyticsDeliveryHealth, type AnalyticsDeliveryHealth } from "./analytics-health";

export type OperationsComponentStatus = "ok" | "degraded" | "unavailable";

export type OperationsHealth = {
  ok: boolean;
  status: "healthy" | "degraded" | "unhealthy";
  timestamp: string;
  components: {
    database: OperationsComponentStatus;
    storage: OperationsComponentStatus;
    email: OperationsComponentStatus;
    aiPrimary: OperationsComponentStatus;
    aiFallback: OperationsComponentStatus;
    stripe: OperationsComponentStatus;
    deliveryQueue: OperationsComponentStatus;
    /**
     * Server-side GA4 funnel delivery. Never critical: analytics must not turn
     * the site unhealthy (503) or gate deploys, but a missing Measurement
     * Protocol secret should be visible instead of silently dropping events.
     * Reports observed delivery health; never the secret value.
     */
    analytics: "ok" | "degraded";
    /**
     * Zoho Campaigns mailing-list sign-ups. Never critical: when it is off,
     * opted-in sign-ups are held in the delivery queue, not lost.
     */
    mailingList: "ok" | "degraded";
  };
  analytics: AnalyticsDeliveryHealth;
  queue?: {
    pending: number;
    deadLetter: number;
    /** Jobs parked until their destination is switched on (Zoho Campaigns sign-ups). */
    held: number;
  };
};

type HealthEnv = ZohoCampaignsEnv & {
  DB: D1Database;
  BOOKS?: R2Bucket;
  ZOHO_SEND_MAIL_TOKEN?: string;
  RESUME_AI_BRIDGE_URL?: string;
  RESUME_AI_BRIDGE_SECRET?: string;
  ANTHROPIC_API_KEY?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_RESUME_WEBHOOK_SECRET?: string;
  GA4_MEASUREMENT_PROTOCOL_API_SECRET?: string;
};

function configured(...values: Array<string | undefined>): boolean {
  return values.every((value) => Boolean(value?.trim()));
}

export async function getOperationsHealth(env: HealthEnv): Promise<OperationsHealth> {
  const analytics = await analyticsDeliveryHealth(env.DB, env);
  const components: OperationsHealth["components"] = {
    database: "unavailable",
    storage: env.BOOKS ? "ok" : "unavailable",
    email: mailConfigured(env) ? "ok" : "unavailable",
    aiPrimary: configured(env.RESUME_AI_BRIDGE_URL, env.RESUME_AI_BRIDGE_SECRET) ? "ok" : "unavailable",
    aiFallback: configured(env.ANTHROPIC_API_KEY) ? "ok" : "degraded",
    stripe: configured(env.STRIPE_SECRET_KEY, env.STRIPE_RESUME_WEBHOOK_SECRET) ? "ok" : "unavailable",
    deliveryQueue: "unavailable",
    analytics: analytics.status,
    mailingList: campaignsMode(env) === "live" && campaignsConfigured(env) ? "ok" : "degraded",
  };

  let pending = 0;
  let deadLetter = 0;
  let held = 0;

  try {
    await env.DB.prepare("SELECT 1 AS healthy").first();
    components.database = "ok";

    try {
      const queue = await env.DB.prepare(
        `SELECT
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
           SUM(CASE WHEN status = 'dead_letter' THEN 1 ELSE 0 END) AS dead_letter,
           SUM(CASE WHEN status = 'held' THEN 1 ELSE 0 END) AS held
         FROM lead_delivery_jobs`,
      ).first<{ pending: number | null; dead_letter: number | null; held?: number | null }>();
      pending = Number(queue?.pending) || 0;
      deadLetter = Number(queue?.dead_letter) || 0;
      held = Number(queue?.held) || 0;
      components.deliveryQueue = deadLetter > 0 ? "degraded" : "ok";
    } catch {
      components.deliveryQueue = "degraded";
    }
  } catch {
    components.database = "unavailable";
  }

  const criticalUnavailable = [
    components.database,
    components.storage,
    components.email,
    components.aiPrimary,
    components.stripe,
  ].some((status) => status === "unavailable");
  const anyDegraded = Object.values(components).some((status) => status === "degraded");

  return {
    ok: !criticalUnavailable,
    status: criticalUnavailable ? "unhealthy" : anyDegraded ? "degraded" : "healthy",
    timestamp: new Date().toISOString(),
    components,
    analytics,
    queue: { pending, deadLetter, held },
  };
}

export function operationalEvent(
  area: "auth_email" | "ai_generation" | "stripe" | "document_storage" | "delivery_queue" | "analytics",
  event: string,
  severity: "info" | "warning" | "error",
  detail: Record<string, string | number | boolean | null> = {},
): Record<string, unknown> {
  return {
    type: "tradehustl3_operational_event",
    area,
    event,
    severity,
    timestamp: new Date().toISOString(),
    ...detail,
  };
}
