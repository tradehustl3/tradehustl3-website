/**
 * The Interview state (ADR-0001, ADR-0002, spec #454 seam S2).
 *
 * Code owns the Interview steps and every Resume fact. The Coach only sends
 * Suggestions; a Suggestion becomes a fact only when the Customer confirms it, and
 * anything the Customer is unsure of becomes a To-confirm item, which is never
 * evidence and never prints. Contact details are kept apart from Resume facts so
 * they can never reach the Coach.
 *
 * Plain functions with no screen code. The state is plain JSON so a guest's
 * interview can be kept in the browser (R7).
 */
import { EXPERIENCE_LEVELS, isTradeTrack } from "../trade-content";

export const INTERVIEW_STATE_VERSION = 1;

/**
 * "education" (ticket #477) is the Customer's schooling and training in their own
 * words; it is never sent to the Coach.
 * "confirm" is the To-confirm checklist (ticket #464): the Customer settles or drops
 * each item they were unsure of before the resume is built. Items left unsettled
 * stay off the resume.
 */
export const INTERVIEW_STEPS = ["trade", "experience", "skills", "target-job", "work-history", "education", "contact", "confirm"] as const;
export type InterviewStep = (typeof INTERVIEW_STEPS)[number];

/** Facts that belong to the resume as a whole. */
export const SKILL_FACT_KINDS = [
  "certification",
  "license",
  "tool",
  "equipment",
  "technicalSkill",
  "software",
  "safety",
] as const;
/** Facts that belong to one role in the work history. */
export const ROLE_FACT_KINDS = ["employer", "jobTitle", "startDate", "endDate", "duty"] as const;

export type FactKind =
  | "trade"
  | "experienceLevel"
  | (typeof SKILL_FACT_KINDS)[number]
  | "targetTitle"
  | "education"
  | (typeof ROLE_FACT_KINDS)[number];

/** How the Customer gave a fact. See GLOSSARY.md. */
export type Provenance = "customer_stated" | "customer_confirmed" | "to_confirm";

export type ResumeFact = {
  id: string;
  kind: FactKind;
  value: string;
  provenance: Provenance;
  roleId?: string;
};

/** Wording offered by the Coach (or worked out by code). Not a fact until confirmed. */
export type Suggestion = { id: string; kind: FactKind; value: string; roleId?: string };

export type ContactField = "fullName" | "phone" | "email" | "cityState";
export type Contact = Partial<Record<ContactField, string>>;

export type InterviewState = {
  version: typeof INTERVIEW_STATE_VERSION;
  step: InterviewStep;
  facts: ResumeFact[];
  suggestions: Suggestion[];
  roles: string[];
  contact: Contact;
  nextId: number;
  /** Today's date (YYYY-MM-DD) as the screen last set it. Dates after it are refused. */
  today: string;
};

type FactInput = { kind: FactKind; value: string; roleId?: string };

export type InterviewAction =
  | { type: "advance" }
  | { type: "back" }
  /** The Customer typed or tapped an answer they hold to be true. */
  | { type: "state"; fact: FactInput }
  /** The Customer half-remembers it: recorded as a To-confirm item. */
  | { type: "markUnsure"; fact: FactInput }
  | { type: "receiveSuggestions"; suggestions: Omit<Suggestion, "id">[] }
  | { type: "confirmSuggestion"; id: string }
  | { type: "dismissSuggestion"; id: string }
  /** The Customer settles a To-confirm item with the value they are sure of. */
  | { type: "settleToConfirm"; id: string; value: string }
  | { type: "editFact"; id: string; value: string }
  | { type: "dropFact"; id: string }
  | { type: "addRole" }
  | { type: "removeRole"; roleId: string }
  | { type: "setContact"; field: ContactField; value: string }
  /** The screen sets this when it loads a kept interview, so a new year is accepted. */
  | { type: "setToday"; today: Date };

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** `today` is passed in, never read from the clock here, so the module stays pure. */
export function newInterview(today: Date): InterviewState {
  return {
    version: INTERVIEW_STATE_VERSION,
    step: "trade",
    facts: [],
    suggestions: [],
    roles: [],
    contact: {},
    nextId: 1,
    today: isoDay(today),
  };
}

