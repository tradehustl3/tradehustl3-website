/**
 * Server-side GA4 delivery for Resume Builder funnel milestones.
 *
 * Why this exists: gtag.js is intentionally never loaded on the private
 * Resume Builder pages (intake, review, confirm, payment-confirmed), and the
 * homepage start event races the afterInteractive gtag bootstrap. Browser
 * `gtag("event", ...)` calls on those pages were therefore silently dropped,
 * so GA4 never saw the funnel even though first-party telemetry did.
 *
 * Funnel events are now forwarded from the Worker with the GA4 Measurement
 * Protocol. No third-party script runs on private pages, the visitor's
 * existing `_ga` / `_ga_<stream>` first-party cookies stitch the event to the
 * same GA user and session, and delivery is not affected by ad blockers.
 *
 * Privacy rules (fail closed):
 * - Nothing is sent without the API secret configured.
 * - Nothing is sent unless the browser reported optional-tracking consent
 *   AND the request does not carry a Global Privacy Control signal.
 * - Only allowlisted event names and parameters leave the Worker. No email,
 *   name, resume ID, resume content, or free-form client values are sent.
 */

import { GA4_QA_COOKIE } from "../app/ga4-qa-session";
import { SITE_URL } from "../app/site";

export type Ga4Context = { waitUntil(promise: Promise<unknown>): void };

export type Ga4Config = {
  GA4_MEASUREMENT_ID?: string;
  /** Measurement Protocol API secret (GA Admin → Data streams → Measurement Protocol). Unset disables delivery. */
  GA4_MEASUREMENT_PROTOCOL_API_SECRET?: string;
};

/** Must match the browser tag in app/google-analytics.tsx. */
export const DEFAULT_GA4_MEASUREMENT_ID = "G-PHLN0C7BWF";

const MP_ENDPOINT = "https://www.google-analytics.com/mp/collect";
const MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;
const CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const SESSION_ID_PATTERN = /^\d{6,20}$/;

export const RESUME_GA4_ITEM = {
  item_id: "trade_hustl3_resume_builder",
  item_name: "TRADE HUSTL3 Resume Builder",
  price: 9.99,
  quantity: 1,
} as const;

/** Funnel milestones GA4 may receive. `purchase` is only ever sent from the verified Stripe webhook. */
export const GA4_FUNNEL_EVENTS: ReadonlySet<string> = new Set([
  "resume_builder_start",
  "resume_start_v2",
  "sign_up",
  "resume_intake_started",
  "resume_intake_complete",
  "resume_preview_generated",
  "begin_checkout",
]);

const CAMPAIGN_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export type Ga4Identity = { clientId: string; sessionId: string | null };

type Ga4ParamValue = string | number | ReadonlyArray<Record<string, string | number>>;
type Ga4Event = { name: string; params: Record<string, Ga4ParamValue> };

function setting(config: Ga4Config | undefined, key: keyof Ga4Config): string {
  const fromEnv = config?.[key];
  const value = typeof fromEnv === "string" && fromEnv.trim()
    ? fromEnv
    : typeof process !== "undefined" ? process.env?.[key] : undefined;
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Whether server-side GA4 delivery can run at all. Uses the same resolution as
 * sendGa4Event so /api/health reports exactly what the sender will do.
 * Returns only a boolean: the secret value never leaves this module.
 */
export function ga4MeasurementProtocolConfigured(config?: Ga4Config): boolean {
  return setting(config, "GA4_MEASUREMENT_PROTOCOL_API_SECRET").length > 0;
}

export function ga4MeasurementId(config?: Ga4Config): string {
  const configured = setting(config, "GA4_MEASUREMENT_ID");
  return MEASUREMENT_ID_PATTERN.test(configured) ? configured : DEFAULT_GA4_MEASUREMENT_ID;
}

function readCookie(request: Request, name: string): string {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return "";
    }
  }
  return "";
}

/** `_ga=GA1.1.1234567890.1700000000` → `1234567890.1700000000`. */
export function parseGaClientId(cookie: string): string | null {
  const parts = cookie.split(".");
  if (parts.length < 4 || !/^GA\d$/.test(parts[0])) return null;
  const clientId = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  return /^\d+\.\d+$/.test(clientId) ? clientId : null;
}

/**
 * Stream session cookie, both formats:
 * `GS1.1.1700000000.3.1.1700000500.0.0.0` and `GS2.1.s1700000000$o3$g1$t1700000500$j0$l0$h0`.
 */
export function parseGaSessionId(cookie: string): string | null {
  if (cookie.startsWith("GS1.")) {
    const sessionId = cookie.split(".")[2] ?? "";
    return SESSION_ID_PATTERN.test(sessionId) ? sessionId : null;
  }
  if (cookie.startsWith("GS2.")) {
    const body = cookie.split(".").slice(2).join(".");
    const token = body.split("$").find((part) => part.startsWith("s")) ?? "";
    const sessionId = token.slice(1);
    return SESSION_ID_PATTERN.test(sessionId) ? sessionId : null;
  }
  return null;
}

