/**
 * What each tap on the interview screen records (ticket #462, ADR-0002).
 *
 * The screen turns a tap into reducer actions here, so the rules are tested
 * without a browser: nothing becomes a fact until the Customer types, taps or
 * confirms it, and a Suggestion changes nothing until they tap it.
 */
import type { CoachSuggestion } from "./coach-client";
import { interviewReducer, toConfirmItems, type FactKind, type InterviewAction, type InterviewState, type ResumeFact } from "./interview-state";

export function sameValue(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Resume-wide facts of one kind (not role facts), To-confirm items included. */
export function factsOf(state: InterviewState, kind: FactKind): ResumeFact[] {
  return state.facts.filter((fact) => fact.kind === kind && !fact.roleId);
}

function drop(facts: ResumeFact[]): InterviewAction[] {
  return facts.map((fact) => ({ type: "dropFact", id: fact.id }));
}

/** One-choice questions (trade, experience): the new answer replaces the old one. */
export function chooseOneActions(state: InterviewState, kind: FactKind, value: string): InterviewAction[] {
  return [...drop(factsOf(state, kind)), { type: "state", fact: { kind, value } }];
}

/** A chip list reports its whole new list; record only what was added or removed. */
export function setListActions(state: InterviewState, kind: FactKind, next: string[]): InterviewAction[] {
  return listChanges(factsOf(state, kind), next, kind);
}

function listChanges(current: ResumeFact[], next: string[], kind: FactKind, roleId?: string): InterviewAction[] {
  const removed = current.filter((fact) => !next.some((value) => sameValue(value, fact.value)));
  const added = next.filter((value, index) =>
    !current.some((fact) => sameValue(fact.value, value)) && next.findIndex((other) => sameValue(other, value)) === index);
  return [...drop(removed), ...added.map((value): InterviewAction => ({ type: "state", fact: roleId ? { kind, value, roleId } : { kind, value } }))];
}

/** Certifications and licenses cycle: off → I hold it → not sure (To-confirm) → off. */
export function cycleCredentialActions(state: InterviewState, kind: "certification" | "license", value: string): InterviewAction[] {
  const existing = factsOf(state, kind).find((fact) => sameValue(fact.value, value));
  if (!existing) return [{ type: "state", fact: { kind, value } }];
  if (existing.provenance !== "to_confirm") {
    return [{ type: "dropFact", id: existing.id }, { type: "markUnsure", fact: { kind, value: existing.value } }];
  }
  return [{ type: "dropFact", id: existing.id }];
}

/** The typed job title is the one target title; an empty box removes it. */
export function typeTitleActions(state: InterviewState, value: string): InterviewAction[] {
  const typed: InterviewAction[] = value.trim() ? [{ type: "state", fact: { kind: "targetTitle", value } }] : [];
  return [...drop(factsOf(state, "targetTitle")), ...typed];
}

/**
 * Tapping a Suggestion confirms it. A chosen job title replaces the earlier one, and
 * a date worked out from a length of time replaces that job's earlier date.
 */
export function confirmSuggestionActions(state: InterviewState, id: string): InterviewAction[] {
  const suggestion = state.suggestions.find((item) => item.id === id);
  if (!suggestion) return [];
  const replaced = suggestion.kind === "targetTitle"
    ? drop(factsOf(state, "targetTitle"))
    : suggestion.roleId && ONE_PER_ROLE.includes(suggestion.kind)
      ? drop(roleFactsOf(state, suggestion.roleId, suggestion.kind))
      : [];
  return [...replaced, { type: "confirmSuggestion", id }];
}

// ---- jobs (ticket #463) ------------------------------------------------------

/** A job has one employer, title, start and end; it can have many duties. */
const ONE_PER_ROLE: readonly FactKind[] = ["employer", "jobTitle", "startDate", "endDate"];

/** One job's facts of one kind, To-confirm items included. */
export function roleFactsOf(state: InterviewState, roleId: string, kind: FactKind): ResumeFact[] {
  return state.facts.filter((fact) => fact.roleId === roleId && fact.kind === kind);
}

/**
 * The Customer typed a job's employer, title or date. Their words replace the
 * earlier answer. A date the reducer cannot read is simply not recorded (no month
 * is ever guessed); marked unsure, the words are kept as a To-confirm item.
 */
export function roleFieldActions(state: InterviewState, roleId: string, kind: FactKind, value: string, unsure: boolean): InterviewAction[] {
  // "Not sure" with nothing typed still marks the gap, so it shows on the To-confirm checklist.
  const words = value.trim() ? value : unsure ? NOT_KNOWN : "";
  const typed: InterviewAction[] = words
    ? [{ type: unsure ? "markUnsure" : "state", fact: { kind, value: words, roleId } }]
    : [];
  return [...drop(roleFactsOf(state, roleId, kind)), ...typed];
}

/** What a To-confirm item holds when the Customer ticked "Not sure" and typed nothing. */
export const NOT_KNOWN = "Not known yet";

/**
 * The Customer left a date box holding words the rules cannot read as a date. No
 * month or year is guessed: their words are kept as a To-confirm item.
 */
export function keepUnreadableDateActions(state: InterviewState, roleId: string, kind: FactKind, typed: string): InterviewAction[] {
  if (!typed.trim() || roleFactsOf(state, roleId, kind).length) return [];
  return [{ type: "markUnsure", fact: { kind, value: typed, roleId } }];
}

/**
 * A Coach reply's duty rewordings for one job replace that job's open ones, so the
 * Customer never faces more than one reply's worth (at most three).
 */
export function dutyRewordingActions(state: InterviewState, roleId: string, suggestions: CoachSuggestion[]): InterviewAction[] {
  const dismiss: InterviewAction[] = state.suggestions
    .filter((open) => open.roleId === roleId && open.kind === "duty")
    .map((open) => ({ type: "dismissSuggestion", id: open.id }));
  const cleared = dismiss.reduce(interviewReducer, state);
  const fresh = freshSuggestions(cleared, suggestions.filter((s) => s.kind === "duty"), roleId).map((s) => ({ ...s, roleId }));
  return [...dismiss, ...(fresh.length ? [{ type: "receiveSuggestions", suggestions: fresh } as InterviewAction] : [])];
}

/** Duty types tapped on and off for one job. */
export function roleListActions(state: InterviewState, roleId: string, kind: FactKind, next: string[]): InterviewAction[] {
  return listChanges(roleFactsOf(state, roleId, kind), next, kind, roleId);
}

/** A duty in the Customer's own words, added once. */
export function addDutyActions(state: InterviewState, roleId: string, value: string): InterviewAction[] {
  const duty = value.trim();
  if (!duty || roleFactsOf(state, roleId, "duty").some((fact) => sameValue(fact.value, duty))) return [];
  return [{ type: "state", fact: { kind: "duty", value: duty, roleId } }];
}

/** Coach wording the Customer does not already have and is not already being offered. */
export function freshSuggestions(state: InterviewState, suggestions: CoachSuggestion[], roleId?: string): CoachSuggestion[] {
  // A job's wording is compared with that job's answers only; resume-wide wording with resume-wide answers.
  const sameScope = (item: { roleId?: string }) => item.roleId === roleId;
  return suggestions.filter((suggestion) =>
    !state.facts.some((fact) => sameScope(fact) && fact.kind === suggestion.kind && sameValue(fact.value, suggestion.value))
    && !state.suggestions.some((open) => sameScope(open) && open.kind === suggestion.kind && sameValue(open.value, suggestion.value)));
}

// ---- education (ticket #477) --------------------------------------------------

/** Schooling or training in the Customer's words, added once; unsure, it is a To-confirm item. */
export function addEducationActions(state: InterviewState, value: string, unsure: boolean): InterviewAction[] {
  const words = value.trim();
  if (!words || factsOf(state, "education").some((fact) => sameValue(fact.value, words))) return [];
  return [{ type: unsure ? "markUnsure" : "state", fact: { kind: "education", value: words } }];
}

// ---- To-confirm checklist (ticket #464) ---------------------------------------

export type SettleResult =
  | { ok: true; actions: InterviewAction[] }
  | { ok: false; reason: "not_found" | "empty" | "date" | "invalid" };

/** Kinds that hold one answer for the whole interview. */
const ONE_ANSWER: readonly FactKind[] = ["trade", "experienceLevel", "targetTitle"];

/**
 * The Customer settled a To-confirm item on the checklist, in their own words. The
 * reducer's rules decide what counts (one code path writes a fact): a date has to
 * be one it can read, so no month or year is ever guessed. One-answer kinds (and a
 * job's employer, title, start and end) keep one answer, so the settled one
 * replaces the earlier answer. A value the Customer already has is not added twice:
 * the item is dropped instead.
 */
export function settleItemActions(state: InterviewState, id: string, value: string): SettleResult {
  const item = state.facts.find((fact) => fact.id === id && fact.provenance === "to_confirm");
  if (!item) return { ok: false, reason: "not_found" };
  if (!value.trim() || sameValue(value, NOT_KNOWN)) return { ok: false, reason: "empty" };
  const settle: InterviewAction = { type: "settleToConfirm", id, value };
  const settled = interviewReducer(state, settle).facts.find((fact) => fact.id === id);
  if (!settled || settled.provenance === "to_confirm") {
    return { ok: false, reason: item.kind === "startDate" || item.kind === "endDate" ? "date" : "invalid" };
  }
  const sameScope = state.facts.filter((fact) => fact.id !== id && fact.kind === item.kind && fact.roleId === item.roleId);
  if (sameScope.some((fact) => fact.provenance !== "to_confirm" && sameValue(fact.value, settled.value))) {
    return { ok: true, actions: [{ type: "dropFact", id }] };
  }
  const replaced = ONE_ANSWER.includes(item.kind) || (item.roleId && ONE_PER_ROLE.includes(item.kind)) ? sameScope : [];
  return { ok: true, actions: [...drop(replaced), settle] };
}

/**
 * True when Continue on this step ends the interview: after the checklist, or after
 * contact when nothing is left to check (ticket #464).
 */
export function finishesInterview(state: InterviewState): boolean {
  return state.step === "confirm" || (state.step === "contact" && !toConfirmItems(state).length);
}
