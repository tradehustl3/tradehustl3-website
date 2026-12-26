import { LANE_FINDER_PATH } from "../app/start-here/paths";
import { encodeLaneAnswers, LANE_QUESTIONS, parseLaneAnswers, unansweredQuestions } from "../app/start-here/lane-finder/lane-finder-data";
import { alertExhaustedJob, sendTransactional, testAgents, type MailEnv } from "./transactional-email";
/** Cloudflare Worker entry point for the TRADE HUSTL3 website. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import freeSampleDataUrl from "./assets/trade-hustl3-free-sample.pdf?inline";
import bookSampleDataUrl from "./assets/trade-hustl3-seven-page-book-sample.pdf?inline";
import { runAutomaticCoverLetters } from "./cover-letter";
import { handleResumeBuilderRoute, ResumeBuilderEnv, runResumeBuilderRetention, runReviewRequestEmails } from "./resume-builder-monitored";
import { handleEbookStripeRoute, runEbookLaunchDelivery, EbookStripeEnv, EBOOK_RELEASE_AT } from "./ebook-stripe";
import { getOperationsHealth, operationalEvent } from "./operations-monitoring";
import { reportRequestFailure } from "./request-telemetry";
import { allowsSameOriginFraming, frameHeaders, withFrameAncestors } from "./frame-policy";
import { CONTENT_SECURITY_POLICY } from "./content-security-policy";
import { malformedUrlTarget } from "./malformed-url";
import { withPublicAssetCache } from "./public-asset-cache";
import { handleProgramInquiry } from "./book-program-inquiry";
import { HELP_CHAT_ROUTE, handleHelpChat, type HelpChatEnv } from "./help-chat";
import { INTERVIEW_COACH_ROUTE, handleInterviewCoach, type InterviewCoachEnv } from "./interview-coach";
import { PROGRAM_INQUIRY_ROUTE } from "../app/book/program-inquiry-options";
import { BOOK_SAMPLE_OPEN_LABEL, BOOK_SAMPLE_READER_PATH } from "../app/book/sample-links";
import { bookSenderEmail, resumeSenderEmail } from "./sender-addresses";
import { deliveryError, enqueueDeliveryJob, runDeliveryRetries, type DeliveryJob, type DeliveryJobKind } from "./delivery-queue";
import { deliverResumeRecovery } from "./resume-recovery";
import { performQueuedResumePurchaseEmail } from "./resume-purchase-email";
import { runResumeFileAudit } from "./resume-file-audit";
import { resolveRequestId, resolveVersionedAlias, withApiContract } from "./api-contract";
import { consumeRateLimit } from "./rate-limit";
import { recordBookSampleGa4Lead } from "./ga4-book-sample-lead";
import { ga4LeadOfferForInterest, recordAcceptedGa4Lead } from "./ga4-lead";
import { performCrmSync, queueCrmSync, splitName, type ZohoCrmEnv } from "./zoho-crm";

interface Env extends MailEnv, ResumeBuilderEnv, EbookStripeEnv, ZohoCrmEnv, HelpChatEnv, InterviewCoachEnv {
  ASSETS: Fetcher;
  DB: D1Database;
  BOOKS?: R2Bucket;
  ZOHO_SEND_MAIL_TOKEN?: string;
  BREVO_API_KEY?: string;
  BREVO_LIST_ID?: string;
  BREVO_SAMPLE_SENDER_EMAIL?: string;
  /** Overrides book@tradehustl3.com for book emails (sample, eBook, program inquiries). */
  BREVO_BOOK_SENDER_EMAIL?: string;
  /** Brevo double opt-in template ID (template tagged `optin`, containing
   * `{{ doubleoptin }}`). When set, website signups join the subscriber list
   * only after the person confirms by email. Unset keeps direct list adds. */
  BREVO_DOI_TEMPLATE_ID?: string;
  /** Dedicated HMAC secret for guide sample links. */
  SAMPLE_TOKEN_SECRET?: string;
  /** Verifies previously issued book-sample PDF links. */
  BOOK_SAMPLE_TOKEN_SECRET?: string;
  /** One-time unreferenced resume-file count or approved cleanup; see worker/resume-file-audit.ts. */
  RESUME_FILE_AUDIT?: string;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const allowedInterests = new Set([
  "Top 10 Trades",
  "Book 7-Page Sample",
  "The TRADE HUSTL3 Book",
  "Resume Builder",
  "HUSTL3 PRO",
  "Jobsite Gear",
  "School / Workforce Partnership",
  "General TRADE HUSTL3 Updates",
]);

/** Per-funnel value persisted to D1 `subscribers.source` and sent to Brevo as
 * SIGNUP_SOURCE. Only the two dedicated free-resource funnels get a specific
 * source; everything else keeps the historical "website". */
function signupSourceForInterest(interest: string): string {
  if (interest === "Book 7-Page Sample") return "book_sample";
  if (interest === "Top 10 Trades" || interest === "The TRADE HUSTL3 Book") return "top_10_trades";
  return "website";
}

