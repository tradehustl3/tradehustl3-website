/**
 * The interview screen's side of the Coach endpoint (ticket #462, ADR-0002,
 * ADR-0003, ADR-0005).
 *
 * Sends only the 18+ and AI-notice tap, the random session ID, the step, the
 * Customer's settled facts and their typed answer. Contact details are never
 * part of the request. Coaching text is shown only from a live Coach reply;
 * anything else is "Coach unavailable, retry." and the Customer keeps going by
 * tapping and typing.
 *
 * The browser bundle must not import worker code, so the route and the per-step
 * suggestion kinds are repeated here; tests/interview-coach-client.test.ts and
 * tests/interview-coach.test.ts keep them equal to the worker's.
 */
import type { FactKind, InterviewState } from "./interview-state";

export const INTERVIEW_COACH_PATH = "/api/resume-builder/interview/coach";
export const COACH_UNAVAILABLE = "Coach unavailable, retry.";

export const COACH_STEPS = ["trade", "experience", "skills", "target-job", "work-history"] as const;
export type CoachStep = (typeof COACH_STEPS)[number];

/** Kinds the Coach may suggest on each step (worker: SUGGESTION_KINDS). */
export const COACH_SUGGESTION_KINDS: Record<CoachStep, readonly FactKind[]> = {
  trade: [],
  experience: [],
  skills: ["tool", "equipment", "technicalSkill", "software", "safety"],
  "target-job": ["targetTitle"],
  "work-history": ["duty"],
};

/**
 * Fact kinds the Coach accepts as context. Never education or contact, and of a job
 * only its duties (work-history step, that job only): never its employer, title or dates.
 */
const COACH_FACT_KINDS: readonly FactKind[] = [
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
];
const MAX_FACTS = 60;
const MAX_FACT_VALUE = 200;
const MAX_ANSWER = 600;

export type CoachRequestBody = {
  consent: { adult: true; aiNotice: true };
  sessionId: string;
  step: CoachStep;
  facts: Array<{ kind: FactKind; value: string; provenance: "customer_stated" | "customer_confirmed" }>;
  answer: string;
  /** Work history only: this job's one follow-up question was already asked (ticket #476). */
  followUpAsked?: true;
};

export type CoachSuggestion = { kind: FactKind; value: string };

export type CoachResult =
  | { status: "ok"; coaching: string; example?: string; followUp?: string; suggestions: CoachSuggestion[] }
  | { status: "unavailable"; message: string };

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Only call this after the Customer's 18+ and AI-notice tap (ADR-0005). */
export function coachRequestBody(
  state: InterviewState,
  input: { sessionId: string; step: CoachStep; answer: string; roleId?: string; followUpAsked?: boolean },
): CoachRequestBody {
  const dutyRole = input.step === "work-history" ? input.roleId : undefined;
  const sendable = state.facts
    .filter((fact) => fact.provenance !== "to_confirm" && fact.value.length <= MAX_FACT_VALUE)
    .filter((fact) => fact.roleId
      ? fact.kind === "duty" && dutyRole !== undefined && fact.roleId === dutyRole
      : COACH_FACT_KINDS.includes(fact.kind));
  // The Coach needs the trade; it goes first so the cap never cuts it.
  const facts = [...sendable.filter((fact) => fact.kind === "trade"), ...sendable.filter((fact) => fact.kind !== "trade")]
    .slice(0, MAX_FACTS)
    .map(({ kind, value, provenance }) => ({ kind, value, provenance: provenance as "customer_stated" | "customer_confirmed" }));
  return {
    consent: { adult: true, aiNotice: true },
    sessionId: input.sessionId,
    step: input.step,
    facts,
    answer: input.answer.trim().slice(0, MAX_ANSWER),
    ...(input.step === "work-history" && input.followUpAsked ? { followUpAsked: true as const } : {}),
  };
}

const UNAVAILABLE: CoachResult = { status: "unavailable", message: COACH_UNAVAILABLE };

function optionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export async function askCoach(body: CoachRequestBody, fetchFn: FetchLike = fetch): Promise<CoachResult> {
  try {
    const response = await fetchFn(INTERVIEW_COACH_PATH, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return UNAVAILABLE;
    const data = await response.json() as Record<string, unknown>;
    const coaching = optionalText(data?.coaching);
    if (data?.ok !== true || !coaching) return UNAVAILABLE;
    const allowed = COACH_SUGGESTION_KINDS[body.step];
    const suggestions = (Array.isArray(data.suggestions) ? data.suggestions : []).flatMap((item): CoachSuggestion[] => {
      if (!item || typeof item !== "object") return [];
      const { kind, value } = item as Record<string, unknown>;
      return allowed.includes(kind as FactKind) && typeof value === "string" && value.trim()
        ? [{ kind: kind as FactKind, value: value.trim() }]
        : [];
    });
    const result: CoachResult = { status: "ok", coaching, suggestions };
    const example = optionalText(data.example);
    const followUp = optionalText(data.followUp);
    if (example) result.example = example;
    if (followUp) result.followUp = followUp;
    return result;
  } catch {
    return UNAVAILABLE;
  }
}

/**
 * True when the worker serves the interview (INTERVIEW_SESSION_ENABLED on). The
 * Coach itself may still be off; the interview then shows "Coach unavailable".
 * Any failure means the Guided wizard, exactly as today.
 */
export async function interviewSessionEnabled(fetchFn: FetchLike = fetch): Promise<boolean> {
  try {
    const response = await fetchFn(INTERVIEW_COACH_PATH, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) return false;
    const data = await response.json() as Record<string, unknown>;
    return data?.ok === true;
  } catch {
    return false;
  }
}
