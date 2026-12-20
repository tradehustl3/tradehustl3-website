/**
 * Guards shared by routes that call a live AI model: the help bot (/api/help-chat)
 * and the interview Coach (spec #454, ADR-0003). Each route passes its own name,
 * limits and daily cap, so their buckets never mix.
 *
 * Privacy: rate-limit buckets key on a SHA-256 hash of the IP, never the IP itself,
 * and logs carry fixed reason codes only. No customer text is logged.
 */

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Card-like (13-19 digits, spaces or dashes allowed), SSN-like, then phone-like.
const CARD_RE = /\b(?:\d[ -]?){12,18}\d\b/g;
// SSN-like: dashes, dots, spaces or no separator at all.
const SSN_RE = /\b\d{3}[-. ]?\d{2}[-. ]?\d{4}\b/g;
const PHONE_RE = /(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;

/** Removes emails, card-like, SSN-like and phone numbers before any text reaches a model. */
export function scrubPersonalDetails(text: string): string {
  return text
    .replace(EMAIL_RE, "[removed]")
    .replace(CARD_RE, "[removed]")
    .replace(SSN_RE, "[removed]")
    .replace(PHONE_RE, "[removed]");
}

/** Every email address in the text. Shared as functions so no caller touches the global regex's state. */
export function emailsIn(text: string): string[] {
  return text.match(EMAIL_RE) ?? [];
}

export function removeEmails(text: string): string {
  return text.replace(EMAIL_RE, "");
}

export type AiRequestLimits = {
  /**
   * snake_case route name; prefixes the buckets and log events, e.g. "help_chat".
   * The IP hash input uses it with dashes ("help-chat:<ip>"), so renaming a route
   * starts its visitors' limits afresh.
   */
  name: string;
  perVisitorPer10Min: number;
  perVisitorPerDay: number;
  dailyCap: number;
  /** Optional limit for one browser session; the key is hashed before use and never logged. */
  perSession?: { key: string; limit: number; windowSeconds: number };
};

export type AiRequestLimitDependencies = {
  checkRateLimit: (bucket: string, limit: number, windowSeconds: number) => Promise<boolean>;
  sha256Hex: (value: string) => Promise<string>;
  logEvent: (event: string, severity: "info" | "warning" | "error", detail: Record<string, string | number | boolean>) => void;
};

export type AiRequestLimitResult = { ok: true } | { ok: false; code: "rate_limited" | "daily_cap" };

/** A daily-cap setting from the environment, or the default when it is not a positive whole number. */
export function dailyCapFrom(setting: string | number | undefined, fallback: number): number {
  const cap = Number(String(setting ?? "").trim() || NaN);
  return Number.isInteger(cap) && cap > 0 ? cap : fallback;
}

/**
 * Per-visitor limits (10 minutes, then a day), then the optional per-session limit,
 * then one site-wide daily cap. The site-wide cap is only counted once the visitor
 * and session are within their own limits.
 */
export async function checkAiRequestLimits(
  ip: string,
  limits: AiRequestLimits,
  deps: AiRequestLimitDependencies,
): Promise<AiRequestLimitResult> {
  const { name } = limits;
  const ipKey = await deps.sha256Hex(`${name.replaceAll("_", "-")}:${ip}`);
  const visitorOk = await deps.checkRateLimit(`${name}_10m:${ipKey}`, limits.perVisitorPer10Min, 600)
    && await deps.checkRateLimit(`${name}_day:${ipKey}`, limits.perVisitorPerDay, 86_400);
  if (!visitorOk) {
    deps.logEvent(`${name}_rate_limited`, "info", { scope: "visitor" });
    return { ok: false, code: "rate_limited" };
  }
  if (limits.perSession) {
    const { key, limit, windowSeconds } = limits.perSession;
    const sessionKey = await deps.sha256Hex(`${name.replaceAll("_", "-")}-session:${key}`);
    if (!await deps.checkRateLimit(`${name}_session:${sessionKey}`, limit, windowSeconds)) {
      deps.logEvent(`${name}_rate_limited`, "info", { scope: "session" });
      return { ok: false, code: "rate_limited" };
    }
  }
  if (!await deps.checkRateLimit(`${name}_global_day`, limits.dailyCap, 86_400)) {
    deps.logEvent(`${name}_daily_cap`, "warning", { cap: limits.dailyCap });
    return { ok: false, code: "daily_cap" };
  }
  return { ok: true };
}