const FREE_SAMPLE_PUBLIC_PATH = "/trade-hustl3-free-sample.pdf";
const FREE_SAMPLE_ROUTE = "/api/free-sample";
const SAMPLE_COOKIE_NAME = "tradehustl3_sample_access";
// Preserve access from previously issued book-sample PDF links and cookies.
const BOOK_SAMPLE_ROUTE = "/api/book-sample";
const BOOK_SAMPLE_COOKIE_NAME = "tradehustl3_book_sample_access";
const BOOK_SAMPLE_PAGE = "/book/sample";
const SITE_URL = "https://tradehustl3.com";
const encoder = new TextEncoder();

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function withSecurityHeaders(response: Response, pathname = ""): Response {
  const headers = new Headers(response.headers);
  const frameable = allowsSameOriginFraming(pathname);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", frameHeaders(frameable).xFrameOptions);
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(self)");
  headers.set("Strict-Transport-Security", "max-age=31536000");
  headers.set("Content-Security-Policy", withFrameAncestors(CONTENT_SECURITY_POLICY, frameable));
  if (pathname === "/resume-builder/confirm" || pathname === LANE_FINDER_PATH || pathname === LANE_FINDER_PATH + "/") {
    headers.set("Cache-Control", "no-store");
    headers.set("Referrer-Policy", "no-referrer");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function trackingValue(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 160) : "";
}

function requestIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP")?.trim() || "unknown";
}

