/**
 * What each tap on the interview screen records (ticket #462, ADR-0002).
 *
 * The screen turns a tap into reducer actions here, so the rules are tested
 * without a browser: nothing becomes a fact until the Customer types, taps or
 * confirms it, and a Suggestion changes nothing until they tap it.
 */
import type { CoachSuggestion } from "./coach-client";
import type { FactKind, InterviewAction, InterviewState, ResumeFact } from "./interview-state";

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
  const current = factsOf(state, kind);
  const removed = current.filter((fact) => !next.some((value) => sameValue(value, fact.value)));
  const added = next.filter((value, index) =>
    !current.some((fact) => sameValue(fact.value, value)) && next.findIndex((other) => sameValue(other, value)) === index);
  return [...drop(removed), ...added.map((value): InterviewAction => ({ type: "state", fact: { kind, value } }))];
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

/** Tapping a Suggestion confirms it. A chosen job title replaces the earlier one. */
export function confirmSuggestionActions(state: InterviewState, id: string): InterviewAction[] {
  const suggestion = state.suggestions.find((item) => item.id === id);
  if (!suggestion) return [];
  const replaced = suggestion.kind === "targetTitle" ? drop(factsOf(state, "targetTitle")) : [];
  return [...replaced, { type: "confirmSuggestion", id }];
}

/** Coach wording the Customer does not already have and is not already being offered. */
export function freshSuggestions(state: InterviewState, suggestions: CoachSuggestion[]): CoachSuggestion[] {
  return suggestions.filter((suggestion) =>
    !state.facts.some((fact) => fact.kind === suggestion.kind && sameValue(fact.value, suggestion.value))
    && !state.suggestions.some((open) => open.kind === suggestion.kind && sameValue(open.value, suggestion.value)));
}
