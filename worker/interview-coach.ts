/**
 * POST /api/resume-builder/interview/coach: the interview Coach (spec #454, ticket #459).
 *
 * Off unless INTERVIEW_SESSION_ENABLED is "true" (the route is then 404); the Coach
 * itself also needs INTERVIEW_COACH_ENABLED. Takes one Interview step's answers for
 * HVAC & Refrigeration (the first slice), calls the live model and returns coaching
 * plus the Suggestions that pass the Suggestion check.
 *
 * Facts (ADR-0002, ADR-0004): only Customer-stated and Customer-confirmed facts and the
 * Customer's own answer are evidence; To-confirm items are never sent or used. Every
 * Suggestion goes through checkSuggestion and is dropped if it adds a fact.
 *
 * Failure (ADR-0003): model failure, timeout, bad output, a switched-off Coach, a
 * rate limit or the daily cap all return "coach unavailable". No pre-written
 * coaching is ever returned.
 *
 * Consent (ADR-0005): no model call until the 18+ and AI-notice tap.
 *
 * Privacy: contact details are refused. Emails, phone, card-like and SSN-like
 * numbers are removed before the model call. Nothing is stored; logs carry fixed
 * reason codes only. The only database use is the shared rate-limit table; the
 * route never reads or writes resume data, so it can never use an AI correction.
 */
import { checkAiRequestLimits, dailyCapFrom, emailsIn, scrubPersonalDetails } from "./ai-request-guards";
import { requestIdHeaders } from "./api-contract";
import { COACH_STEPS, MAX_SUGGESTIONS, SUGGESTION_KINDS, coachSystemPrompt, type CoachStep } from "./interview-coach-prompt";
import { checkSuggestion, type SuggestionRejection } from "./interview-suggestion-check";
import { unsupportedCredentialPhrases } from "./resume-quality";
import { EXPERIENCE_LEVELS } from "../app/resume-builder/trade-content";

export const INTERVIEW_COACH_ROUTE = "/api/resume-builder/interview/coach";

export type InterviewCoachEnv = {
  /** The Interview session flag (ADR-0001). Off: this route does not exist. */
  INTERVIEW_SESSION_ENABLED?: string;
  /** The Coach's own on/off switch. Off: every call answers "coach unavailable". */
  INTERVIEW_COACH_ENABLED?: string;
  INTERVIEW_COACH_DAILY_LIMIT?: string;
  /** Model overrides for the Coach only; otherwise the shared GEMINI_MODEL / CLAUDE_MODEL. */
  INTERVIEW_COACH_GEMINI_MODEL?: string;
  INTERVIEW_COACH_CLAUDE_MODEL?: string;
  RESUME_AI_BRIDGE_URL?: string;
  RESUME_AI_BRIDGE_SECRET?: string;
  GEMINI_MODEL?: string;
  ANTHROPIC_API_KEY?: string;
  CLAUDE_MODEL?: string;
};

export type InterviewCoachDependencies = {
  checkRateLimit: (bucket: string, limit: number, windowSeconds: number) => Promise<boolean>;
  sha256Hex: (value: string) => Promise<string>;
  requestIp: (request: Request) => string;
  readJsonBody: (request: Request, maxBytes: number) => Promise<Record<string, unknown> | null>;
  logEvent: (event: string, severity: "info" | "warning" | "error", detail: Record<string, string | number | boolean>) => void;
  geminiFetch?: typeof fetch;
  anthropicFetch?: typeof fetch;
  requestId?: string;
};

export const INTERVIEW_COACH_LIMITS = {
  maxBodyBytes: 16_000,
  maxFacts: 60,
  maxFactChars: 200,
  maxAnswerChars: 600,
  maxCoachingChars: 800,
  maxFollowUpChars: 200,
  maxSuggestions: 8,
  maxSuggestionChars: 80,
  perVisitorPer10Min: 20,
  perVisitorPerDay: 80,
  perSessionPerDay: 40,
  defaultDailyCap: 300,
  modelTimeoutMs: 15_000,
} as const;