async function sha256Hex(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function checkRateLimit(env: Env, bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  return consumeRateLimit(env.DB, bucket, limit, windowSeconds);
}

async function readJsonBody(request: Request, maxBytes: number): Promise<Record<string, unknown> | null> {
  const declaredLength = Number(request.headers.get("Content-Length") || "0");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    if (!text) return null;
    const value = JSON.parse(text) as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function cookieValue(request: Request, name: string): string {
  const cookies = request.headers.get("Cookie")?.split(";") ?? [];
  for (const cookie of cookies) {
    const [key, ...parts] = cookie.trim().split("=");
    if (key === name) return decodeURIComponent(parts.join("="));
  }
  return "";
}

function toBase64Url(value: ArrayBuffer): string {
  const bytes = new Uint8Array(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function sampleSigningKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function createSampleToken(email: string, secret: string): Promise<string> {
  const emailDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(email)));
  const fingerprint = Array.from(emailDigest.slice(0, 12), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const expires = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
  const payload = `${expires}.${fingerprint}`;
  const signature = await crypto.subtle.sign("HMAC", await sampleSigningKey(secret), encoder.encode(payload));
  return `${payload}.${toBase64Url(signature)}`;
}

async function isValidSampleToken(token: string, secret: string): Promise<boolean> {
  const [expiresValue, fingerprint, signatureValue, ...rest] = token.split(".");
  const expires = Number(expiresValue);
  if (rest.length || !Number.isSafeInteger(expires) || expires < Math.floor(Date.now() / 1000) || !/^[a-f0-9]{24}$/.test(fingerprint) || !signatureValue) return false;

  try {
    return crypto.subtle.verify(
      "HMAC",
      await sampleSigningKey(secret),
      new Uint8Array(fromBase64Url(signatureValue)).buffer,
      encoder.encode(`${expiresValue}.${fingerprint}`),
    );
  } catch {
    return false;
  }
}

// Promise.any settles on the first *fulfilled* check, including a `false` from
// the wrong secret, so a valid token could be rejected depending on timing.
async function verifiedByAnySecret(
  token: string,
  secrets: string[],
  verify: (token: string, secret: string) => Promise<boolean>,
): Promise<boolean> {
  if (!token) return false;
  const results = await Promise.all(secrets.map((secret) => verify(token, secret).catch(() => false)));
  return results.some(Boolean);
}

/** Secrets accepted when verifying sample links. Only dedicated signing
 * secrets belong here: a vendor API key (BREVO_API_KEY was accepted for links
 * issued before the dedicated secrets existed, all of which expired after
 * seven days) must never double as a signing key, because a leak of either
 * would then expose both. */
function sampleTokenSecrets(env: Env): string[] {
  return [env.SAMPLE_TOKEN_SECRET?.trim()].filter((secret): secret is string => Boolean(secret));
}

function bookSampleTokenSecrets(env: Env): string[] {
  return [env.BOOK_SAMPLE_TOKEN_SECRET?.trim()].filter((secret): secret is string => Boolean(secret));
}

// The signed book_sample segment keeps old book links distinct from guide links.
async function isValidBookSampleToken(token: string, secret: string): Promise<boolean> {
  const [expiresValue, resource, fingerprint, signatureValue, ...rest] = token.split(".");
  const expires = Number(expiresValue);
  if (
    rest.length || resource !== "book_sample" || !Number.isSafeInteger(expires) ||
    expires < Math.floor(Date.now() / 1000) || !/^[a-f0-9]{24}$/.test(fingerprint) || !signatureValue
  ) {
    return false;
  }

  try {
    return crypto.subtle.verify(
      "HMAC",
      await sampleSigningKey(secret),
      new Uint8Array(fromBase64Url(signatureValue)).buffer,
      encoder.encode(`${expiresValue}.book_sample.${fingerprint}`),
    );
  } catch {
    return false;
  }
}

/** Where Brevo sends people after they tap Confirm in the double opt-in email. */
const DOUBLE_OPT_IN_REDIRECT_URL = `${SITE_URL}/subscribed`;

/** Returns the configured double opt-in template ID, or null when website
 * signups should keep the direct list add (the pre-DOI behavior). */
function doubleOptInTemplateId(env: Env): number | null {
  const templateId = Number.parseInt(env.BREVO_DOI_TEMPLATE_ID ?? "", 10);
  return Number.isSafeInteger(templateId) && templateId > 0 ? templateId : null;
}

/**
 * Vendor replies can echo the submitted email address, so only the vendor's
 * short machine-readable error code is logged, never the reply text
 * (API design standard 9).
 */
async function vendorErrorCode(response: Response): Promise<string | null> {
  try {
    const body = await response.json() as { code?: unknown };
    return typeof body.code === "string" && /^[a-z][a-z0-9_]{0,63}$/i.test(body.code) ? body.code : null;
  } catch {
    return null;
  }
}

async function syncBrevoContact(
  env: Env,
  contact: {
    email: string;
    interest: string;
    source: string;
    utmSource: string;
    utmMedium: string;
    utmCampaign: string;
    /** Website signups set this; program inquiries do not. It only takes
     * effect when BREVO_DOI_TEMPLATE_ID is configured. */
    doubleOptIn?: boolean;
  },
): Promise<void> {
  const apiKey = env.BREVO_API_KEY?.trim();
  const listId = Number.parseInt(env.BREVO_LIST_ID ?? "", 10);

  if (!apiKey || !Number.isSafeInteger(listId) || listId <= 0) {
    throw new Error("Brevo signup integration is not configured.");
  }

  const attributes: Record<string, string> = {
    INTEREST: contact.interest,
    SIGNUP_SOURCE: contact.source,
  };
  if (contact.utmSource) attributes.UTM_SOURCE = contact.utmSource;
  if (contact.utmMedium) attributes.UTM_MEDIUM = contact.utmMedium;
  if (contact.utmCampaign) attributes.UTM_CAMPAIGN = contact.utmCampaign;

  const templateId = contact.doubleOptIn ? doubleOptInTemplateId(env) : null;
  if (templateId) {
    // Brevo emails the confirmation and adds the contact to the list (which
    // starts the nurture automations) only after the link is clicked, so
    // mistyped or fake addresses never reach the marketing list.
    const response = await fetch("https://api.brevo.com/v3/contacts/doubleOptinConfirmation", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        email: contact.email,
        attributes,
        includeListIds: [listId],
        templateId,
        redirectionUrl: DOUBLE_OPT_IN_REDIRECT_URL,
      }),
    });

    if (!response.ok) {
      console.error(operationalEvent("auth_email", "brevo_double_opt_in_failed", "error", { status: response.status, code: await vendorErrorCode(response) }));
      throw new Error("Brevo double opt-in request failed.");
    }
    return;
  }

  const response = await fetch("https://api.brevo.com/v3/contacts", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify({
      email: contact.email,
      attributes,
      listIds: [listId],
      updateEnabled: true,
    }),
  });

  if (!response.ok) {
    console.error(operationalEvent("auth_email", "brevo_contact_sync_failed", "error", { status: response.status, code: await vendorErrorCode(response) }));
    throw new Error("Brevo contact sync failed.");
  }
}

async function sendTopTradesDeliveryEmail(env: Env, email: string, sampleUrl: string): Promise<void> {
  const response = await sendTransactional(env, {
    sender: {
      name: "TRADE HUSTL3",
      email: env.BREVO_SAMPLE_SENDER_EMAIL?.trim() || "updates@tradehustl3.com",
    },
    to: [{ email }],
    subject: "Your TRADE HUSTL3 Top 10 Trades guide is ready",
    htmlContent: `
      <div style="background:#071a2b;padding:32px;font-family:Arial,sans-serif;color:#f4f0e7">
        <div style="max-width:620px;margin:auto">
          <p style="color:#d6a52a;font-weight:700;letter-spacing:2px">ENTER. EARN. ELEVATE.</p>
          <h1 style="margin:16px 0;color:#ffffff">Your free Top 10 Trades guide is ready.</h1>
          <p style="font-size:16px;line-height:1.6;color:#c5ced5">Open the six-page 2026-2027 preview (cover included) for power-line and HVAC profiles, national pay context, the guide's source standard, and practical next steps.</p>
          <p style="margin:28px 0"><a href="${sampleUrl}" style="display:inline-block;background:#d71920;color:#ffffff;padding:16px 22px;text-decoration:none;font-weight:700">OPEN THE FREE GUIDE</a></p>
          <p style="color:#d6a52a;font-weight:700">BUILT BY HUSTL3. BACKED BY TRADES.</p>
        </div>
      </div>`,
    // Plain-text part: HTML-only mail is a common spam-filter signal.
    textContent: [
      "Your free Top 10 Trades guide is ready.",
      "",
      "Open the six-page 2026-2027 preview (cover included) for power-line and HVAC profiles, national pay context, the guide's source standard, and practical next steps:",
      sampleUrl,
      "",
      "BUILT BY HUSTL3. BACKED BY TRADES.",
    ].join("\n"),
  });

  if (!response.ok) throw new Error(`guide delivery failed with status ${response.status}.`);
}

