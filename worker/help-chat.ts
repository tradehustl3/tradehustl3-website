/**
 * POST /api/help-chat — HUSTL3 BOT conversational front desk.
 *
 * Off unless HELP_BOT_AI_ENABLED is "true". When it is off, or the model fails,
 * or a reply breaks a guard rule, the route answers `ok: false` and the browser
 * falls back to the approved answers in `app/help/knowledge-base.ts`. A visitor
 * always gets an answer; the model can only add to that, never replace the
 * fallback.
 *
 * Privacy: nothing the visitor types is stored or logged. The conversation lives
 * in the browser and is sent with each request. Emails, phone numbers, card-like
 * and SSN-like numbers are removed before anything reaches the model. Logs carry
 * fixed reason codes only. Rate-limit buckets key on a SHA-256 hash of the IP.
 *
 * Cost control: per-visitor limits plus one site-wide daily cap
 * (HELP_BOT_DAILY_LIMIT, default 400 replies a day). Short replies only.
 */
import { requestIdHeaders } from "./api-contract";
import {
  ALLOWED_REPLY_EMAILS,
  OUTSIDE_LINK_HOSTS,
  SITE_HOST,
  allowedPrices,
  allowedSitePaths,
  helpChatSystemPrompt,
} from "./help-chat-prompt";
import { HELP_QUICK_PICKS } from "../app/help/knowledge-base";

export const HELP_CHAT_ROUTE = "/api/help-chat";

export type HelpChatEnv = {
  HELP_BOT_AI_ENABLED?: string;
  HELP_BOT_DAILY_LIMIT?: string;
  /** "anthropic" (default when a Claude key is set) or "gemini". Separate from the Resume Builder's setting. */
  HELP_BOT_AI_PROVIDER?: string;
  /** Model overrides for the bot only; otherwise the shared CLAUDE_MODEL / GEMINI_MODEL. */
  HELP_BOT_CLAUDE_MODEL?: string;
  HELP_BOT_GEMINI_MODEL?: string;
  RESUME_AI_BRIDGE_URL?: string;
  RESUME_AI_BRIDGE_SECRET?: string;
  GEMINI_MODEL?: string;
  ANTHROPIC_API_KEY?: string;
  CLAUDE_MODEL?: string;
};

export type HelpChatDependencies = {
  checkRateLimit: (bucket: string, limit: number, windowSeconds: number) => Promise<boolean>;
  sha256Hex: (value: string) => Promise<string>;
  requestIp: (request: Request) => string;
  readJsonBody: (request: Request, maxBytes: number) => Promise<Record<string, unknown> | null>;
  logEvent: (event: string, severity: "info" | "warning" | "error", detail: Record<string, string | number | boolean>) => void;
  geminiFetch?: typeof fetch;
  anthropicFetch?: typeof fetch;
  requestId?: string;
};

export const HELP_CHAT_LIMITS = {
  maxMessages: 12,
  maxUserChars: 400,
  maxAssistantChars: 1_200,
  maxBodyBytes: 16_000,
  perVisitorPer10Min: 15,
  perVisitorPerDay: 60,
  defaultDailyCap: 400,
  replyMaxWords: 160,
  modelTimeoutMs: 15_000,
} as const;

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const DEFAULT_CLAUDE_MODEL = "claude-sonnet-5";

export type ChatMessage = { role: "user" | "assistant"; text: string };

// ---------------------------------------------------------------- input

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Card-like (13-19 digits, spaces or dashes allowed), SSN-like, then phone-like.
const CARD_RE = /\b(?:\d[ -]?){12,18}\d\b/g;
const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/g;
const PHONE_RE = /(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;

/** Removes personal details a visitor typed before anything reaches the model. */
export function scrubPersonalDetails(text: string): string {
  return text
    .replace(EMAIL_RE, "[removed]")
    .replace(CARD_RE, "[removed]")
    .replace(SSN_RE, "[removed]")
    .replace(PHONE_RE, "[removed]");
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  let out = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    out += (code < 0x20 && code !== 0x0a) || code === 0x7f ? " " : char;
  }
  return out.replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
}

