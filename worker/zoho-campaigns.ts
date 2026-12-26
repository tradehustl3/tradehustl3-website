/**
 * Zoho Campaigns list sign-ups (replaces the Brevo contact sync and Brevo
 * double opt-in).
 *
 * The website calls Campaigns' `listsubscribe` API. When the destination list
 * has its sign-up confirmation (double opt-in) turned on, Zoho emails the
 * confirmation and adds the contact only after the person confirms, so a
 * mistyped or fake address never reaches the mailing list. The list must be
 * set up that way before ZOHO_CAMPAIGNS_MODE is switched to "live".
 *
 * Modes (ZOHO_CAMPAIGNS_MODE):
 * - unset / "off": nothing is sent to Zoho. Sign-ups are held in the D1
 *   delivery queue (status "held") and released when the mode becomes "live".
 * - "test": only ZOHO_CAMPAIGNS_TEST_EMAIL (default founder@tradehustl3.com)
 *   is sent to Zoho; everyone else stays held.
 * - "live": every opted-in sign-up is sent to Zoho.
 *
 * US data center. The OAuth grant is separate from the CPaaS sending keys.
 * Required scope: ZohoCampaigns.contact.UPDATE (or CREATE-UPDATE / ALL).
 * Customer data never appears in errors or logs (API design standard 9).
 */

export type ZohoCampaignsEnv = {
  ZOHO_CAMPAIGNS_MODE?: string;
  ZOHO_CAMPAIGNS_CLIENT_ID?: string;
  ZOHO_CAMPAIGNS_CLIENT_SECRET?: string;
  ZOHO_CAMPAIGNS_REFRESH_TOKEN?: string;
  ZOHO_CAMPAIGNS_LIST_KEY?: string;
  ZOHO_CAMPAIGNS_TEST_EMAIL?: string;
};

export type CampaignsContact = {
  email: string;
  /** Short machine value such as "website", "book_sample" or "program_inquiry". */
  source: string;
};

export type CampaignsResult = "confirmation_sent" | "subscribed";

const DEFAULT_TEST_EMAIL = "founder@tradehustl3.com";
const TOKEN_URL = "https://accounts.zoho.com/oauth/v2/token";
export const CAMPAIGNS_SUBSCRIBE_URL = "https://campaigns.zoho.com/api/v1.1/json/listsubscribe";
const REQUEST_TIMEOUT_MS = 8_000;
/** Zoho access tokens last one hour; refresh a little early. */
const ACCESS_TOKEN_TTL_MS = 45 * 60_000;

export function campaignsMode(env: ZohoCampaignsEnv): "off" | "test" | "live" {
  const mode = env.ZOHO_CAMPAIGNS_MODE?.trim().toLowerCase();
  return mode === "live" || mode === "test" ? mode : "off";
}

/** True when this address may be sent to Zoho Campaigns right now. */
export function campaignsRoutes(env: ZohoCampaignsEnv, email: string): boolean {
  const mode = campaignsMode(env);
  if (mode === "live") return true;
  if (mode !== "test") return false;
  const testEmail = (env.ZOHO_CAMPAIGNS_TEST_EMAIL?.trim() || DEFAULT_TEST_EMAIL).toLowerCase();
  return email.trim().toLowerCase() === testEmail;
}

export function campaignsConfigured(env: ZohoCampaignsEnv): boolean {
  return Boolean(
    env.ZOHO_CAMPAIGNS_CLIENT_ID?.trim() &&
    env.ZOHO_CAMPAIGNS_CLIENT_SECRET?.trim() &&
    env.ZOHO_CAMPAIGNS_REFRESH_TOKEN?.trim() &&
    env.ZOHO_CAMPAIGNS_LIST_KEY?.trim(),
  );
}

let cachedToken: { grant: string; expires: number; value: Promise<string> } | undefined;

/** Test hook: forget the cached access token. */
export function resetCampaignsTokenCache(): void {
  cachedToken = undefined;
}

async function fetchAccessToken(clientId: string, clientSecret: string, refreshToken: string): Promise<string> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    redirect: "manual",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  });
  if (!response.ok) throw new Error(`Zoho Campaigns authorization failed with status ${response.status}.`);
  const data = await response.json() as { access_token?: unknown };
  if (typeof data.access_token !== "string" || !data.access_token) {
    throw new Error("Zoho Campaigns authorization returned no access token.");
  }
  return data.access_token;
}

function accessToken(clientId: string, clientSecret: string, refreshToken: string, now: number): Promise<string> {
  if (!cachedToken || cachedToken.grant !== refreshToken || cachedToken.expires <= now) {
    const value = fetchAccessToken(clientId, clientSecret, refreshToken);
    cachedToken = { grant: refreshToken, expires: now + ACCESS_TOKEN_TTL_MS, value };
    // A failed refresh must not be reused by the next request.
    value.catch(() => {
      if (cachedToken?.value === value) cachedToken = undefined;
    });
  }
  return cachedToken.value;
}

/** Zoho's numeric result code only; never the message, which can echo the address. */
function safeCode(value: unknown): string {
  const text = String(value ?? "");
  return /^[0-9]{1,6}$/.test(text) ? text : "unknown";
}

/**
 * Subscribe one address to the configured list. Throws on any failure so the
 * caller can queue a retry. Callers must check `campaignsRoutes` first.
 */
export async function subscribeToCampaigns(
  env: ZohoCampaignsEnv,
  contact: CampaignsContact,
  now: number = Date.now(),
): Promise<CampaignsResult> {
  if (!campaignsRoutes(env, contact.email)) throw new Error("Zoho Campaigns routing is off for this address.");
  const clientId = env.ZOHO_CAMPAIGNS_CLIENT_ID?.trim();
  const clientSecret = env.ZOHO_CAMPAIGNS_CLIENT_SECRET?.trim();
  const refreshToken = env.ZOHO_CAMPAIGNS_REFRESH_TOKEN?.trim();
  const listKey = env.ZOHO_CAMPAIGNS_LIST_KEY?.trim();
  if (!clientId || !clientSecret || !refreshToken || !listKey) {
    throw new Error("Zoho Campaigns is not configured.");
  }

  const token = await accessToken(clientId, clientSecret, refreshToken, now);
  const response = await fetch(CAMPAIGNS_SUBSCRIBE_URL, {
    method: "POST",
    redirect: "manual",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      listkey: listKey,
      resfmt: "JSON",
      source: contact.source.replace(/[^a-z0-9_]/gi, "").slice(0, 60) || "website",
      contactinfo: JSON.stringify({ "Contact Email": contact.email }),
    }),
  });

  if (response.status === 401 && cachedToken?.grant === refreshToken) cachedToken = undefined;
  if (!response.ok) throw new Error(`Zoho Campaigns sign-up failed with status ${response.status}.`);

  let result: { code?: unknown; status?: unknown; message?: unknown };
  try {
    result = await response.json() as typeof result;
  } catch {
    throw new Error("Zoho Campaigns sign-up returned an unreadable reply.");
  }
  if (result.status !== "success" || String(result.code) !== "0") {
    // Zoho can report an expired token in a 200 reply; refresh next time.
    if (cachedToken?.grant === refreshToken) cachedToken = undefined;
    throw new Error(`Zoho Campaigns declined the sign-up (code ${safeCode(result.code)}).`);
  }
  const message = typeof result.message === "string" ? result.message.toLowerCase() : "";
  return message.includes("confirm") ? "confirmation_sent" : "subscribed";
}