export { COACH_STEPS, type CoachStep };

/** The only trade in the first slice. */
const FIRST_SLICE_TRADE = "HVAC & Refrigeration";

const FACT_KINDS = [
  "trade",
  "experienceLevel",
  "certification",
  "license",
  "tool",
  "equipment",
  "technicalSkill",
  "software",
  "safety",
  "targetTitle",
  /** A duty the Customer typed or tapped for the job they are describing. Never its employer, title or dates. */
  "duty",
] as const;
type CoachFactKind = (typeof FACT_KINDS)[number];

const PROVENANCES = ["customer_stated", "customer_confirmed", "to_confirm"] as const;
const REQUEST_KEYS = ["consent", "sessionId", "step", "facts", "answer", "followUpAsked"];
/** Any key or fact kind that looks like contact details, in any letter case. */
const CONTACT_LIKE = /contact|name|phone|mobile|email|e-mail|address|city|zip|postal/i;

/**
 * Which recorded facts a Suggestion at each step may rest on, besides the Customer's
 * answer. Never the experience level (it would let years and numbers through) and,
 * at the skills step, never the target job (wanting a job is not having done it).
 */
const EVIDENCE_KINDS: Record<CoachStep, readonly CoachFactKind[]> = {
  trade: [],
  experience: [],
  skills: ["certification", "license", "tool", "equipment", "technicalSkill", "software", "safety"],
  "target-job": ["trade", "certification", "license", "tool", "equipment", "technicalSkill", "software", "safety", "targetTitle"],
  // Only what they did at this job. Tools from the skills step are not tied to this job,
  // so a rewording may not add one (review of #463); nor the target job.
  "work-history": ["duty"],
};

/**
 * Target job wording is a Choice, not a fact (GLOSSARY.md): the Coach may offer plain
 * trade titles. These words are allowed in a targetTitle on top of the Customer's own;
 * anything else (Lead, Senior, a credential, an employer) still fails the check.
 */
const TARGET_TITLE_WORDS = ["Service", "Technician", "Tech", "Helper", "Apprentice", "Installer", "Mechanic", "Trainee", "Maintenance"];

const UNAVAILABLE_MESSAGE = "Coach unavailable, retry.";
const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const DEFAULT_CLAUDE_MODEL = "claude-sonnet-5";

type Fact = { kind: CoachFactKind; value: string; provenance: (typeof PROVENANCES)[number] };
export type CoachRequest = {
  step: CoachStep;
  sessionId: string;
  facts: Fact[];
  answer: string;
  /** Work history only: this job's one follow-up question was already asked (ticket #476). */
  followUpAsked: boolean;
};
export type Suggestion = { kind: string; value: string };
type CoachOutput = { coaching: string; example?: string; followUp?: string; suggestions: Suggestion[] };

// ---------------------------------------------------------------- input

type Parsed = { ok: true; value: CoachRequest } | { ok: false; status: number; code: string };

function refuse(status: number, code: string): Parsed {
  return { ok: false, status, code };
}

function hasContact(body: Record<string, unknown>): boolean {
  if (Object.keys(body).some((key) => !REQUEST_KEYS.includes(key) && CONTACT_LIKE.test(key))) return true;
  const facts = Array.isArray(body.facts) ? body.facts : [];
  return facts.some((fact) => {
    const kind = typeof fact === "object" && fact !== null ? (fact as { kind?: unknown }).kind : undefined;
    return typeof kind === "string" && !(FACT_KINDS as readonly string[]).includes(kind) && CONTACT_LIKE.test(kind);
  });
}

function hasConsent(consent: unknown): boolean {
  const value = consent as { adult?: unknown; aiNotice?: unknown } | null;
  return typeof value === "object" && value !== null && value.adult === true && value.aiNotice === true;
}