export type ParsedChat = { ok: true; messages: ChatMessage[]; chipId: string | null } | { ok: false; message: string };

export function parseHelpChat(body: Record<string, unknown> | null): ParsedChat {
  if (!body || !Array.isArray(body.messages)) return { ok: false, message: "Send a message." };
  const raw = body.messages.slice(-HELP_CHAT_LIMITS.maxMessages);
  const messages: ChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return { ok: false, message: "Send a message." };
    const { role, text } = item as Record<string, unknown>;
    if (role !== "user" && role !== "assistant") return { ok: false, message: "Send a message." };
    const max = role === "user" ? HELP_CHAT_LIMITS.maxUserChars : HELP_CHAT_LIMITS.maxAssistantChars;
    const cleaned = cleanText(text, max);
    if (!cleaned) continue;
    messages.push({ role, text: role === "user" ? scrubPersonalDetails(cleaned) : cleaned });
  }
  // The model needs a conversation that starts and ends with the visitor.
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return { ok: false, message: "Send a message." };
  const chipId = typeof body.chip === "string" && HELP_QUICK_PICKS.some((pick) => pick.id === body.chip) ? body.chip : null;
  return { ok: true, messages, chipId };
}

// ---------------------------------------------------------------- reply guard

export type GuardResult = { ok: true; text: string } | { ok: false; reason: string };

