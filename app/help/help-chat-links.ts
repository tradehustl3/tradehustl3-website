/**
 * Link rules shared by the HUSTL3 BOT chat route (worker/help-chat.ts) and the
 * bot panel. Kept tiny on purpose: the browser imports it, so nothing here may
 * carry the system prompt or any secret.
 */
export const HELP_CHAT_SITE_HOST = "tradehustl3.com";

/** The only outside sites a chat reply may link to. */
export const HELP_CHAT_OUTSIDE_HOSTS = ["bls.gov", "careeronestop.org"] as const;

export type ReplySegment = { kind: "text"; text: string } | { kind: "link"; text: string; href: string; external: boolean };

const URL_IN_TEXT = /\b(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|gov))(\/[^\s,;)"'<>]*)?/gi;

function outsideAllowed(host: string): boolean {
  return HELP_CHAT_OUTSIDE_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

/**
 * Splits a chat reply into plain text and links. Only TRADE HUSTL3 pages and
 * the official pay sites become links; anything else stays plain text. Trailing
 * sentence punctuation is kept out of the link.
 */
export function replySegments(reply: string): ReplySegment[] {
  const segments: ReplySegment[] = [];
  let last = 0;
  for (const match of reply.matchAll(URL_IN_TEXT)) {
    const host = match[1].toLowerCase();
    const raw = match[0].replace(/[.!?:]+$/, "");
    const path = (match[2] ?? "").replace(/[.!?:]+$/, "");
    const start = match.index ?? 0;
    let href: string | null = null;
    let external = false;
    if (host === HELP_CHAT_SITE_HOST) href = path || "/";
    else if (outsideAllowed(host)) {
      href = `https://${host}${path}`;
      external = true;
    }
    if (!href) continue;
    if (start > last) segments.push({ kind: "text", text: reply.slice(last, start) });
    segments.push({ kind: "link", text: raw, href, external });
    last = start + raw.length;
  }
  if (last < reply.length) segments.push({ kind: "text", text: reply.slice(last) });
  return segments;
}
