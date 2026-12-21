/**
 * The interview record kept in this browser (ticket #462, spec #454).
 *
 * Like the guided wizard's guest draft (guest-draft.ts): kept for a day, bounded,
 * and checked field by field on load, because anything in localStorage may have
 * been changed. It keeps the Customer's facts (To-confirm items included, so the
 * checklist in #464 can show them), the 18+ and AI-notice tap, a random Coach
 * session ID, the pasted job posting, and the draft ID once a signed-in Customer
 * has a server draft. Contact details are never kept here.
 */
import { GUEST_DRAFT_TTL_MS } from "../intake/guest-draft";
import {
  INTERVIEW_STATE_VERSION,
  INTERVIEW_STEPS,
  ROLE_FACT_KINDS,
  SKILL_FACT_KINDS,
  acceptsFact,
  interviewReducer,
  newInterview,
  type FactKind,
  type InterviewState,
  type Provenance,
  type ResumeFact,
  type Suggestion,
} from "./interview-state";

export const INTERVIEW_RECORD_KEY = "tradehustl3_interview_v1";
/** Same lifetime as the guest draft: a visitor who stops and comes back the same day. */
export const INTERVIEW_RECORD_TTL_MS = GUEST_DRAFT_TTL_MS;

export type InterviewRecord = {
  state: InterviewState;
  /** The Customer tapped "I'm 18 or older" after reading the AI notice (ADR-0005). */
  consent: boolean;
  /** Random ID for the Coach's per-session limit. Not linked to the Customer. */
  sessionId: string;
  /** Job posting pasted on the target-job card. Target information, not a fact. */
  posting: string;
  /** Server draft created for a signed-in Customer, or "". */
  resumeId: string;
  /**
   * The answers went on to the Guided wizard. Kept so the To-confirm checklist
   * (#464) can still show them; a new interview starts fresh instead of reusing it.
   */
  handedOff: boolean;
  /**
   * Jobs whose one Coach follow-up question was already asked (ticket #476), so a
   * reload never asks again. Absent in records saved before #476.
   */
  followUpRoles?: string[];
};

/** True when this job's one Coach follow-up question was already asked. */
export function followUpAskedFor(record: InterviewRecord, roleId: string): boolean {
  return record.followUpRoles?.includes(roleId) ?? false;
}