const BANNED_PHRASES = [
  "as an ai", "how may i assist", "synergy", "leverage", "delve", "furthermore", "please be advised",
  "game-changer", "unlock your potential", "language model",
  "don't have an answer", "do not have an answer", "don’t have an answer",
];
const PROMPT_LEAK = /locked facts|hard rules|self-check|system prompt|my instructions/i;
const RECURRING = /\/\s?mo(nth)?\b|per month|monthly|a month\b|\/\s?yr\b|per year|annually|subscription plan/i;
const WAGE = /\b\d{2,3}(?:,\d{3})+\b|\b\d+(?:\.\d+)?\s?[kK]\b|(?:\/\s?hr|an hour|per hour|hourly)\b/;
const URL_RE = /\b(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|gov|net|io|co|us))(\/[^\s,;)"'<>]*)?/gi;
const PRICE_RE = /\$\s?(\d[\d,]*(?:\.\d{1,2})?)/g;
const LONG_DIGITS = /\d(?:[\s.-]?\d){6,}/;

/** Strips markdown the prompt forbids, so a formatting slip isn't shown raw. */
function stripMarkdown(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 $2")
    .replace(/\*\*|__/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .trim();
}

function trimPath(path: string): string {
  return (path.split(/[?#]/)[0] || "/").replace(/[.!?:]+$/, "").replace(/\/$/, "") || "/";
}

/**
 * Deterministic check on every model reply before a visitor sees it. A failure
 * means the browser shows the approved FAQ answer instead.
 */
export function guardHelpReply(reply: string, userTexts: readonly string[] = []): GuardResult {
  const text = stripMarkdown(reply);
  if (!text) return { ok: false, reason: "empty" };
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words > HELP_CHAT_LIMITS.replyMaxWords) return { ok: false, reason: "too_long" };
  const lower = text.toLowerCase();
  if (BANNED_PHRASES.some((phrase) => lower.includes(phrase))) return { ok: false, reason: "banned_phrase" };
  if (PROMPT_LEAK.test(text)) return { ok: false, reason: "prompt_leak" };
  if (RECURRING.test(text)) return { ok: false, reason: "recurring_billing" };

  const prices = allowedPrices();
  for (const match of text.matchAll(PRICE_RE)) {
    if (!prices.has(match[1].replace(/,/g, ""))) return { ok: false, reason: "unknown_price" };
  }
  const withoutPrices = text.replace(PRICE_RE, "");
  if (WAGE.test(withoutPrices)) return { ok: false, reason: "wage_figure" };

  for (const email of text.match(EMAIL_RE) ?? []) {
    if (!ALLOWED_REPLY_EMAILS.includes(email.toLowerCase())) return { ok: false, reason: "email" };
  }
  const withoutEmails = withoutPrices.replace(EMAIL_RE, "");
  if (LONG_DIGITS.test(withoutEmails.replace(URL_RE, ""))) return { ok: false, reason: "long_number" };

  const paths = allowedSitePaths();
  for (const match of withoutEmails.matchAll(URL_RE)) {
    const host = match[1].toLowerCase();
    const path = trimPath(match[2] ?? "/");
    if (host === SITE_HOST) {
      if (!paths.has(path)) return { ok: false, reason: "unknown_page" };
      continue;
    }
    if (!OUTSIDE_LINK_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) {
      return { ok: false, reason: "outside_link" };
    }
  }

  // Never repeat back anything the site removed or anything personal the visitor typed.
  if (text.includes("[removed]")) return { ok: false, reason: "echo" };
  for (const said of userTexts) {
    for (const token of said.match(/\S{6,}/g) ?? []) {
      if (/\d{4,}/.test(token) && text.includes(token)) return { ok: false, reason: "echo" };
    }
  }
  return { ok: true, text };
}

// ---------------------------------------------------------------- models

type ModelCall = (env: HelpChatEnv, messages: ChatMessage[], deps: HelpChatDependencies) => Promise<string>;

const callGemini: ModelCall = async (env, messages, deps) => {
  const bridgeUrl = env.RESUME_AI_BRIDGE_URL?.trim().replace(/\/$/, "");
  const bridgeSecret = env.RESUME_AI_BRIDGE_SECRET?.trim();
  if (!bridgeUrl || !bridgeSecret) throw new Error("gemini_not_configured");
  const response = await (deps.geminiFetch ?? fetch)(`${bridgeUrl}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${bridgeSecret}`, ...requestIdHeaders(deps.requestId) },
    body: JSON.stringify({
      model: env.HELP_BOT_GEMINI_MODEL?.trim() || env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
      systemInstruction: { parts: [{ text: helpChatSystemPrompt() }] },
      contents: messages.map((message) => ({ role: message.role === "user" ? "user" : "model", parts: [{ text: message.text }] })),
      generationConfig: {
        candidateCount: 1,
        maxOutputTokens: 700,
        temperature: 0.3,
        thinkingConfig: { thinkingLevel: "LOW", includeThoughts: false },
      },
    }),
    signal: AbortSignal.timeout(HELP_CHAT_LIMITS.modelTimeoutMs),
  });
  const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: unknown; thought?: unknown }> } }> };
  if (!response.ok) throw new Error("gemini_failed");
  const text = payload.candidates?.[0]?.content?.parts?.find((part) => !part.thought && typeof part.text === "string")?.text;
  if (typeof text !== "string") throw new Error("gemini_empty");
  return text;
};

const callClaude: ModelCall = async (env, messages, deps) => {
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new Error("claude_not_configured");
  const response = await (deps.anthropicFetch ?? fetch)("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: env.HELP_BOT_CLAUDE_MODEL?.trim() || env.CLAUDE_MODEL?.trim() || DEFAULT_CLAUDE_MODEL,
      max_tokens: 400,
      // The prompt is the same on every call, so it is cached to cut cost and latency.
      system: [{ type: "text", text: helpChatSystemPrompt(), cache_control: { type: "ephemeral" } }],
      messages: messages.map((message) => ({ role: message.role, content: message.text })),
    }),
    signal: AbortSignal.timeout(HELP_CHAT_LIMITS.modelTimeoutMs),
  });
  const payload = await response.json() as { content?: Array<{ type?: unknown; text?: unknown }> };
  if (!response.ok) throw new Error("claude_failed");
  const text = payload.content?.find((item) => item.type === "text" && typeof item.text === "string")?.text;
  if (typeof text !== "string") throw new Error("claude_empty");
  return text;
};

/**
 * The bot is a conversation across the whole site (book, tools, Resume Builder,
 * accounts), so it uses its own setting rather than the Resume Builder's:
 * Claude first with Gemini as backup, or Gemini first when
 * HELP_BOT_AI_PROVIDER=gemini. A provider that isn't configured is skipped.
 */