function settled(fact: ResumeFact): boolean {
  return fact.provenance !== "to_confirm";
}

function settledValue(state: InterviewState, kind: FactKind): string | undefined {
  return state.facts.findLast((f) => f.kind === kind && settled(f))?.value;
}

/** What the current step still needs before the Customer can move on. */
export function missingForStep(state: InterviewState): string[] {
  switch (state.step) {
    case "trade": {
      const trade = settledValue(state, "trade");
      return trade && isTradeTrack(trade) ? [] : ["trade"];
    }
    case "experience": {
      const level = settledValue(state, "experienceLevel");
      return level && (EXPERIENCE_LEVELS as readonly string[]).includes(level) ? [] : ["experienceLevel"];
    }
    case "skills":
      // An unsure answer is enough to move on (owner decision, 2026-12-20): it stays a
      // To-confirm item, never prints and is never evidence, and is settled before checkout.
      return state.facts.some((f) => (SKILL_FACT_KINDS as readonly string[]).includes(f.kind)) ? [] : ["skill"];
    case "target-job":
      return settledValue(state, "targetTitle") ? [] : ["targetTitle"];
    case "work-history":
      // Substance is checked at generation; a Customer with no paid work can still go on.
      return [];
    case "education":
      // No answer needed: plenty of tradespeople have no schooling to list.
      return [];
    case "contact":
      return (["fullName", "phone", "cityState"] as const).filter((field) => !state.contact[field]?.trim());
    case "confirm":
      // Nothing is required: an item the Customer leaves unsettled simply stays off the resume.
      return [];
  }
}

/** Customer-stated and Customer-confirmed values only: what a Suggestion may rest on. */
export function evidence(state: InterviewState): string[] {
  return state.facts.filter(settled).map((f) => f.value);
}

export function toConfirmItems(state: InterviewState): ResumeFact[] {
  return state.facts.filter((f) => !settled(f));
}

