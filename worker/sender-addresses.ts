/**
 * From addresses for website email, one per product line, so replies and
 * inbox filtering stay with the right team. All are on tradehustl3.com, which
 * is authenticated in Zoho CPaaS.
 *
 * - Book: 7-page sample delivery, eBook preorder/delivery, school/program inquiries.
 * - Resume Builder: sign-in codes and review requests.
 * - Everything else (Top 10 Trades guide): updates@.
 *
 * Each address can be overridden with an env var. The older BREVO_*_SENDER_EMAIL
 * names are still read as a fallback so an override already set in Cloudflare
 * keeps working; new overrides should use the plain names.
 */
export const BOOK_SENDER_EMAIL = "book@tradehustl3.com";
export const RESUME_SENDER_EMAIL = "resume@tradehustl3.com";
export const UPDATES_SENDER_EMAIL = "updates@tradehustl3.com";

export type SenderEnv = {
  BOOK_SENDER_EMAIL?: string;
  RESUME_SENDER_EMAIL?: string;
  UPDATES_SENDER_EMAIL?: string;
  /** @deprecated Read only as a fallback for BOOK_SENDER_EMAIL. */
  BREVO_BOOK_SENDER_EMAIL?: string;
  /** @deprecated Read only as a fallback for RESUME_SENDER_EMAIL. */
  BREVO_RESUME_SENDER_EMAIL?: string;
  /** @deprecated Read only as a fallback for UPDATES_SENDER_EMAIL. */
  BREVO_SAMPLE_SENDER_EMAIL?: string;
};

function firstSet(...values: Array<string | undefined>): string | undefined {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return undefined;
}

export function bookSenderEmail(env: SenderEnv): string {
  return firstSet(env.BOOK_SENDER_EMAIL, env.BREVO_BOOK_SENDER_EMAIL) ?? BOOK_SENDER_EMAIL;
}

export function resumeSenderEmail(env: SenderEnv): string {
  return firstSet(env.RESUME_SENDER_EMAIL, env.BREVO_RESUME_SENDER_EMAIL) ?? RESUME_SENDER_EMAIL;
}

export function updatesSenderEmail(env: SenderEnv): string {
  return firstSet(env.UPDATES_SENDER_EMAIL, env.BREVO_SAMPLE_SENDER_EMAIL) ?? UPDATES_SENDER_EMAIL;
}