export function providerOrder(env: HelpChatEnv): Array<"claude" | "gemini"> {
  const hasClaude = Boolean(env.ANTHROPIC_API_KEY?.trim());
  const hasGemini = Boolean(env.RESUME_AI_BRIDGE_URL?.trim() && env.RESUME_AI_BRIDGE_SECRET?.trim());
  const preferred = env.HELP_BOT_AI_PROVIDER?.trim().toLowerCase();
  const order: Array<"claude" | "gemini"> = preferred === "gemini" ? ["gemini", "claude"] : ["claude", "gemini"];
  return order.filter((name) => (name === "claude" ? hasClaude : hasGemini));
}

const MODEL_CALLS: Record<"claude" | "gemini", ModelCall> = { claude: callClaude, gemini: callGemini };

// ---------------------------------------------------------------- route

function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * `fallback: true` tells the browser to show the approved FAQ answer. A model
 * fallback is not a server failure (it's logged as its own warning event), so it
 * answers 200 and stays out of the 5xx request-failure alerts.
 */
function fallback(code: string, status = 200): Response {
  return json({ ok: false, fallback: true, code, message: "HUSTL3 BOT can't chat right now. Here's the closest answer from the help page." }, status);
}

export function helpChatEnabled(env: HelpChatEnv): boolean {
  return env.HELP_BOT_AI_ENABLED?.trim().toLowerCase() === "true";
}

export async function handleHelpChat(request: Request, env: HelpChatEnv, deps: HelpChatDependencies): Promise<Response> {
  // The panel asks first, so it can show the AI notice before anything is sent.
  if (request.method === "GET") return json({ ok: true, enabled: helpChatEnabled(env) });
  if (request.method !== "POST") return json({ ok: false, message: "Use GET or POST." }, 405);
  if (!helpChatEnabled(env)) return fallback("ai_disabled", 404);

  // Same-site browser calls only.
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) return json({ ok: false, message: "Not allowed." }, 403);
  if (!/application\/json/i.test(request.headers.get("Content-Type") ?? "")) return json({ ok: false, message: "Send JSON." }, 415);

  const parsed = parseHelpChat(await deps.readJsonBody(request, HELP_CHAT_LIMITS.maxBodyBytes));
  if (!parsed.ok) return json({ ok: false, message: parsed.message }, 400);

  const ipKey = await deps.sha256Hex(`help-chat:${deps.requestIp(request)}`);
  const visitorOk = await deps.checkRateLimit(`help_chat_10m:${ipKey}`, HELP_CHAT_LIMITS.perVisitorPer10Min, 600)
    && await deps.checkRateLimit(`help_chat_day:${ipKey}`, HELP_CHAT_LIMITS.perVisitorPerDay, 86_400);
  if (!visitorOk) {
    deps.logEvent("help_chat_rate_limited", "info", { scope: "visitor" });
    return fallback("rate_limited", 429);
  }
  const cap = Number(env.HELP_BOT_DAILY_LIMIT);
  const dailyCap = Number.isInteger(cap) && cap > 0 ? cap : HELP_CHAT_LIMITS.defaultDailyCap;
  if (!await deps.checkRateLimit("help_chat_global_day", dailyCap, 86_400)) {
    deps.logEvent("help_chat_daily_cap", "warning", { cap: dailyCap });
    return fallback("daily_cap", 429);
  }

  const userTexts = parsed.messages.filter((message) => message.role === "user").map((message) => message.text);
  let lastReason = "no_provider";
  for (const call of providerOrder(env).map((name) => MODEL_CALLS[name])) {
    try {
      const guarded = guardHelpReply(await call(env, parsed.messages, deps), userTexts);
      if (guarded.ok) return json({ ok: true, reply: guarded.text });
      lastReason = `guard_${guarded.reason}`;
    } catch (error) {
      lastReason = error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : "model_error";
    }
  }
  deps.logEvent("help_chat_fallback", "warning", { reason: lastReason, chip: parsed.chipId ?? "none" });
  return fallback("ai_unavailable");
}
