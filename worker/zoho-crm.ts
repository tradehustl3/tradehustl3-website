/**
 * Website -> Zoho CRM sync.
 *
 * What is sent:
 * - Leads: website sign-ups that opted in to marketing, and book program
 *   (school / workforce) inquiries. Matched by email, so a repeat sign-up
 *   never creates a second Lead and never overwrites a name already in CRM.
 * - Purchases: Resume Builder packages and eBook orders, on the first
 *   confirmed payment only. The buyer becomes (or is matched to) a Contact
 *   by email and one "Closed Won" Deal is added for the order.
 *
 * How: events are written to the D1 delivery queue at the moment they happen
 * (one insert, no vendor call on the customer's request) and delivered by the
 * 5-minute cron with backoff, dead-lettering and an operations alert
 * (worker/delivery-queue.ts). Nothing is queued unless the sync is turned on.
 *
 * Turning it on (Cloudflare Worker secrets / vars, never in code):
 *   ZOHO_CRM_SYNC_MODE      "live" to enable; anything else keeps it off
 *   ZOHO_CRM_CLIENT_ID      Zoho API console self-client / server client
 *   ZOHO_CRM_CLIENT_SECRET
 *   ZOHO_CRM_REFRESH_TOKEN  scopes: ZohoCRM.modules.leads.ALL,
 *                           ZohoCRM.modules.contacts.ALL, ZohoCRM.modules.deals.CREATE
 *   ZOHO_CRM_ACCOUNTS_URL   optional, default https://accounts.zoho.com
 *   ZOHO_CRM_API_DOMAIN     optional, default https://www.zohoapis.com
 *
 * Privacy: payloads hold only what CRM needs (email, name given by the
 * person, organization, product, amount). Logs carry Zoho's error code and
 * HTTP status only, never names, emails or Zoho's reply text.
 */

import { enqueueDeliveryJob } from "./delivery-queue";

export type ZohoCrmEnv = {
  ZOHO_CRM_SYNC_MODE?: string;
  ZOHO_CRM_CLIENT_ID?: string;
  ZOHO_CRM_CLIENT_SECRET?: string;
  ZOHO_CRM_REFRESH_TOKEN?: string;
  ZOHO_CRM_ACCOUNTS_URL?: string;
  ZOHO_CRM_API_DOMAIN?: string;
};

export type CrmLeadEvent = {
  type: "lead";
  source: "website_signup" | "program_inquiry";
  email: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  title?: string;
  description?: string;
};

export type CrmPurchaseEvent = {
  type: "purchase";
  product: "resume_builder" | "ebook";
  email: string;
  fullName?: string;
  /** Our order reference, recorded on the Deal so it can be traced back. */
  orderRef: string;
  amountCents: number;
  currency: string;
};

export type CrmEvent = CrmLeadEvent | CrmPurchaseEvent;

const ZOHO_REGIONS = "com|eu|in|com\\.au|jp|com\\.cn|sa|ca|uk";
const ACCOUNTS_HOST = new RegExp(`^accounts\\.zoho\\.(?:${ZOHO_REGIONS})$`);
const API_HOST = new RegExp(`^www\\.zohoapis\\.(?:${ZOHO_REGIONS})$`);
const API_VERSION = "v8";
const TIMEOUT_MS = 10_000;

const PRODUCT_NAMES: Record<CrmPurchaseEvent["product"], string> = {
  resume_builder: "TRADE HUSTL3 Resume Builder package",
  ebook: "TRADE HUSTL3 eBook",
};

type Settings = { clientId: string; clientSecret: string; refreshToken: string; accountsUrl: string; apiDomain: string };

/**
 * Valid settings, or null. Hosts are pinned to Zoho's own domains so a
 * mistyped setting can never send the refresh token anywhere else.
 */
export function zohoCrmSettings(env: ZohoCrmEnv): Settings | null {
  if (env.ZOHO_CRM_SYNC_MODE?.trim() !== "live") return null;
  const clientId = env.ZOHO_CRM_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.ZOHO_CRM_CLIENT_SECRET?.trim() ?? "";
  const refreshToken = env.ZOHO_CRM_REFRESH_TOKEN?.trim() ?? "";
  if (!clientId || !clientSecret || !refreshToken) return null;
  const accountsUrl = pinnedOrigin(env.ZOHO_CRM_ACCOUNTS_URL, "https://accounts.zoho.com", ACCOUNTS_HOST);
  const apiDomain = pinnedOrigin(env.ZOHO_CRM_API_DOMAIN, "https://www.zohoapis.com", API_HOST);
  if (!accountsUrl || !apiDomain) return null;
  return { clientId, clientSecret, refreshToken, accountsUrl, apiDomain };
}

