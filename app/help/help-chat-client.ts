/**
 * Browser side of the HUSTL3 BOT chat. The route is /api/help-chat (see
 * worker/help-chat.ts). Every failure here returns null, and the panel then
 * shows the approved FAQ answer, so the bot never leaves a visitor hanging.
 */
export const HELP_CHAT_ENDPOINT = "/api/help-chat";

export type ChatTurnMessage = { role: "user" | "assistant"; text: string };

let enabledCheck: Promise<boolean> | null = null;

/** Asks once per page load whether chat is switched on. Any error means off. */
export function helpChatEnabled(fetcher: typeof fetch = fetch): Promise<boolean> {
  enabledCheck ??= fetcher(HELP_CHAT_ENDPOINT, { method: "GET", headers: { Accept: "application/json" } })
    .then(async (response) => response.ok && (await response.json() as { enabled?: unknown }).enabled === true)
    .catch(() => false);
  return enabledCheck;
}

/** For tests only. */
export function resetHelpChatEnabledCheck(): void {
  enabledCheck = null;
}

export type ChatResult = { kind: "reply"; text: string } | { kind: "fallback"; code: string };

/** Sends the conversation; returns the guarded reply or a fallback code. */
export async function sendHelpChat(
  messages: readonly ChatTurnMessage[],
  chip: string | null,
  fetcher: typeof fetch = fetch,
): Promise<ChatResult> {
  try {
    const response = await fetcher(HELP_CHAT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ messages: messages.slice(-12), ...(chip ? { chip } : {}) }),
      signal: AbortSignal.timeout(25_000),
    });
    const body = await response.json() as { ok?: unknown; reply?: unknown; code?: unknown };
    if (response.ok && body.ok === true && typeof body.reply === "string" && body.reply.trim()) {
      return { kind: "reply", text: body.reply.trim() };
    }
    return { kind: "fallback", code: typeof body.code === "string" && /^[a-z_]{1,40}$/.test(body.code) ? body.code : "unavailable" };
  } catch {
    return { kind: "fallback", code: "network" };
  }
}