export function roleFacts(state: InterviewState, roleId: string): ResumeFact[] {
  return state.facts.filter((f) => f.roleId === roleId);
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;
/** Full month names and their standard short forms. No other prefix is read as a month. */
const MONTH_BY_NAME = new Map<string, (typeof MONTHS)[number]>(
  MONTHS.flatMap((m) => [
    [m.toLowerCase(), m],
    [m.slice(0, 3).toLowerCase(), m],
    ...(m === "September" ? [["sept", m] as [string, (typeof MONTHS)[number]]] : []),
  ]),
);
const PRESENT_RE = /^(?:present|now|current(?:ly)?|still (?:there|here|working there|work there))$/i;

/**
 * Reads a date the Customer typed. Keeps their precision: "2021" stays a year and a
 * month appears only when they gave one. Returns null for anything vague, which the
 * screen asks about again or the Customer marks as unsure.
 */
export function parseStatedDate(raw: string, today?: Date): string | null {
  const text = raw.trim().replace(/\s+/g, " ");
  if (PRESENT_RE.test(text)) return "Present";
  const lastYear = today ? today.getUTCFullYear() : 2100;
  const year = (y: string) => (Number(y) >= 1950 && Number(y) <= lastYear ? y : null);
  const monthYear = (month: (typeof MONTHS)[number] | undefined, y: string) => {
    if (!month || !year(y)) return null;
    const afterToday = today && Number(y) === lastYear && MONTHS.indexOf(month) > today.getUTCMonth();
    return afterToday ? null : `${month} ${y}`;
  };
  let match = /^(\d{4})$/.exec(text);
  if (match) return year(match[1]);
  match = /^([a-z]+)\.? (\d{4})$/i.exec(text);
  if (match) return monthYear(MONTH_BY_NAME.get(match[1].toLowerCase()), match[2]);
  match = /^(\d{1,2})\/(\d{4})$/.exec(text);
  if (match) return monthYear(MONTHS[Number(match[1]) - 1], match[2]);
  return null;
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12,
};
/** Fails closed: any sign the Customer left. */
const LEFT_RE = /\b(?:not|no longer|never|left|quit|fired|laid off)\b|n't\b/i;
/** Fails closed: someone else is the one still there. */
const SOMEONE_ELSE_RE = /\b(?:is|are|he's|she's|they're) still\b/i;
/** "left in 2023", "quit in 2019", "until 2022": the year the Customer says the job ended. */
const ENDED_IN_RE = /\b(?:left|quit|ended|stopped|finished|until|till)(?: (?:in|around|about))? (\d{4})\b/i;
const LENGTH_RE = /\b(\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (years?|months?)\b( and a half)?/i;
const STILL_THERE_RE = /\b(?:still (?:there|here|work(?:ing)? there)|currently (?:there|work(?:ing)? there)|current job|to this day)\b/i;

/**
 * Turns a length of time into a year-only range, offered as Suggestions for the
 * Customer to confirm. No month is ever worked out.
 * - A job they still have: "about 2 years, still there" gives 2024 – Present.
 * - A past job with the year they left: "about 2 years, left in 2023" gives
 *   2021 – 2023. Whole years only, since with months the start year is uncertain.
 * Offers nothing when the length or the end cannot be read, the end year is after
 * today, or someone else is the one still there.
 */
export function durationSuggestions(text: string, today: Date, roleId: string): Omit<Suggestion, "id">[] {
  if (SOMEONE_ELSE_RE.test(text)) return [];
  const match = LENGTH_RE.exec(text);
  if (!match) return [];
  const count = /^\d+$/.test(match[1]) ? Number(match[1]) : NUMBER_WORDS[match[1].toLowerCase()];
  const ended = ENDED_IN_RE.exec(text);
  if (ended) {
    // Only whole years: with months or a half year the start could fall in either of two years.
    const endYear = Number(ended[1]);
    if (!/^year/i.test(match[2]) || match[3] || !count || count > 50) return [];
    if (endYear < 1950 || endYear > today.getUTCFullYear()) return [];
    return [
      { kind: "startDate", value: String(endYear - count), roleId },
      { kind: "endDate", value: String(endYear), roleId },
    ];
  }
  if (!STILL_THERE_RE.test(text) || LEFT_RE.test(text)) return [];
  let months = /^year/i.test(match[2]) ? count * 12 : count;
  if (match[3]) months += /^year/i.test(match[2]) ? 6 : 0;
  if (!months || months > 50 * 12) return [];
  const startYear = Math.floor((today.getUTCFullYear() * 12 + today.getUTCMonth() - months) / 12);
  return [
    { kind: "startDate", value: String(startYear), roleId },
    { kind: "endDate", value: "Present", roleId },
  ];
}

const DATE_KINDS: readonly FactKind[] = ["startDate", "endDate"];

/**
 * The one place a typed value becomes a stored value. Dates must be readable, and a
 * start date cannot be "Present". A To-confirm item keeps whatever the Customer typed:
 * it never prints and is never evidence.
 */
function normalizeValue(kind: FactKind, raw: string, provenance: Provenance, today: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (provenance === "to_confirm" || !DATE_KINDS.includes(kind)) return value;
  const date = parseStatedDate(value, new Date(`${today}T00:00:00Z`));
  return date && !(kind === "startDate" && date === "Present") ? date : null;
}

function cleanInput(state: InterviewState, input: FactInput, provenance: Provenance): FactInput | null {
  const value = normalizeValue(input.kind, input.value, provenance, state.today);
  if (!value) return null;
  const isRoleKind = (ROLE_FACT_KINDS as readonly string[]).includes(input.kind);
  if (isRoleKind !== Boolean(input.roleId)) return null;
  if (input.roleId && !state.roles.includes(input.roleId)) return null;
  return { ...input, value };
}

/**
 * True when a fact read back from storage passes the same rules a typed one does
 * (the one code path that writes a fact), unchanged by them.
 */
export function acceptsFact(state: InterviewState, fact: ResumeFact): boolean {
  const clean = cleanInput(state, { kind: fact.kind, value: fact.value, roleId: fact.roleId }, fact.provenance);
  return clean !== null && clean.value === fact.value;
}

function addFact(state: InterviewState, input: FactInput, provenance: Provenance): InterviewState {
  const clean = cleanInput(state, input, provenance);
  if (!clean) return state;
  const fact: ResumeFact = { id: `f${state.nextId}`, kind: clean.kind, value: clean.value, provenance };
  if (clean.roleId) fact.roleId = clean.roleId;
  return { ...state, facts: [...state.facts, fact], nextId: state.nextId + 1 };
}

/**
 * Editing keeps a To-confirm item To-confirm; only settleToConfirm (provenance
 * "customer_stated") turns it into a fact.
 */
function updateFact(state: InterviewState, id: string, value: string, provenance?: Provenance): InterviewState {
  const fact = state.facts.find((f) => f.id === id);
  if (!fact) return state;
  const next = provenance ?? (fact.provenance === "to_confirm" ? "to_confirm" : "customer_stated");
  const clean = normalizeValue(fact.kind, value, next, state.today);
  if (!clean) return state;
  return {
    ...state,
    facts: state.facts.map((f) => (f.id === id ? { ...f, value: clean, provenance: next } : f)),
  };
}

function moveStep(state: InterviewState, by: 1 | -1): InterviewState {
  const index = INTERVIEW_STEPS.indexOf(state.step) + by;
  if (index < 0 || index >= INTERVIEW_STEPS.length) return state;
  return { ...state, step: INTERVIEW_STEPS[index] };
}

export function interviewReducer(state: InterviewState, action: InterviewAction): InterviewState {
  switch (action.type) {
    case "advance":
      return missingForStep(state).length ? state : moveStep(state, 1);
    case "back":
      return moveStep(state, -1);
    case "state":
      return addFact(state, action.fact, "customer_stated");
    case "markUnsure":
      return addFact(state, action.fact, "to_confirm");
    case "receiveSuggestions": {
      let nextId = state.nextId;
      const incoming: Suggestion[] = [];
      for (const raw of action.suggestions) {
        const clean = cleanInput(state, raw, "customer_confirmed");
        if (!clean) continue;
        incoming.push({ ...clean, id: `s${nextId++}` });
      }
      return { ...state, suggestions: [...state.suggestions, ...incoming], nextId };
    }
    case "confirmSuggestion": {
      const suggestion = state.suggestions.find((s) => s.id === action.id);
      if (!suggestion) return state;
      const rest = { ...state, suggestions: state.suggestions.filter((s) => s.id !== action.id) };
      return addFact(rest, { kind: suggestion.kind, value: suggestion.value, roleId: suggestion.roleId }, "customer_confirmed");
    }
    case "dismissSuggestion":
      return { ...state, suggestions: state.suggestions.filter((s) => s.id !== action.id) };
    case "settleToConfirm":
      return state.facts.some((f) => f.id === action.id && !settled(f)) ? updateFact(state, action.id, action.value, "customer_stated") : state;
    case "editFact":
      return updateFact(state, action.id, action.value);
    case "dropFact":
      return { ...state, facts: state.facts.filter((f) => f.id !== action.id) };
    case "addRole":
      return { ...state, roles: [...state.roles, `r${state.nextId}`], nextId: state.nextId + 1 };
    case "removeRole":
      return {
        ...state,
        roles: state.roles.filter((r) => r !== action.roleId),
        facts: state.facts.filter((f) => f.roleId !== action.roleId),
        suggestions: state.suggestions.filter((s) => s.roleId !== action.roleId),
      };
    case "setContact":
      return { ...state, contact: { ...state.contact, [action.field]: action.value.trim() } };
    case "setToday":
      return { ...state, today: isoDay(action.today) };
  }
}