function pinnedOrigin(value: string | undefined, fallback: string, host: RegExp): string | null {
  try {
    const url = new URL(value?.trim() || fallback);
    return url.protocol === "https:" && host.test(url.hostname) ? url.origin : null;
  } catch {
    return null;
  }
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Split a person's own full name into first and last; never invents one. */
export function splitName(fullName: string | undefined): { firstName: string; lastName: string } {
  const parts = clean(fullName, 120).split(" ").filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: "", lastName: parts[0] };
  return { firstName: parts.slice(0, -1).join(" ").slice(0, 40), lastName: parts[parts.length - 1].slice(0, 80) };
}

async function sha256Hex(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Queue one CRM event. Never throws and never calls Zoho; returns false when
 * the sync is off or the queue is unavailable. Leads are keyed by email (one
 * pending job per person); purchases by order (one Deal per order).
 */
export async function queueCrmSync(db: D1Database | undefined, env: ZohoCrmEnv, event: CrmEvent): Promise<boolean> {
  try {
    if (!zohoCrmSettings(env)) return false;
    const email = clean(event.email, 254).toLowerCase();
    if (!email.includes("@")) return false;
    const key = event.type === "lead"
      ? `lead:${await sha256Hex(email)}`
      : `purchase:${event.product}:${clean(event.orderRef, 120)}`;
    return await enqueueDeliveryJob(db, {
      jobId: `zoho_crm_sync:${key}`,
      email,
      kind: "zoho_crm_sync",
      payload: { ...event, email },
      error: "queued",
      delaySeconds: 0,
    });
  } catch {
    return false;
  }
}

export class ZohoCrmError extends Error {
  constructor(step: string, readonly status: number | null, readonly code: string | null) {
    super(`Zoho CRM ${step} failed${status !== null ? ` with status ${status}` : ""}${code ? ` (${code})` : ""}.`);
    this.name = "ZohoCrmError";
  }
}

let cachedToken: { key: string; token: string; expiresAt: number } | null = null;

/** Test hook: forget the cached access token. */
export function resetZohoCrmTokenCache(): void {
  cachedToken = null;
}

async function accessToken(settings: Settings, fetchImpl: typeof fetch): Promise<string> {
  const key = await sha256Hex(`${settings.accountsUrl}|${settings.clientId}|${settings.refreshToken}`);
  if (cachedToken && cachedToken.key === key && cachedToken.expiresAt > Date.now()) return cachedToken.token;
  const body = new URLSearchParams({
    refresh_token: settings.refreshToken,
    client_id: settings.clientId,
    client_secret: settings.clientSecret,
    grant_type: "refresh_token",
  });
  let response: Response;
  try {
    response = await fetchImpl(`${settings.accountsUrl}/oauth/v2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "manual",
    });
  } catch {
    throw new ZohoCrmError("token refresh", null, null);
  }
  const payload = await response.json().catch(() => ({})) as { access_token?: unknown; expires_in?: unknown; error?: unknown };
  if (!response.ok || typeof payload.access_token !== "string" || !payload.access_token) {
    throw new ZohoCrmError("token refresh", response.status, safeCode(payload.error));
  }
  const lifetime = typeof payload.expires_in === "number" && payload.expires_in > 120 ? payload.expires_in : 3600;
  cachedToken = { key, token: payload.access_token, expiresAt: Date.now() + (lifetime - 60) * 1000 };
  return payload.access_token;
}

function safeCode(value: unknown): string | null {
  return typeof value === "string" && /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(value) ? value : null;
}

type ZohoRecordResult = { code?: unknown; status?: unknown; details?: { id?: unknown } };

async function zohoRequest(
  settings: Settings,
  token: string,
  fetchImpl: typeof fetch,
  step: string,
  path: string,
  init: { method: "GET" | "POST" | "PUT"; body?: unknown },
): Promise<{ status: number; json: Record<string, unknown> | null }> {
  let response: Response;
  try {
    response = await fetchImpl(`${settings.apiDomain}/crm/${API_VERSION}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "manual",
    });
  } catch {
    throw new ZohoCrmError(step, null, null);
  }
  if (response.status === 204) return { status: 204, json: null };
  const json = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (response.status === 401) cachedToken = null;
  if (!response.ok) throw new ZohoCrmError(step, response.status, safeCode(json?.code));
  return { status: response.status, json };
}