function parseFacts(raw: unknown): Fact[] | null {
  if (!Array.isArray(raw) || raw.length > INTERVIEW_COACH_LIMITS.maxFacts) return null;
  const facts: Fact[] = [];
  for (const item of raw) {
    const fact = item as Partial<Record<keyof Fact, unknown>> | null;
    if (typeof fact !== "object" || fact === null) return null;
    if (!(FACT_KINDS as readonly unknown[]).includes(fact.kind)) return null;
    if (typeof fact.value !== "string" || fact.value.length > INTERVIEW_COACH_LIMITS.maxFactChars) return null;
    if (!(PROVENANCES as readonly unknown[]).includes(fact.provenance)) return null;
    facts.push(fact as Fact);
  }
  return facts;
}

export function parseCoachRequest(body: Record<string, unknown> | null): Parsed {
  if (!body) return refuse(400, "bad_request");
  // Contact details are refused before anything else is read (ADR-0002).
  if (hasContact(body)) return refuse(400, "contact_not_accepted");
  if (Object.keys(body).some((key) => !REQUEST_KEYS.includes(key))) return refuse(400, "bad_request");
  if (!hasConsent(body.consent)) return refuse(403, "consent_required");
  if (typeof body.sessionId !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(body.sessionId)) return refuse(400, "bad_session");
  if (!(COACH_STEPS as readonly unknown[]).includes(body.step)) return refuse(400, "bad_step");
  const facts = parseFacts(body.facts);
  if (!facts) return refuse(400, "bad_request");
  const answer = body.answer ?? "";
  if (typeof answer !== "string" || answer.length > INTERVIEW_COACH_LIMITS.maxAnswerChars) return refuse(400, "bad_request");
  const followUpAsked = body.followUpAsked ?? false;
  if (typeof followUpAsked !== "boolean" || (followUpAsked && body.step !== "work-history")) return refuse(400, "bad_request");
  const trade = facts.find((fact) => fact.kind === "trade" && fact.provenance !== "to_confirm");
  if (trade?.value !== FIRST_SLICE_TRADE) return refuse(400, "trade_not_supported");
  return { ok: true, value: { step: body.step as CoachStep, sessionId: body.sessionId, facts, answer, followUpAsked } };
}

/** Customer-stated and Customer-confirmed facts only, with personal details removed. */
function settledFacts(request: CoachRequest): Array<{ kind: CoachFactKind; value: string }> {
  return request.facts
    .filter((fact) => fact.provenance !== "to_confirm")
    .map((fact) => ({ kind: fact.kind, value: scrubPersonalDetails(fact.value).trim() }))
    .filter((fact) => fact.value);
}

function modelInput(request: CoachRequest): string {
  const facts = settledFacts(request);
  const level = facts.find((fact) => fact.kind === "experienceLevel")?.value;
  return JSON.stringify({
    step: request.step,
    trade: FIRST_SLICE_TRADE,
    experienceLevel: level && (EXPERIENCE_LEVELS as readonly string[]).includes(level) ? level : null,
    whatTheyToldUs: facts.filter((fact) => fact.kind !== "trade" && fact.kind !== "experienceLevel"),
    theirAnswer: scrubPersonalDetails(request.answer).trim(),
  });
}

// ---------------------------------------------------------------- output

function optionalText(value: unknown, max: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || value.trim().length > max) throw new Error("bad_output");
  return value.trim() || undefined;
}

/** No links, emails or phone-like numbers anywhere in text shown to the Customer. */
function assertNoContactDetails(text: string): void {
  if (/https?:\/\/|www\./i.test(text) || emailsIn(text).length || scrubPersonalDetails(text) !== text) throw new Error("bad_output");
}

/**
 * Coaching and the follow-up speak to the Customer, so they may not name a
 * credential or a number the Customer did not give (ADR-0004). Only the example,
 * shown labelled as an example, may.
 */