async function sendBookSampleDeliveryEmail(env: Env, email: string): Promise<void> {

  const readerUrl = `${SITE_URL}${BOOK_SAMPLE_READER_PATH}`;
  const response = await sendTransactional(env, {
    sender: {
      name: "TRADE HUSTL3",
      email: bookSenderEmail(env),
    },
    to: [{ email }],
    subject: "Your free 7-page TRADE HUSTL3 book sample is ready",
    htmlContent: `
      <div style="background:#071a2b;padding:32px;font-family:Arial,sans-serif;color:#f4f0e7">
        <div style="max-width:620px;margin:auto">
          <p style="color:#d6a52a;font-weight:700;letter-spacing:2px">BUILT BY HUSTL3. BACKED BY TRADES.</p>
          <h1 style="margin:16px 0;color:#ffffff">Your 7-page book sample is ready.</h1>
          <p style="font-size:16px;line-height:1.6;color:#c5ced5">This is the free seven-page sample of TRADE HUSTL3 &mdash; the cover, opening pages, table of contents, and the beginning of Chapter 1.</p>
          <p style="margin:28px 0"><a href="${readerUrl}" style="display:inline-block;background:#d71920;color:#ffffff;padding:16px 22px;text-decoration:none;font-weight:700">${BOOK_SAMPLE_OPEN_LABEL}</a></p>
          <p style="color:#d6a52a;font-weight:700">ENTER. EARN. ELEVATE.</p>
        </div>
      </div>`,
    textContent: [
      "Your 7-page book sample is ready.",
      "",
      "This is the free seven-page sample of TRADE HUSTL3: the cover, opening pages, table of contents, and the beginning of Chapter 1.",
      "",
      `${BOOK_SAMPLE_OPEN_LABEL}: ${readerUrl}`,
      "",
      "ENTER. EARN. ELEVATE.",
    ].join("\n"),
  }, "BOOKS");

  if (!response.ok) throw new Error(`book-sample delivery failed with status ${response.status}.`);
}

async function queueLeadDelivery(
  env: Env,
  email: string,
  kind: DeliveryJobKind,
  payload: Record<string, unknown>,
  error: unknown,
): Promise<boolean> {
  const queued = await enqueueDeliveryJob(env.DB, { jobId: `${kind}:${await sha256Hex(email)}`, email, kind, payload, error });
  if (!queued) console.error(operationalEvent("delivery_queue", "lead_delivery_queue_failed", "error", { kind }));
  return queued;
}

async function performLeadDelivery(env: Env, job: DeliveryJob): Promise<void> {
  const payload = JSON.parse(job.payload_json || "{}") as Record<string, unknown>;
  if (job.kind === "brevo_contact") {
    await syncBrevoContact(env, {
      email: job.email,
      interest: trackingValue(payload.interest),
      source: trackingValue(payload.source) || "website",
      utmSource: trackingValue(payload.utmSource),
      utmMedium: trackingValue(payload.utmMedium),
      utmCampaign: trackingValue(payload.utmCampaign),
      doubleOptIn: payload.doubleOptIn === true,
    });
    return;
  }
  if (job.kind === "top_trades_email") {
    const secret = env.SAMPLE_TOKEN_SECRET?.trim() || "";
    if (!secret) throw new Error("Guide delivery is not configured.");
    const token = await createSampleToken(job.email, secret);
    await sendTopTradesDeliveryEmail(env, job.email, `${SITE_URL}${FREE_SAMPLE_ROUTE}?token=${encodeURIComponent(token)}`);
    return;
  }
  if (job.kind === "resume_recovery_webhook") {
    const resumeId = typeof payload.resumeId === "string" ? payload.resumeId : "";
    const outcome = await deliverResumeRecovery({ resumeId, email: job.email, emailEligible: true }, env);
    if (outcome === "not_configured") throw new Error("Resume recovery webhook is not configured.");
    return;
  }
  if (job.kind === "resume_purchase_email") {
    await performQueuedResumePurchaseEmail(env, job);
    return;
  }
  if (job.kind === "zoho_crm_sync") {
    await performCrmSync(env, payload);
    return;
  }
  if (job.kind === "book_sample_email") {
    await sendBookSampleDeliveryEmail(env, job.email);
    return;
  }
  throw new Error(`Unknown delivery job kind ${String(job.kind).replace(/[^a-z_]/g, "")}.`);
}