/** The record with this job marked as asked, each job once. */
export function withFollowUpAsked(record: InterviewRecord, roleId: string): InterviewRecord {
  if (followUpAskedFor(record, roleId)) return record;
  return { ...record, followUpRoles: [...(record.followUpRoles ?? []), roleId] };
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const FACT_KINDS: readonly FactKind[] = [
  "trade",
  "experienceLevel",
  ...SKILL_FACT_KINDS,
  "targetTitle",
  "education",
  ...ROLE_FACT_KINDS,
];
const PROVENANCES: readonly Provenance[] = ["customer_stated", "customer_confirmed", "to_confirm"];
const MAX_FACTS = 120;
const MAX_SUGGESTIONS = 40;
const MAX_ROLES = 10;
const MAX_VALUE = 160;
const MAX_POSTING = 20_000;
const SESSION_ID = /^[A-Za-z0-9_-]{16,64}$/;
const RESUME_ID = /^[A-Za-z0-9-]{8,64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A random ID for the Coach's per-session limit (no link to the Customer). */
export function randomSessionId(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function newInterviewRecord(today: Date, sessionId: string = randomSessionId()): InterviewRecord {
  return { state: newInterview(today), consent: false, sessionId, posting: "", resumeId: "", handedOff: false };
}

function storage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function cleanValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= MAX_VALUE ? trimmed : null;
}

function cleanFact(value: unknown, roles: string[]): ResumeFact | null {
  const source = record(value);
  if (!source) return null;
  const kind = source.kind as FactKind;
  const provenance = source.provenance as Provenance;
  const text = cleanValue(source.value);
  if (typeof source.id !== "string" || !/^f\d+$/.test(source.id)) return null;
  if (!FACT_KINDS.includes(kind) || !PROVENANCES.includes(provenance) || !text) return null;
  const isRoleKind = (ROLE_FACT_KINDS as readonly string[]).includes(kind);
  const roleId = typeof source.roleId === "string" ? source.roleId : undefined;
  if (isRoleKind !== Boolean(roleId) || (roleId && !roles.includes(roleId))) return null;
  const fact: ResumeFact = { id: source.id, kind, value: text, provenance };
  if (roleId) fact.roleId = roleId;
  return fact;
}

function cleanSuggestion(value: unknown, roles: string[]): Suggestion | null {
  const source = record(value);
  if (!source) return null;
  const kind = source.kind as FactKind;
  const text = cleanValue(source.value);
  if (typeof source.id !== "string" || !/^s\d+$/.test(source.id) || !FACT_KINDS.includes(kind) || !text) return null;
  const roleId = typeof source.roleId === "string" ? source.roleId : undefined;
  if (roleId && !roles.includes(roleId)) return null;
  const suggestion: Suggestion = { id: source.id, kind, value: text };
  if (roleId) suggestion.roleId = roleId;
  return suggestion;
}

function cleanState(value: unknown): InterviewState | null {
  const source = record(value);
  if (!source || source.version !== INTERVIEW_STATE_VERSION) return null;
  if (!(INTERVIEW_STEPS as readonly unknown[]).includes(source.step)) return null;
  if (typeof source.today !== "string" || !DAY.test(source.today)) return null;
  const roles = (Array.isArray(source.roles) ? source.roles : [])
    .filter((role): role is string => typeof role === "string" && /^r\d+$/.test(role))
    .slice(0, MAX_ROLES);
  const today = source.today;
  // Rules a loaded fact must pass are the reducer's own (dates must be readable, and so on).
  const ruleState: InterviewState = { ...newInterview(new Date(`${today}T00:00:00Z`)), roles };
  const seen = new Set<string>();
  const firstOfId = <T extends { id: string }>(item: T) => (seen.has(item.id) ? false : (seen.add(item.id), true));
  const facts = (Array.isArray(source.facts) ? source.facts : [])
    .map((fact) => cleanFact(fact, roles))
    .filter((fact): fact is ResumeFact => fact !== null && acceptsFact(ruleState, fact))
    // A repeated ID would let one tap remove two answers.
    .filter(firstOfId)
    .slice(0, MAX_FACTS);
  const suggestions = (Array.isArray(source.suggestions) ? source.suggestions : [])
    .map((suggestion) => cleanSuggestion(suggestion, roles))
    .filter((suggestion): suggestion is Suggestion => suggestion !== null)
    .filter(firstOfId)
    .slice(0, MAX_SUGGESTIONS);
  // IDs must never repeat, whatever the stored counter says.
  const used = [...facts.map((f) => f.id), ...suggestions.map((s) => s.id), ...roles].map((id) => Number(id.slice(1)));
  const stored = typeof source.nextId === "number" && Number.isInteger(source.nextId) ? source.nextId : 1;
  const nextId = Math.max(stored, 1, ...used.map((id) => id + 1));
  return {
    version: INTERVIEW_STATE_VERSION,
    step: source.step as InterviewState["step"],
    facts,
    suggestions,
    roles,
    contact: {},
    nextId,
    today,
  };
}

/** Only a known, well-formed interview survives; anything else is null. */
export function sanitizeInterviewRecord(value: unknown): InterviewRecord | null {
  const source = record(value);
  if (!source) return null;
  const state = cleanState(source.state);
  if (!state) return null;
  return {
    state,
    consent: source.consent === true,
    sessionId: typeof source.sessionId === "string" && SESSION_ID.test(source.sessionId) ? source.sessionId : randomSessionId(),
    posting: typeof source.posting === "string" ? source.posting.slice(0, MAX_POSTING) : "",
    resumeId: typeof source.resumeId === "string" && RESUME_ID.test(source.resumeId) ? source.resumeId : "",
    handedOff: source.handedOff === true,
    // Only jobs that still exist; a removed job is forgotten.
    ...followUpRolesFrom(source.followUpRoles, state.roles),
  };
}

function followUpRolesFrom(value: unknown, roles: readonly string[]): Pick<InterviewRecord, "followUpRoles"> {
  if (!Array.isArray(value)) return {};
  const kept = roles.filter((role) => value.includes(role));
  return kept.length ? { followUpRoles: kept } : {};
}

/**
 * Whether a kept interview may be shown to this visitor. A guest gets their guest
 * answers back, as the wizard's guest draft does. A signed-in visitor gets one
 * back only when it is their own draft and still an unpaid draft, so someone
 * signing in on a shared computer never inherits another visitor's answers.
 * A handed-off interview is never reused: a new interview starts fresh.
 */
export function reusableRecord(
  stored: InterviewRecord | null,
  visitor: { signedIn: boolean; draftOpen: boolean },
): stored is InterviewRecord {
  if (!stored || stored.handedOff) return false;
  if (stored.resumeId) return visitor.signedIn && visitor.draftOpen;
  return !visitor.signedIn;
}

/**
 * A guest finished the four guest steps, was handed to the wizard's email save and
 * has now saved: the same interview picks up at work history on the new draft
 * (ticket #463). Anything else (another step, a record already on a draft, a bad
 * draft ID) is null, and the wizard simply carries on.
 */
export function resumeAfterSave(stored: InterviewRecord | null, resumeId: string): InterviewRecord | null {
  if (!stored || !stored.handedOff || stored.resumeId || stored.state.step !== "target-job" || !RESUME_ID.test(resumeId)) return null;
  const state = interviewReducer(stored.state, { type: "advance" });
  if (state.step !== "work-history") return null;
  return { ...stored, state, resumeId, handedOff: false };
}

export function saveInterviewRecord(value: InterviewRecord, store: StorageLike | null = storage(), now = Date.now()): void {
  const clean = sanitizeInterviewRecord(value);
  if (!store || !clean) return;
  try {
    store.setItem(INTERVIEW_RECORD_KEY, JSON.stringify({ ...clean, savedAt: now }));
  } catch {
    // Storage full or disabled: the Customer keeps working on this page.
  }
}

export function loadInterviewRecord(store: StorageLike | null = storage(), now = Date.now()): InterviewRecord | null {
  if (!store) return null;
  try {
    const raw = store.getItem(INTERVIEW_RECORD_KEY);
    if (!raw) return null;
    const parsed = record(JSON.parse(raw));
    const savedAt = typeof parsed?.savedAt === "number" ? parsed.savedAt : 0;
    if (!parsed || !savedAt || now - savedAt > INTERVIEW_RECORD_TTL_MS || savedAt - now > 60_000) {
      store.removeItem(INTERVIEW_RECORD_KEY);
      return null;
    }
    return sanitizeInterviewRecord(parsed);
  } catch {
    return null;
  }
}

export function clearInterviewRecord(store: StorageLike | null = storage()): void {
  try {
    store?.removeItem(INTERVIEW_RECORD_KEY);
  } catch {
    // Nothing to clear.
  }
}