function assertNoClaims(text: string, evidence: readonly string[]): void {
  if (unsupportedCredentialPhrases(text, [...evidence]).length) throw new Error("coaching_claim");
  const given = new Set(evidence.join(" ").match(/\d+/g) ?? []);
  if ((text.match(/\d+/g) ?? []).some((number) => !given.has(number))) throw new Error("coaching_claim");
}

/** The Coach's JSON. Anything else counts as a model failure. */
export function parseCoachOutput(text: string): CoachOutput {
  const raw = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("bad_output");
  }
  const output = value as { coaching?: unknown; suggestions?: unknown } | null;
  if (typeof output !== "object" || output === null || typeof output.coaching !== "string") throw new Error("bad_output");
  const coaching = output.coaching.trim();
  if (!coaching || coaching.length > INTERVIEW_COACH_LIMITS.maxCoachingChars) throw new Error("bad_output");
  const extra = output as { example?: unknown; followUp?: unknown };
  const example = optionalText(extra.example, INTERVIEW_COACH_LIMITS.maxCoachingChars);
  const followUp = optionalText(extra.followUp, INTERVIEW_COACH_LIMITS.maxFollowUpChars);
  for (const shown of [coaching, example, followUp]) if (shown) assertNoContactDetails(shown);
  const rawSuggestions = output.suggestions ?? [];
  if (!Array.isArray(rawSuggestions) || rawSuggestions.length > INTERVIEW_COACH_LIMITS.maxSuggestions) throw new Error("bad_output");
  const suggestions: Suggestion[] = [];
  for (const item of rawSuggestions) {
    const suggestion = item as { kind?: unknown; value?: unknown } | null;
    if (typeof suggestion?.kind !== "string" || typeof suggestion.value !== "string") throw new Error("bad_output");
    const value = suggestion.value.trim();
    if (value && value.length <= INTERVIEW_COACH_LIMITS.maxSuggestionChars) suggestions.push({ kind: suggestion.kind, value });
  }
  return { coaching, ...(example ? { example } : {}), ...(followUp ? { followUp } : {}), suggestions };
}

/** What a Suggestion at this step may rest on: the step's evidence kinds plus the Customer's answer. */
function evidenceFor(request: CoachRequest): string[] {
  const kinds = EVIDENCE_KINDS[request.step];
  return [
    ...settledFacts(request).filter((fact) => kinds.includes(fact.kind)).map((fact) => fact.value),
    scrubPersonalDetails(request.answer).trim(),
  ].filter(Boolean);
}

/** Why a Suggestion was kept or dropped. Fixed codes only: never the Suggestion's words. */
export type SuggestionVerdict = {
  kind: string;
  accepted: boolean;
  reason?: "wrong_kind" | "duplicate" | "over_limit" | SuggestionRejection;
};

/**
 * One verdict per Suggestion, in order: a kind this step allows, not a repeat, within
 * the step's limit, and passing the Suggestion check. The route keeps the accepted
 * ones; the on-demand eval (ticket #461) counts the reasons.
 */
export function suggestionVerdicts(request: CoachRequest, suggestions: Suggestion[]): SuggestionVerdict[] {
  const allowed = SUGGESTION_KINDS[request.step];
  const evidence = evidenceFor(request);
  const seen = new Set<string>();
  let kept = 0;
  return suggestions.map((suggestion): SuggestionVerdict => {
    const { kind } = suggestion;
    if (!allowed.includes(kind)) return { kind, accepted: false, reason: "wrong_kind" };
    const key = `${kind}:${suggestion.value.toLowerCase()}`;
    if (seen.has(key)) return { kind, accepted: false, reason: "duplicate" };
    const basis = kind === "targetTitle" ? [...evidence, ...TARGET_TITLE_WORDS] : evidence;
    const check = checkSuggestion(basis, suggestion.value);
    if (!check.ok) return { kind, accepted: false, reason: check.reason };
    seen.add(key);
    if (kept >= MAX_SUGGESTIONS[request.step]) return { kind, accepted: false, reason: "over_limit" };
    kept += 1;
    return { kind, accepted: true };
  });
}