export async function runLeadDeliveryRetries(env: Env): Promise<void> {
  await runDeliveryRetries(env.DB, {
    perform: (job) => performLeadDelivery(env, job),
    onDeadLetter: (job, attempts) => alertExhaustedJob(env, job.kind, attempts),
  });
}

async function subscribe(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "POST" },
    });
  }

  if (!env.DB) {
    return jsonResponse({ ok: false, message: "Signup is temporarily unavailable. Please try again soon." }, 503);
  }

  const origin = request.headers.get("Origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== SITE_URL) return jsonResponse({ ok: false, message: "Invalid signup origin." }, 403);
    } catch {
      return jsonResponse({ ok: false, message: "Invalid signup origin." }, 403);
    }
  }
  try {
    const body = await readJsonBody(request, 32_000);
    if (!body) return jsonResponse({ ok: false, message: "Signup request is invalid or too large." }, 413);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const interest = typeof body.interest === "string" ? body.interest.trim() : "";

    if (!isValidEmail(email)) {
      return jsonResponse({ ok: false, message: "Enter a valid email address, like name@example.com." }, 400);
    }
    if (!allowedInterests.has(interest)) {
      return jsonResponse({ ok: false, message: "This signup form is out of date. Refresh the page and try again." }, 400);
    }

    const [emailAllowed, ipAllowed] = await Promise.all([
      checkRateLimit(env, `subscribe-email:${await sha256Hex(email)}`, 3, 60 * 60),
      checkRateLimit(env, `subscribe-ip:${await sha256Hex(requestIp(request))}`, 8, 15 * 60),
    ]);
    if (!emailAllowed || !ipAllowed) {
      return jsonResponse({ ok: false, message: "Too many signup attempts. Try again later." }, 429);
    }

    const source = signupSourceForInterest(interest);

    await env.DB.prepare(
      `INSERT INTO subscribers (email, interest, source, status)
       VALUES (?, ?, ?, 'active')
       ON CONFLICT(email) DO UPDATE SET
         interest = excluded.interest,
         source = excluded.source,
         status = 'active'`,
    ).bind(email, interest, source).run();

    // The request is stored, so it is an accepted lead whatever email delivery does next.
    await recordAcceptedGa4Lead(request, env, ctx, {
      email, offer: ga4LeadOfferForInterest(interest), analyticsConsent: body.analyticsConsent,
    });

    const marketingRequested = body.marketingConsent !== false;
    const confirmationRequired = marketingRequested && doubleOptInTemplateId(env) !== null;
    const confirmNote = confirmationRequired
      ? " To join TRADE HUSTL3 updates, use the separate confirmation email."
      : "";

    if (marketingRequested) {
      // Opted-in sign-ups become Zoho CRM Leads (no-op unless the sync is on).
      await queueCrmSync(env.DB, env, {
        type: "lead",
        source: "website_signup",
        email,
        description: `TRADE HUSTL3 website sign-up. Interest: ${interest}. Source: ${source}.`,
      });
      try {
        await syncBrevoContact(env, {
          email,
          interest,
          source,
          utmSource: trackingValue(body.utm_source),
          utmMedium: trackingValue(body.utm_medium),
          utmCampaign: trackingValue(body.utm_campaign),
          doubleOptIn: true,
        });
      } catch (error) {
        console.error(operationalEvent("auth_email", "subscriber_brevo_sync_deferred", "warning", {
          error: deliveryError(error),
        }));
        await queueLeadDelivery(env, email, "brevo_contact", {
          interest,
          source,
          utmSource: trackingValue(body.utm_source),
          utmMedium: trackingValue(body.utm_medium),
          utmCampaign: trackingValue(body.utm_campaign),
          doubleOptIn: true,
        }, error);
      }
    }

    if (interest === "Top 10 Trades" || interest === "The TRADE HUSTL3 Book") {
      const secret = env.SAMPLE_TOKEN_SECRET?.trim() || "";
      if (!secret) throw new Error("Guide delivery is not configured.");
      const token = await createSampleToken(email, secret);
      const emailedSampleUrl = `${SITE_URL}${FREE_SAMPLE_ROUTE}?token=${encodeURIComponent(token)}`;
      let emailDelivered = true;
      let emailQueued = false;
      try {
        await sendTopTradesDeliveryEmail(env, email, emailedSampleUrl);
      } catch (error) {
        emailDelivered = false;
        console.error(operationalEvent("auth_email", "top_trades_email_failed", "warning", {
          error: deliveryError(error),
        }));
        emailQueued = await queueLeadDelivery(env, email, "top_trades_email", { interest }, error);
      }

      const guideName = interest === "The TRADE HUSTL3 Book"
        ? "free 2026-2027 trade guide preview"
        : "free 2026-2027 Top 10 Trades guide preview";
      const message = emailDelivered
        ? `Your ${guideName} is ready, and a download link is on its way to your inbox.`
        : emailQueued
          ? `Your ${guideName} is ready below. Email delivery is delayed, so we queued it for another attempt.`
          : `Your ${guideName} is ready below, but we could not email the download link. Please use the download link.`;

      return Response.json(
        { ok: true, message: `${message}${confirmNote}`, sampleUrl: FREE_SAMPLE_ROUTE, emailDelivered, emailQueued },
        {
          headers: {
            "Cache-Control": "no-store",
            "Set-Cookie": `${SAMPLE_COOKIE_NAME}=${encodeURIComponent(token)}; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax`,
          },
        },
      );
    }

    if (interest === "Book 7-Page Sample") {
      let emailDelivered = true;
      let emailQueued = false;
      try {
        await sendBookSampleDeliveryEmail(env, email);
      } catch (error) {
        emailDelivered = false;
        console.error(operationalEvent("auth_email", "book_sample_email_failed", "warning", {
          error: deliveryError(error),
        }));
        emailQueued = await queueLeadDelivery(env, email, "book_sample_email", {}, error);
      }
      // The sample is durably accepted and accessible even when email is queued.
      // Marketing opt-in is separate from optional analytics. Fail closed on analytics only.
      await recordBookSampleGa4Lead(request, env, ctx, email, body.analyticsConsent);
      return jsonResponse({
        ok: true,
        message: `${emailDelivered
          ? "Your free 7-page book sample is ready below. We also emailed you the link."
          : emailQueued
            ? "Your free 7-page book sample is ready below. Email delivery is delayed, so we’ll try again."
            : "Your free 7-page book sample is ready below. Please use this link while email delivery is unavailable."}${confirmNote}`,
        sampleUrl: BOOK_SAMPLE_READER_PATH,
        emailDelivered,
        emailQueued,
      });
    }

    return jsonResponse({
      ok: true,
      message: confirmationRequired
        ? "Almost there. Check your inbox and tap Confirm to join the TRADE HUSTL3 list."
        : "You're on the TRADE HUSTL3 list.",
    });
  } catch (error) {
    console.error(operationalEvent("auth_email", "subscriber_signup_failed", "error", {
      error: deliveryError(error),
    }));
    return jsonResponse({ ok: false, message: "We couldn't save your signup. Please try again." }, 500);
  }
}

