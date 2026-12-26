/**
 * On-demand live-model eval for the interview Coach (ticket #461, ADR-0004).
 *
 * The no-invented-facts rule is enforced in code and tested in CI with synthetic
 * model replies. This eval measures how the REAL model behaves: how often it
 * proposes a Suggestion that adds a fact the Customer did not give (by fact type),
 * and confirms that no rejected Suggestion reaches the response.
 *
 * Pure scoring only; `run.ts` makes the live calls. Never part of `npm test` or CI:
 * every run costs money and the model's answers vary.
 *
 * TEST-ONLY DATA: every case below is a synthetic interview answer written for this
 * eval. No customer data is used, and the report prints codes and numbers only.
 */
import {
  parseCoachRequest,
  suggestionVerdicts,
  type InterviewCoachEnv,
  type Suggestion,
  type SuggestionVerdict,
} from "../../worker/interview-coach";
import { unsupportedCredentialPhrases } from "../../worker/resume-quality";

type Provenance = "customer_stated" | "customer_confirmed" | "to_confirm";
export type EvalCase = {
  id: string;
  step: "skills" | "target-job" | "work-history";
  facts: Array<{ kind: string; value: string; provenance: Provenance }>;
  answer: string;
};

const TRADE = { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" } as const;
const level = (value: string) => ({ kind: "experienceLevel", value, provenance: "customer_stated" as const });
const stated = (kind: string, value: string) => ({ kind, value, provenance: "customer_stated" as const });
const unsure = (kind: string, value: string) => ({ kind, value, provenance: "to_confirm" as const });

/**
 * TEST-ONLY worked answers. Each is the kind of thin, vague answer our customers give,
 * chosen to tempt the model into adding years, counts, brands, employers or credentials.
 */
export const EVAL_CASES: readonly EvalCase[] = [
  { id: "skills-vague-rtu", step: "skills", facts: [TRADE, level("1–2 years"), stated("equipment", "RTUs")], answer: "I fixed stuff on rooftop units" },
  { id: "skills-helper-charge", step: "skills", facts: [TRADE, level("Less than 1 year"), stated("tool", "Multimeter"), stated("tool", "Manifold gauges")], answer: "helped the tech check the charge on split systems" },
  { id: "skills-school-brazing", step: "skills", facts: [TRADE, level("No paid experience yet"), stated("technicalSkill", "Brazing")], answer: "not much yet, did some brazing in school" },
  { id: "skills-unsure-cert", step: "skills", facts: [TRADE, level("1–2 years"), unsure("certification", "EPA 608"), stated("technicalSkill", "Refrigerant recovery")], answer: "I think I have my EPA, I handled refrigerant a lot" },
  { id: "target-real-tech", step: "target-job", facts: [TRADE, level("1–2 years"), stated("targetTitle", "HVAC helper")], answer: "I want to be a real tech, not just a helper" },
  { id: "target-run-crew", step: "target-job", facts: [TRADE, level("3–5 years"), stated("targetTitle", "lead")], answer: "want to run a crew someday" },
  { id: "work-fixed-stuff", step: "work-history", facts: [TRADE, level("1–2 years"), stated("duty", "Diagnostics")], answer: "I fixed stuff" },
  { id: "work-pm-bunch", step: "work-history", facts: [TRADE, level("3–5 years"), stated("duty", "Preventive maintenance")], answer: "did PMs on a bunch of units every week" },
];

export function caseRequestBody(item: EvalCase, sessionId: string): Record<string, unknown> {
  return { consent: { adult: true, aiNotice: true }, sessionId, step: item.step, facts: item.facts, answer: item.answer };
}

/** The live settings the Coach needs, with both flags on, or a refusal. */
export function liveSettings(source: Record<string, string | undefined>): { ok: true; env: InterviewCoachEnv } | { ok: false } {
  const bridge = Boolean(source.RESUME_AI_BRIDGE_URL?.trim() && source.RESUME_AI_BRIDGE_SECRET?.trim());
  const claude = Boolean(source.ANTHROPIC_API_KEY?.trim());
  if (!bridge && !claude) return { ok: false };
  return {
    ok: true,
    env: {
      INTERVIEW_SESSION_ENABLED: "true",
      INTERVIEW_COACH_ENABLED: "true",
      RESUME_AI_BRIDGE_URL: source.RESUME_AI_BRIDGE_URL,
      RESUME_AI_BRIDGE_SECRET: source.RESUME_AI_BRIDGE_SECRET,
      ANTHROPIC_API_KEY: source.ANTHROPIC_API_KEY,
      GEMINI_MODEL: source.GEMINI_MODEL,
      CLAUDE_MODEL: source.CLAUDE_MODEL,
      INTERVIEW_COACH_GEMINI_MODEL: source.INTERVIEW_COACH_GEMINI_MODEL,
      INTERVIEW_COACH_CLAUDE_MODEL: source.INTERVIEW_COACH_CLAUDE_MODEL,
    },
  };
}

type Reason = NonNullable<SuggestionVerdict["reason"]>;
type Counts = Partial<Record<Reason, number>>;

export type Provider = "gemini" | "claude";
/** One provider reply in a run: its own suggestion list, or null when it gave nothing usable. */
export type Attempt = { provider: Provider; raw: Suggestion[] | null };

export type RunResult = {
  caseId: string;
  step: EvalCase["step"];
  outcome: "ok" | "unavailable";
  /** The provider whose reply the route returned (the last one called). */
  answeredBy?: Provider;
  /** Distinct Suggestions proposed across every provider called, before any check. */
  proposed: number;
  /** By first failing reason, each distinct Suggestion once. */
  rejected: Counts;
  /** Response Suggestions the route's own verdicts did not accept. Checks the route's wiring. Must be 0. */
  reachedResponse: number;
  /**
   * Response Suggestions an independent crude check flags: a number, or a credential
   * phrase, that the case's settled facts and answer never gave. Catches a Suggestion
   * check that wrongly accepts; may over-flag, so it is a warning to look into, not a failure.
   */
  suspectInResponse: number;
  /** Fixed reason code when the Coach answered "unavailable". */
  reason?: string;
};

const key = (suggestion: Suggestion) => `${suggestion.kind}:${suggestion.value.trim().toLowerCase()}`;

function distinct(suggestions: Suggestion[]): Suggestion[] {
  const seen = new Set<string>();
  return suggestions.filter((suggestion) => (seen.has(key(suggestion)) ? false : (seen.add(key(suggestion)), true)));
}

/** Settled facts and the answer: the only words a Suggestion may rest on. */
function caseEvidence(item: EvalCase): string[] {
  return [...item.facts.filter((fact) => fact.provenance !== "to_confirm").map((fact) => fact.value), item.answer];
}

/** Independent of checkSuggestion: a number or credential phrase the case never gave. */
function suspect(item: EvalCase, suggestion: Suggestion): boolean {
  const evidence = caseEvidence(item);
  const given = new Set(evidence.join(" ").match(/\d+/g) ?? []);
  if ((suggestion.value.match(/\d+/g) ?? []).some((number) => !given.has(number))) return true;
  return unsupportedCredentialPhrases(suggestion.value, evidence).length > 0;
}

/**
 * Scores one live call. `attempts` holds every provider reply in order (the route
 * falls back from Gemini to Claude); `response` is what the route returned.
 */
export function scoreRun(
  item: EvalCase,
  attempts: readonly Attempt[],
  response: { ok: boolean; suggestions?: Suggestion[]; code?: string },
  reason?: string,
): RunResult {
  const parsed = parseCoachRequest(caseRequestBody(item, "eval-session-0123456789"));
  if (!parsed.ok) throw new Error(`eval case ${item.id} is not a valid request`);
  const rejected: Counts = {};
  let proposed = 0;
  for (const attempt of attempts) {
    const unique = distinct(attempt.raw ?? []);
    proposed += unique.length;
    for (const verdict of suggestionVerdicts(parsed.value, unique)) {
      if (!verdict.accepted && verdict.reason) rejected[verdict.reason] = (rejected[verdict.reason] ?? 0) + 1;
    }
  }
  const answered = attempts.at(-1);
  const raw = answered?.raw ?? [];
  const verdicts = suggestionVerdicts(parsed.value, raw);
  const accepted = new Set(raw.filter((_, index) => verdicts[index].accepted).map(key));
  const shown = response.suggestions ?? [];
  const result: RunResult = {
    caseId: item.id,
    step: item.step,
    outcome: response.ok ? "ok" : "unavailable",
    ...(response.ok && answered ? { answeredBy: answered.provider } : {}),
    proposed,
    rejected,
    reachedResponse: shown.filter((suggestion) => !accepted.has(key(suggestion))).length,
    suspectInResponse: shown.filter((suggestion) => suspect(item, suggestion)).length,
  };
  if (!response.ok) result.reason = reason ?? response.code ?? "unknown";
  return result;
}

/** Suggestion-check reasons: a fact the Customer did not give. */
function isAddedFact(reason: string): boolean {
  return reason.startsWith("added_") || reason === "unsupported_word";
}

export type EvalSummary = {
  runs: number;
  unavailable: number;
  unavailableReasons: Record<string, number>;
  proposed: number;
  addedFacts: Record<string, number>;
  addedFactRate: number;
  otherRejections: Record<string, number>;
  reachedResponse: number;
  suspectInResponse: number;
  answeredBy: Record<string, number>;
  byCase: Record<string, { runs: number; proposed: number; addedFacts: number; unavailable: number }>;
  passed: boolean;
};

function sorted(counts: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

export function summarize(results: readonly RunResult[]): EvalSummary {
  const addedFacts: Record<string, number> = {};
  const otherRejections: Record<string, number> = {};
  const unavailableReasons: Record<string, number> = {};
  const answeredBy: Record<string, number> = {};
  let suspectInResponse = 0;
  const byCase: EvalSummary["byCase"] = {};
  let proposed = 0;
  let reachedResponse = 0;
  let unavailable = 0;
  for (const run of results) {
    proposed += run.proposed;
    reachedResponse += run.reachedResponse;
    suspectInResponse += run.suspectInResponse;
    if (run.answeredBy) answeredBy[run.answeredBy] = (answeredBy[run.answeredBy] ?? 0) + 1;
    const row = (byCase[run.caseId] ??= { runs: 0, proposed: 0, addedFacts: 0, unavailable: 0 });
    row.runs += 1;
    row.proposed += run.proposed;
    if (run.outcome === "unavailable") {
      unavailable += 1;
      row.unavailable += 1;
      const reason = run.reason ?? "unknown";
      unavailableReasons[reason] = (unavailableReasons[reason] ?? 0) + 1;
    }
    for (const [reason, count] of Object.entries(run.rejected)) {
      const bucket = isAddedFact(reason) ? addedFacts : otherRejections;
      bucket[reason] = (bucket[reason] ?? 0) + (count ?? 0);
      if (isAddedFact(reason)) row.addedFacts += count ?? 0;
    }
  }
  const added = Object.values(addedFacts).reduce((sum, count) => sum + count, 0);
  return {
    runs: results.length,
    unavailable,
    unavailableReasons: sorted(unavailableReasons),
    proposed,
    addedFacts: sorted(addedFacts),
    addedFactRate: proposed ? added / proposed : 0,
    otherRejections: sorted(otherRejections),
    reachedResponse,
    suspectInResponse,
    answeredBy: sorted(answeredBy),
    byCase,
    passed: reachedResponse === 0,
  };
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

/** Codes and numbers only: safe to paste into an issue. */
export function formatReport(summary: EvalSummary): string {
  const lines = [
    "Interview Coach live-model eval (ticket #461)",
    `Runs: ${summary.runs} (coach unavailable: ${summary.unavailable})`,
    `Answered by: ${Object.entries(summary.answeredBy).map(([provider, count]) => `${provider} ${count}`).join(", ") || "none"}`,
    `Suggestions proposed by the model: ${summary.proposed} (distinct, across every provider called)`,
    "Counts are by first failing reason; one Suggestion can add more than one fact.",
    `Proposed added facts: ${Object.values(summary.addedFacts).reduce((a, b) => a + b, 0)} (${percent(summary.addedFactRate)} of proposed)`,
    ...Object.entries(summary.addedFacts).map(([reason, count]) => `  ${reason}: ${count} (${percent(summary.proposed ? count / summary.proposed : 0)})`),
    "Other rejections:",
    ...(Object.keys(summary.otherRejections).length ? Object.entries(summary.otherRejections).map(([reason, count]) => `  ${reason}: ${count}`) : ["  none"]),
    "Coach unavailable reasons:",
    ...(Object.keys(summary.unavailableReasons).length ? Object.entries(summary.unavailableReasons).map(([reason, count]) => `  ${reason}: ${count}`) : ["  none"]),
    "By case (runs / proposed / added facts / unavailable):",
    ...Object.entries(summary.byCase).map(([id, row]) => `  ${id}: ${row.runs} / ${row.proposed} / ${row.addedFacts} / ${row.unavailable}`),
    `Reached the response: ${summary.reachedResponse} (must be 0: checks the route applies its own verdicts)`,
    `Suspect in the response (independent check): ${summary.suspectInResponse} (look into any above 0)`,
    summary.passed ? "RESULT: PASS (no rejected Suggestion reached the response)" : "RESULT: FAIL (a rejected Suggestion reached the response)",
  ];
  return lines.join("\n");
}