/** Keeps only Suggestions of a kind this step allows that pass the Suggestion check. */
function acceptedSuggestions(request: CoachRequest, suggestions: Suggestion[]): Suggestion[] {
  const verdicts = suggestionVerdicts(request, suggestions);
  return suggestions.filter((_, index) => verdicts[index].accepted);
}

// ---------------------------------------------------------------- model

type ModelCall = (env: InterviewCoachEnv, request: CoachRequest, deps: InterviewCoachDependencies) => Promise<string>;

const COACH_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    coaching: { type: "STRING" },
    example: { type: "STRING" },
    followUp: { type: "STRING" },
    suggestions: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { kind: { type: "STRING" }, value: { type: "STRING" } }, required: ["kind", "value"] },
    },
  },
  required: ["coaching", "suggestions"],
} as const;

const callGemini: ModelCall = async (env, request, deps) => {
  const bridgeUrl = env.RESUME_AI_BRIDGE_URL?.trim().replace(/\/$/, "");
  const bridgeSecret = env.RESUME_AI_BRIDGE_SECRET?.trim();
  if (!bridgeUrl || !bridgeSecret) throw new Error("gemini_not_configured");
  const response = await (deps.geminiFetch ?? fetch)(`${bridgeUrl}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${bridgeSecret}`, ...requestIdHeaders(deps.requestId) },
    body: JSON.stringify({
      model: env.INTERVIEW_COACH_GEMINI_MODEL?.trim() || env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
      systemInstruction: { parts: [{ text: coachSystemPrompt(request.step, { followUpAsked: request.followUpAsked }) }] },
      contents: [{ role: "user", parts: [{ text: modelInput(request) }] }],
      generationConfig: {
        candidateCount: 1,
        maxOutputTokens: 800,
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: COACH_RESPONSE_SCHEMA,
        thinkingConfig: { thinkingLevel: "LOW", includeThoughts: false },
      },
    }),
    signal: AbortSignal.timeout(INTERVIEW_COACH_LIMITS.modelTimeoutMs),
  });
  const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: unknown; thought?: unknown }> } }> };
  if (!response.ok) throw new Error("gemini_failed");
  const text = payload.candidates?.[0]?.content?.parts?.find((part) => !part.thought && typeof part.text === "string")?.text;
  if (typeof text !== "string") throw new Error("gemini_empty");
  return text;
};

const callClaude: ModelCall = async (env, request, deps) => {
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new Error("claude_not_configured");
  const response = await (deps.anthropicFetch ?? fetch)("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: env.INTERVIEW_COACH_CLAUDE_MODEL?.trim() || env.CLAUDE_MODEL?.trim() || DEFAULT_CLAUDE_MODEL,
      max_tokens: 600,
      system: [{ type: "text", text: coachSystemPrompt(request.step, { followUpAsked: request.followUpAsked }), cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: modelInput(request) }],
    }),
    signal: AbortSignal.timeout(INTERVIEW_COACH_LIMITS.modelTimeoutMs),
  });
  const payload = await response.json() as { content?: Array<{ type?: unknown; text?: unknown }> };
  if (!response.ok) throw new Error("claude_failed");
  const text = payload.content?.find((item) => item.type === "text" && typeof item.text === "string")?.text;
  if (typeof text !== "string") throw new Error("claude_empty");
  return text;
};

/** Same provider setup as resume generation: Gemini through the bridge first, Claude as backup. */
function providerCalls(env: InterviewCoachEnv): ModelCall[] {
  const calls: ModelCall[] = [];
  if (env.RESUME_AI_BRIDGE_URL?.trim() && env.RESUME_AI_BRIDGE_SECRET?.trim()) calls.push(callGemini);
  if (env.ANTHROPIC_API_KEY?.trim()) calls.push(callClaude);
  return calls;
}

// ---------------------------------------------------------------- route