async function serveFreeSample(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const cookieToken = cookieValue(request, SAMPLE_COOKIE_NAME);
  const cookieGranted = await verifiedByAnySecret(cookieToken, sampleTokenSecrets(env), isValidSampleToken);
  const token = url.searchParams.get("token") || "";
  const tokenGranted = await verifiedByAnySecret(token, sampleTokenSecrets(env), isValidSampleToken);

  if (!cookieGranted && !tokenGranted) {
    return Response.redirect(`${SITE_URL}/top-10-trades#get-guide`, 302);
  }

  const encoded = freeSampleDataUrl.slice(freeSampleDataUrl.indexOf(",") + 1);
  const sample = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  const headers = new Headers();
  headers.set("Content-Type", "application/pdf");
  headers.set("Content-Disposition", 'inline; filename="TRADE-HUSTL3-2026-2027-Guide-Preview.pdf"');
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (tokenGranted) headers.set("Set-Cookie", `${SAMPLE_COOKIE_NAME}=${encodeURIComponent(token)}; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax`);
  return new Response(sample, { status: 200, headers });
}

async function serveBookSample(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const cookieToken = cookieValue(request, BOOK_SAMPLE_COOKIE_NAME);
  const token = url.searchParams.get("token") || "";
  const secrets = bookSampleTokenSecrets(env);
  const cookieGranted = await verifiedByAnySecret(cookieToken, secrets, isValidBookSampleToken);
  const tokenGranted = await verifiedByAnySecret(token, secrets, isValidBookSampleToken);

  if (!cookieGranted && !tokenGranted) {
    return Response.redirect(`${SITE_URL}${BOOK_SAMPLE_PAGE}`, 302);
  }

  const encoded = bookSampleDataUrl.slice(bookSampleDataUrl.indexOf(",") + 1);
  const sample = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  const headers = new Headers();
  headers.set("Content-Type", "application/pdf");
  headers.set("Content-Disposition", 'inline; filename="TRADE-HUSTL3-7-Page-Book-Sample.pdf"');
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (tokenGranted) headers.set("Set-Cookie", `${BOOK_SAMPLE_COOKIE_NAME}=${encodeURIComponent(token)}; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax`);
  return new Response(sample, { status: 200, headers });
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log("eBook launch sweep invoked", new Date().toISOString());
    if (env.ZOHO_AGENT_MODE?.startsWith("test-")) {
      ctx.waitUntil(testAgents(env, {
        RESUME: resumeSenderEmail(env), BOOKS: bookSenderEmail(env),
        EDUCATION: bookSenderEmail(env), OPERATIONS: "updates@tradehustl3.com",
      }).catch(() => console.error("Zoho agent check unavailable")));
    }
    if (env.RESUME_FILE_AUDIT) {
      ctx.waitUntil(runResumeFileAudit(env).catch(() => console.error("Resume file audit unavailable")));
    }
    const jobs = [runResumeBuilderRetention(env), runLeadDeliveryRetries(env), runReviewRequestEmails(env), runAutomaticCoverLetters(env)];
    if (Date.now() >= EBOOK_RELEASE_AT) jobs.push(runEbookLaunchDelivery(env));
    ctx.waitUntil(Promise.all(jobs).then(() => undefined));
  },

  async fetch(incoming: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const requestId = resolveRequestId(incoming);
    // /api/internal/v1/... and /api/webhooks/... are served by the current routes.
    const request = resolveVersionedAlias(incoming);
    const url = new URL(request.url);
    const startedAt = performance.now();
    try {
      const response = await withApiContract(await routeRequest(request, env, ctx, url, requestId), url.pathname, requestId);
      reportRequestFailure(url.pathname, response.status, startedAt, requestId);
      return response;
    } catch (error) {
      reportRequestFailure(url.pathname, 500, startedAt, requestId);
      // Pages keep the framework's own error handling. API callers (the
      // builder UI, eBook downloads, signup forms, Stripe) get JSON instead of
      // Cloudflare's raw error page. Stripe still sees a 5xx and retries.
      if (!url.pathname.startsWith("/api/")) throw error;
      // Fixed area only: the path can carry resume IDs or magic-link tokens.
      console.error(operationalEvent(apiFailureArea(url.pathname), "api_unhandled_failure", "error", { requestId }));
      return withApiContract(withSecurityHeaders(
        jsonResponse({ ok: false, message: "This service is temporarily unavailable. Please try again." }, 500),
        url.pathname,
      ), url.pathname, requestId);
    }
  },
};