/**
 * Prefer the visitor's real GA identity so server events join their existing
 * GA session; fall back to the first-party anonymous ID (already random, no PII).
 */
export function ga4IdentityFromRequest(request: Request, fallbackClientId: unknown, config?: Ga4Config): Ga4Identity | null {
  const streamSuffix = ga4MeasurementId(config).slice(2);
  const cookieClientId = parseGaClientId(readCookie(request, "_ga"));
  const fallback = typeof fallbackClientId === "string" ? fallbackClientId.trim() : "";
  const clientId = cookieClientId || (CLIENT_ID_PATTERN.test(fallback) ? fallback : "");
  if (!clientId) return null;
  return { clientId, sessionId: parseGaSessionId(readCookie(request, `_ga_${streamSuffix}`)) };
}

/**
 * Why a GA4-eligible funnel event was or was not forwarded. Only these fixed
 * labels are ever stored: no identifiers, cookie values or request data.
 */
export const GA4_DELIVERY_OUTCOMES = ["sent", "no_consent", "no_ga_cookie", "no_ga_session", "not_configured"] as const;
export type Ga4DeliveryOutcome = (typeof GA4_DELIVERY_OUTCOMES)[number];

/**
 * Single decision point for forwarding a browser funnel event. Mirrors the
 * rules recordFunnelEvent has applied since Oct 23 2026: consent, then an
 * identity, then a GA session (so the event joins a real GA session instead of
 * opening a "(not set)" one), then the API secret. `identity` is returned only
 * when the outcome is "sent".
 */
export function classifyGa4FunnelDelivery(
  request: Request,
  reportedConsent: unknown,
  fallbackClientId: unknown,
  config?: Ga4Config,
): { outcome: Ga4DeliveryOutcome; identity: Ga4Identity | null } {
  if (!ga4ConsentGranted(request, reportedConsent)) return { outcome: "no_consent", identity: null };
  const identity = ga4IdentityFromRequest(request, fallbackClientId, config);
  if (!identity?.sessionId) {
    // Split the dominant failure: no GA cookies at all (tag blocked, bot, or a
    // visit that never loaded a public page) vs GA client cookie without a live session.
    const hasGaClient = parseGaClientId(readCookie(request, "_ga")) !== null;
    return { outcome: hasGaClient ? "no_ga_session" : "no_ga_cookie", identity: null };
  }
  if (!ga4MeasurementProtocolConfigured(config)) return { outcome: "not_configured", identity: null };
  return { outcome: "sent", identity };
}

function isProductionRequest(request: Request): boolean {
  try {
    return new URL(request.url).hostname === new URL(SITE_URL).hostname;
  } catch {
    return false;
  }
}

/** Browser-requested QA is an untrusted analytics marker, never proof of a test account. */
export function hasBrowserQaMarker(request: Request): boolean {
  return readCookie(request, GA4_QA_COOKIE) === "1";
}

/**
 * The browser's opt-out lives in localStorage, so the client reports it. GPC, the
 * QA marker cookie and the production host are enforced server-side too.
 */
export function ga4ConsentGranted(request: Request, reportedConsent: unknown): boolean {
  return reportedConsent === true
    && request.headers.get("Sec-GPC")?.trim() !== "1"
    && isProductionRequest(request)
    && !hasBrowserQaMarker(request);
}

export function ga4CampaignParams(metadata: unknown): Record<string, string> {
  const params: Record<string, string> = {};
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return params;
  for (const key of CAMPAIGN_KEYS) {
    const value = (metadata as Record<string, unknown>)[key];
    if (typeof value === "string" && value.trim()) params[key] = value.trim().slice(0, 100);
  }
  return params;
}

export function ga4FunnelEvent(eventName: string, extra: Record<string, string> = {}): Ga4Event | null {
  if (!GA4_FUNNEL_EVENTS.has(eventName)) return null;
  const params: Record<string, Ga4ParamValue> = { product: "resume_builder", ...extra };
  if (eventName === "sign_up" && params.method !== "code") params.method = "magic_link";
  if (eventName === "begin_checkout") {
    params.currency = "USD";
    params.value = RESUME_GA4_ITEM.price;
    params.items = [{ ...RESUME_GA4_ITEM }];
  }
  // D1 retains historical names; analytics now labels entry views and completed logins truthfully.
  const name = eventName === "resume_builder_start" ? "resume_entry_view"
    : eventName === "sign_up" ? "login" : eventName;
  return { name, params };
}

/** Only the server’s atomic first verified login may emit this metric. Not public-funnel allowlisted. */
export function ga4VerifiedRegistrationEvent(method: "code" | "magic_link"): Ga4Event {
  return { name: "account_registered", params: { product: "resume_builder", method } };
}