function recordId(step: string, status: number, json: Record<string, unknown> | null): string {
  const first = Array.isArray(json?.data) ? json.data[0] as ZohoRecordResult : null;
  if (first?.status !== "success" || typeof first.details?.id !== "string") {
    throw new ZohoCrmError(step, status, safeCode(first?.code));
  }
  return first.details.id;
}

/** Existing record ID for this email in a module, or null. */
async function findByEmail(settings: Settings, token: string, fetchImpl: typeof fetch, module: "Leads" | "Contacts", email: string): Promise<string | null> {
  const { json } = await zohoRequest(settings, token, fetchImpl, `${module} search`, `/${module}/search?email=${encodeURIComponent(email)}&fields=id`, { method: "GET" });
  const first = Array.isArray(json?.data) ? json.data[0] as { id?: unknown } : null;
  return typeof first?.id === "string" ? first.id : null;
}

async function syncLead(settings: Settings, token: string, fetchImpl: typeof fetch, event: CrmLeadEvent): Promise<void> {
  const email = clean(event.email, 254).toLowerCase();
  const company = clean(event.company, 200);
  const title = clean(event.title, 100);
  const description = clean(event.description, 2000);
  const existing = await findByEmail(settings, token, fetchImpl, "Leads", email);
  if (existing) {
    // Never overwrite what is already in CRM with a placeholder; only fill
    // details the person just gave us.
    const update: Record<string, unknown> = { id: existing };
    if (company) update.Company = company;
    if (title) update.Designation = title;
    if (description) update.Description = description;
    if (Object.keys(update).length === 1) return;
    const result = await zohoRequest(settings, token, fetchImpl, "Leads update", "/Leads", { method: "PUT", body: { data: [update] } });
    recordId("Leads update", result.status, result.json);
    return;
  }
  const firstName = clean(event.firstName, 40);
  // Last_Name is mandatory in Zoho. With no name given, the email address is
  // used as the record label: it is the person's own data, not an invented name.
  const lastName = clean(event.lastName, 80) || email;
  const record: Record<string, unknown> = { Last_Name: lastName, Email: email };
  if (firstName) record.First_Name = firstName;
  if (company) record.Company = company;
  if (title) record.Designation = title;
  if (description) record.Description = description;
  const result = await zohoRequest(settings, token, fetchImpl, "Leads create", "/Leads", { method: "POST", body: { data: [record] } });
  recordId("Leads create", result.status, result.json);
}

async function syncPurchase(settings: Settings, token: string, fetchImpl: typeof fetch, event: CrmPurchaseEvent, today: string): Promise<void> {
  const email = clean(event.email, 254).toLowerCase();
  let contactId = await findByEmail(settings, token, fetchImpl, "Contacts", email);
  if (!contactId) {
    const { firstName, lastName } = splitName(event.fullName);
    const record: Record<string, unknown> = { Last_Name: lastName || email, Email: email };
    if (firstName) record.First_Name = firstName;
    const created = await zohoRequest(settings, token, fetchImpl, "Contacts create", "/Contacts", { method: "POST", body: { data: [record] } });
    contactId = recordId("Contacts create", created.status, created.json);
  }
  const amount = Math.round(event.amountCents) / 100;
  const deal = {
    Deal_Name: PRODUCT_NAMES[event.product],
    Stage: "Closed Won",
    Amount: amount,
    Closing_Date: today,
    Contact_Name: { id: contactId },
    Description: `Website order ${clean(event.orderRef, 120)} (${clean(event.currency, 3).toUpperCase()} ${amount.toFixed(2)}).`,
  };
  const result = await zohoRequest(settings, token, fetchImpl, "Deals create", "/Deals", { method: "POST", body: { data: [deal] } });
  recordId("Deals create", result.status, result.json);
}

/** Deliver one queued CRM event. Throws ZohoCrmError so the queue retries. */
export async function performCrmSync(
  env: ZohoCrmEnv,
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<void> {
  const settings = zohoCrmSettings(env);
  if (!settings) throw new ZohoCrmError("sync (not configured)", null, null);
  const token = await accessToken(settings, fetchImpl);
  if (payload.type === "lead") {
    await syncLead(settings, token, fetchImpl, payload as unknown as CrmLeadEvent);
    return;
  }
  if (payload.type === "purchase" && (payload.product === "resume_builder" || payload.product === "ebook")) {
    await syncPurchase(settings, token, fetchImpl, payload as unknown as CrmPurchaseEvent, now.toISOString().slice(0, 10));
    return;
  }
  throw new ZohoCrmError("sync (unknown event)", null, null);
}