function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** The only answer when the Coach cannot help. Never pre-written coaching (ADR-0003). */
function unavailable(code: string, status = 200): Response {
  return json({ ok: false, coachUnavailable: true, code, message: UNAVAILABLE_MESSAGE }, status);
}

function isOn(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "true";
}

export async function handleInterviewCoach(request: Request, env: InterviewCoachEnv, deps: InterviewCoachDependencies): Promise<Response> {
  if (!isOn(env.INTERVIEW_SESSION_ENABLED)) return json({ ok: false, message: "Not found." }, 404);
  // The screen asks first, so it can show the 18+ and AI notice before anything is sent.
  if (request.method === "GET") return json({ ok: true, enabled: isOn(env.INTERVIEW_COACH_ENABLED) });
  if (request.method !== "POST") return json({ ok: false, message: "Use GET or POST." }, 405);

  // Same-site browser calls only.
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) return json({ ok: false, message: "Not allowed." }, 403);
  if (!/application\/json/i.test(request.headers.get("Content-Type") ?? "")) return json({ ok: false, message: "Send JSON." }, 415);

  const parsed = parseCoachRequest(await deps.readJsonBody(request, INTERVIEW_COACH_LIMITS.maxBodyBytes));
  if (!parsed.ok) return json({ ok: false, code: parsed.code }, parsed.status);
  const coachRequest = parsed.value;

  if (!isOn(env.INTERVIEW_COACH_ENABLED)) return unavailable("coach_disabled");

  let limited: Awaited<ReturnType<typeof checkAiRequestLimits>>;
  try {
    limited = await checkAiRequestLimits(deps.requestIp(request), {
    name: "interview_coach",
    perVisitorPer10Min: INTERVIEW_COACH_LIMITS.perVisitorPer10Min,
    perVisitorPerDay: INTERVIEW_COACH_LIMITS.perVisitorPerDay,
    perSession: { key: coachRequest.sessionId, limit: INTERVIEW_COACH_LIMITS.perSessionPerDay, windowSeconds: 86_400 },
    dailyCap: dailyCapFrom(env.INTERVIEW_COACH_DAILY_LIMIT, INTERVIEW_COACH_LIMITS.defaultDailyCap),
    }, deps);
  } catch {
    // The limit store failed: fail closed, without calling the model.
    deps.logEvent("interview_coach_unavailable", "warning", { reason: "limits_unavailable", step: coachRequest.step });
    return unavailable("limits_unavailable");
  }
  if (!limited.ok) return unavailable(limited.code, 429);

  let lastReason = "no_provider";
  for (const call of providerCalls(env)) {
    try {
      const parsedOutput = parseCoachOutput(await call(env, coachRequest, deps));
      // One follow-up question per job (ticket #476): once asked, a second one is never shown.
      const output: CoachOutput = { ...parsedOutput };
      if (coachRequest.followUpAsked) delete output.followUp;
      const claimEvidence = [...settledFacts(coachRequest).map((fact) => fact.value), scrubPersonalDetails(coachRequest.answer)];
      for (const spoken of [output.coaching, output.followUp]) if (spoken) assertNoClaims(spoken, claimEvidence);
      // Duty coaching is one follow-up question per job, then rewordings (tickets #463, #476).
      if (coachRequest.step === "work-history" && !coachRequest.followUpAsked && !output.followUp) throw new Error("no_follow_up");
      const suggestions = acceptedSuggestions(coachRequest, output.suggestions);
      const dropped = output.suggestions.length - suggestions.length;
      if (dropped > 0) deps.logEvent("interview_coach_suggestions_dropped", "info", { count: dropped, step: coachRequest.step });
      return json({ ok: true, ...output, suggestions });
    } catch (error) {
      lastReason = error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : "model_error";
    }
  }
  deps.logEvent("interview_coach_unavailable", "warning", { reason: lastReason, step: coachRequest.step });
  return unavailable("ai_unavailable");
}