export function ga4PurchaseEvent(transactionId: string, amountCents: number): Ga4Event {
  const value = Math.round(amountCents) / 100;
  return {
    name: "purchase",
    params: {
      product: "resume_builder",
      transaction_id: transactionId,
      currency: "USD",
      value,
      items: [{ ...RESUME_GA4_ITEM, price: value }],
    },
  };
}

/**
 * What happened when the Worker actually called Google, recorded after the
 * request finishes (the "sent" outcome above is only the decision to send).
 * - accepted: Google's endpoint answered 2xx. The Measurement Protocol answers
 *   2xx even when it discards an event (for example a wrong API secret or a
 *   measurement ID from another stream), so accepted events missing from GA4
 *   point at the secret / measurement ID, not at the Worker.
 * - rejected: Google answered with a non-2xx status (kept as a number only).
 * - failed: the request never completed (network error, timeout, redirect).
 */
export const GA4_DELIVERY_RESULTS = ["accepted", "rejected", "failed"] as const;
export type Ga4DeliveryResult = (typeof GA4_DELIVERY_RESULTS)[number];

export type Ga4DeliveryResultHandler = (result: Ga4DeliveryResult, httpStatus: number | null) => Promise<void> | void;

/**
 * Best-effort delivery: never joined to the customer response and never
 * throws. Logs carry no identifiers, URLs, secrets, or response bodies.
 * `onResult` is called once with the real delivery result; it runs inside the
 * same waitUntil promise and its errors are swallowed.
 */
export function sendGa4Event(
  identity: Ga4Identity,
  event: Ga4Event,
  options: { context?: Ga4Context; config?: Ga4Config; fetchImpl?: typeof fetch; onResult?: Ga4DeliveryResultHandler } = {},
): boolean {
  try {
    const apiSecret = setting(options.config, "GA4_MEASUREMENT_PROTOCOL_API_SECRET");
    if (!apiSecret) {
      // Without the secret every funnel event (and purchase) silently never reaches GA4,
      // which leaves A04/A08 blind. Say so in the Worker logs; the name is not a secret.
      console.warn("GA4 Measurement Protocol disabled: GA4_MEASUREMENT_PROTOCOL_API_SECRET is not set", event.name);
      return false;
    }
    if (!CLIENT_ID_PATTERN.test(identity.clientId)) return false;

    const params: Record<string, Ga4ParamValue> = { ...event.params, engagement_time_msec: 1 };
    if (identity.sessionId && SESSION_ID_PATTERN.test(identity.sessionId)) params.session_id = identity.sessionId;

    const url = `${MP_ENDPOINT}?measurement_id=${encodeURIComponent(ga4MeasurementId(options.config))}&api_secret=${encodeURIComponent(apiSecret)}`;
    const send = options.fetchImpl ?? fetch;
    const delivery = (async () => {
      let result: Ga4DeliveryResult = "failed";
      let httpStatus: number | null = null;
      try {
        const response = await send(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ client_id: identity.clientId, events: [{ name: event.name, params }] }),
          signal: AbortSignal.timeout(5_000),
          // workerd rejects redirect "error"; "manual" keeps redirects unfollowed and a 3xx is not ok.
          redirect: "manual",
        });
        httpStatus = response.status;
        result = response.ok ? "accepted" : "rejected";
        if (!response.ok) console.warn("GA4 Measurement Protocol rejected event", event.name, response.status);
        await response.body?.cancel();
      } catch {
        console.warn("GA4 Measurement Protocol delivery failed", event.name);
      }
      if (options.onResult) {
        try {
          await options.onResult(result, httpStatus);
        } catch {
          console.warn("GA4 Measurement Protocol delivery result not recorded", event.name);
        }
      }
    })();
    // Workers may cancel outbound work once the response is returned.
    if (options.context) options.context.waitUntil(delivery);
    else void delivery;
    return true;
  } catch {
    console.warn("GA4 Measurement Protocol scheduling failed");
    return false;
  }
}

/** Stripe metadata keys that carry consented GA identity from checkout to the verified webhook. */
export const GA4_STRIPE_METADATA = {
  clientId: "ga_client_id",
  sessionId: "ga_session_id",
} as const;

export function ga4IdentityFromStripeMetadata(metadata: Record<string, unknown> | null | undefined): Ga4Identity | null {
  const clientId = metadata?.[GA4_STRIPE_METADATA.clientId];
  if (typeof clientId !== "string" || !CLIENT_ID_PATTERN.test(clientId)) return null;
  const sessionId = metadata?.[GA4_STRIPE_METADATA.sessionId];
  return {
    clientId,
    sessionId: typeof sessionId === "string" && SESSION_ID_PATTERN.test(sessionId) ? sessionId : null,
  };
}