/** Monitoring area for an API failure caught by the top-level safety net. */
function apiFailureArea(pathname: string): Parameters<typeof operationalEvent>[0] {
  if (pathname.startsWith("/api/stripe/") || pathname.startsWith("/api/resume-builder/stripe/")) return "stripe";
  if (pathname === "/api/subscribe" || pathname === "/api/free-sample" || pathname === "/api/book-sample" || pathname === PROGRAM_INQUIRY_ROUTE) return "auth_email";
  if (pathname === "/api/health") return "delivery_queue";
  return "document_storage";
}

async function routeRequest(request: Request, env: Env, ctx: ExecutionContext, url: URL, requestId: string): Promise<Response> {
  if (url.protocol === "http:" && (url.hostname === "tradehustl3.com" || url.hostname === "www.tradehustl3.com")) {
    url.protocol = "https:";
    url.hostname = "tradehustl3.com";
    return withSecurityHeaders(Response.redirect(url.toString(), 308), url.pathname);
  }

  if (url.hostname === "www.tradehustl3.com") {
    url.hostname = "tradehustl3.com";
    return withSecurityHeaders(Response.redirect(url.toString(), 308), url.pathname);
  }

  const repaired = malformedUrlTarget(request.url);
  if (repaired) {
    return withSecurityHeaders(Response.redirect(repaired.toString(), 308), url.pathname);
  }

  if ((url.pathname === LANE_FINDER_PATH || url.pathname === LANE_FINDER_PATH + "/") &&
      (request.method === "GET" || request.method === "HEAD")) {
    const keys = ["a", ...LANE_QUESTIONS.map((question) => question.id)];
    if (keys.some((key) => url.searchParams.has(key))) {
      const inputs = Object.fromEntries(keys.map((key) => [key, url.searchParams.get(key) ?? undefined]));
      const answers = parseLaneAnswers(inputs);
      const next = new URL(LANE_FINDER_PATH, url.origin);
      if (!unansweredQuestions(answers).length) next.hash = "answers=" + encodeLaneAnswers(answers);
      return withSecurityHeaders(Response.redirect(next.toString(), 302), url.pathname);
    }
  }

  if (url.pathname === "/resume") {
    const target = new URL("/", request.url);
    target.hash = "resume-start";
    return withSecurityHeaders(Response.redirect(target.toString(), 308), url.pathname);
  }

  // Before the Resume Builder routes: the Coach is its own route with its own limits (#459).
  if (url.pathname === INTERVIEW_COACH_ROUTE) {
    return withSecurityHeaders(await handleInterviewCoach(request, env, {
      checkRateLimit: (bucket, limit, windowSeconds) => checkRateLimit(env, bucket, limit, windowSeconds),
      sha256Hex,
      requestIp,
      readJsonBody,
      requestId,
      // Fixed reason codes only: nothing a Customer typed is ever logged.
      logEvent: (event, severity, details) => console.warn(operationalEvent("ai_generation", event, severity, details)),
    }), url.pathname);
  }

  const resumeBuilderResponse = await handleResumeBuilderRoute(request, env, { recoveryContext: ctx, requestId });
  if (resumeBuilderResponse) return withSecurityHeaders(resumeBuilderResponse, url.pathname);

  const ebookStripeResponse = await handleEbookStripeRoute(request, env);
  if (ebookStripeResponse) return withSecurityHeaders(ebookStripeResponse, url.pathname);

  if (url.pathname === "/api/health" && request.method === "GET") {
    const health = await getOperationsHealth(env);
    if (!health.ok) {
      console.error(operationalEvent("delivery_queue", "operations_health_unhealthy", "error", {
        status: health.status,
        pending: health.queue?.pending ?? 0,
        deadLetter: health.queue?.deadLetter ?? 0,
      }));
    } else if (health.status === "degraded") {
      console.warn(operationalEvent("delivery_queue", "operations_health_degraded", "warning", {
        pending: health.queue?.pending ?? 0,
        deadLetter: health.queue?.deadLetter ?? 0,
        analyticsReason: health.analytics.reason,
        analyticsFailures: health.analytics.rejected + health.analytics.failed,
      }));
    }
    return withSecurityHeaders(
      jsonResponse(health as unknown as Record<string, unknown>, health.ok ? 200 : 503),
      url.pathname,
    );
  }

  if (url.pathname === "/api/subscribe") {
    return withSecurityHeaders(await subscribe(request, env, ctx), url.pathname);
  }

  if (url.pathname === PROGRAM_INQUIRY_ROUTE) {
    return withSecurityHeaders(await handleProgramInquiry(request, env, {
      siteUrl: SITE_URL,
      checkRateLimit: (bucket, limit, windowSeconds) => checkRateLimit(env, bucket, limit, windowSeconds),
      sha256Hex,
      requestIp,
      readJsonBody,
      syncContact: (contact) => syncBrevoContact(env, { ...contact, utmSource: "", utmMedium: "", utmCampaign: "" }),
      queueContactSync: (email, payload, error) => queueLeadDelivery(env, email, "brevo_contact", payload, error),
      logEvent: (event, severity, details) => console.error(operationalEvent("auth_email", event, severity, details as Record<string, string | number | boolean | null>)),
      recordLead: (inquiry, analyticsConsent) => recordAcceptedGa4Lead(request, env, ctx, {
        email: inquiry.email, offer: "school_program_inquiry", analyticsConsent,
      }),
      queueCrmLead: (inquiry) => {
        const { firstName, lastName } = splitName(inquiry.contactName);
        return queueCrmSync(env.DB, env, {
          type: "lead",
          source: "program_inquiry",
          email: inquiry.email,
          firstName,
          lastName,
          company: inquiry.organization,
          title: inquiry.role,
          description: [
            "TRADE HUSTL3 book program inquiry.",
            `Program: ${inquiry.programType}. Format: ${inquiry.format}. Copies: ${inquiry.copies}.`,
            inquiry.neededBy ? `Needed by: ${inquiry.neededBy}.` : "",
            inquiry.message ? `Message: ${inquiry.message}` : "",
            `Book updates opt-in: ${inquiry.updatesOptIn ? "yes" : "no"}.`,
          ].filter(Boolean).join(" "),
        });
      },
    }), url.pathname);
  }

  if (url.pathname === HELP_CHAT_ROUTE) {
    return withSecurityHeaders(await handleHelpChat(request, env, {
      checkRateLimit: (bucket, limit, windowSeconds) => checkRateLimit(env, bucket, limit, windowSeconds),
      sha256Hex,
      requestIp,
      readJsonBody,
      requestId,
      // Fixed reason codes only: nothing a visitor typed is ever logged.
      logEvent: (event, severity, details) => console.warn(operationalEvent("ai_generation", event, severity, details)),
    }), url.pathname);
  }

  if (url.pathname === FREE_SAMPLE_ROUTE) {
    return withSecurityHeaders(await serveFreeSample(request, env), url.pathname);
  }

  if (url.pathname === BOOK_SAMPLE_ROUTE) {
    return withSecurityHeaders(await serveBookSample(request, env), url.pathname);
  }

  if (url.pathname === FREE_SAMPLE_PUBLIC_PATH) {
    return withSecurityHeaders(Response.redirect(`${SITE_URL}/book#sample`, 302), url.pathname);
  }

  if (url.pathname === "/_vinext/image") {
    const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
    return withSecurityHeaders(await handleImageOptimization(request, {
      fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
      transformImage: async (body, { width, format, quality }) => {
        const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
        return result.response();
      },
    }, allowedWidths), url.pathname);
  }

  const response = withSecurityHeaders(await handler.fetch(request, env, ctx), url.pathname);
  return withPublicAssetCache(request, response);
}

export default worker;
