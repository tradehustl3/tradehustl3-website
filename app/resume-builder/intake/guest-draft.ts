/**
 * Guest start for the guided intake.
 *
 * A visitor who is not signed in can work the first four steps (trade,
 * experience level, skills/tools/certifications, target job) before giving an
 * email. Those answers are kept only in this browser until the visitor saves
 * with the 6-digit email code. No contact details are stored here: no name,
 * phone, email, work history or resume text (those steps come after the save).
 * Resume upload and every later step need a verified account, so the
 * server-side draft, the AI calls and the recovery webhook still only ever see
 * a verified email.
 */
import { EXPERIENCE_LEVELS, STEP, isTradeTrack, type ExperienceLevel, type TradeTrack } from "../trade-content";

/** Steps a guest may work before the save prompt: trade, experience, field value, target job. */
export const GUEST_STEP_LIMIT = STEP["work-history"];

const GUEST_DRAFT_KEY = "tradehustl3_guest_intake_v1";
/** Covers a visitor who stops and comes back the same day; abandoned visits are forgotten after that. */
export const GUEST_DRAFT_TTL_MS = 1000 * 60 * 60 * 24;

const LIST_MAX_ITEMS = 60;
const ITEM_MAX_LENGTH = 160;
const SHORT_TEXT_MAX = 160;
const LONG_TEXT_MAX = 4000;
const POSTING_MAX = 20000;

export type GuestFieldValue = {
  certifications: string[];
  licenses: string;
  tools: string[];
  equipmentSystems: string[];
  technicalSkills: string[];
  software: string[];
  safety: string[];
};

export type GuestTargetJob = { title: string; company: string; location: string; posting: string };

export type GuestDraft = {
  trade: TradeTrack | "";
  experienceLevel: ExperienceLevel | "";
  fieldValue?: GuestFieldValue;
  education?: string;
  additionalDetails?: string;
  targetJob?: GuestTargetJob;
  step: number;
};

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function storage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isExperienceLevel(value: unknown): value is ExperienceLevel {
  return typeof value === "string" && (EXPERIENCE_LEVELS as readonly string[]).includes(value);
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function list(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "").slice(0, LIST_MAX_ITEMS).map((item) => item.slice(0, ITEM_MAX_LENGTH))
    : [];
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function sanitizeFieldValue(value: unknown): GuestFieldValue {
  const source = record(value);
  return {
    certifications: list(source.certifications),
    licenses: text(source.licenses, LONG_TEXT_MAX),
    tools: list(source.tools),
    equipmentSystems: list(source.equipmentSystems),
    technicalSkills: list(source.technicalSkills),
    software: list(source.software),
    safety: list(source.safety),
  };
}

function sanitizeTargetJob(value: unknown): GuestTargetJob {
  const source = record(value);
  return {
    title: text(source.title, SHORT_TEXT_MAX),
    company: text(source.company, SHORT_TEXT_MAX),
    location: text(source.location, SHORT_TEXT_MAX),
    posting: text(source.posting, POSTING_MAX),
  };
}

function fieldValueHasAny(fieldValue: GuestFieldValue): boolean {
  return Object.values(fieldValue).some((entry) => (Array.isArray(entry) ? entry.length > 0 : entry.trim() !== ""));
}

/** Only known trades, known experience levels, bounded guest-step answers and a guest-reachable step survive. */
export function sanitizeGuestDraft(value: unknown): GuestDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const trade = typeof source.trade === "string" && isTradeTrack(source.trade) ? source.trade : "";
  const experienceLevel = isExperienceLevel(source.experienceLevel) ? source.experienceLevel : "";
  const rawStep = typeof source.step === "number" && Number.isInteger(source.step) ? source.step : 0;
  const step = Math.min(Math.max(rawStep, 0), GUEST_STEP_LIMIT - 1);
  const fieldValue = sanitizeFieldValue(source.fieldValue);
  const education = text(source.education, LONG_TEXT_MAX);
  const additionalDetails = text(source.additionalDetails, LONG_TEXT_MAX);
  const targetJob = sanitizeTargetJob(source.targetJob);
  const hasTarget = Object.values(targetJob).some((entry) => entry.trim() !== "");
  if (!trade && !experienceLevel && !fieldValueHasAny(fieldValue) && !education.trim() && !additionalDetails.trim() && !hasTarget) return null;
  return { trade, experienceLevel, fieldValue, education, additionalDetails, targetJob, step };
}

export function saveGuestDraft(draft: GuestDraft, store: StorageLike | null = storage(), now = Date.now()): void {
  const clean = sanitizeGuestDraft(draft);
  if (!store) return;
  try {
    if (!clean) store.removeItem(GUEST_DRAFT_KEY);
    else store.setItem(GUEST_DRAFT_KEY, JSON.stringify({ ...clean, savedAt: now }));
  } catch {
    // Storage full or disabled: the guest simply keeps working on this page.
  }
}

export function loadGuestDraft(store: StorageLike | null = storage(), now = Date.now()): GuestDraft | null {
  if (!store) return null;
  try {
    const raw = store.getItem(GUEST_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const savedAt = typeof parsed.savedAt === "number" ? parsed.savedAt : 0;
    if (!savedAt || now - savedAt > GUEST_DRAFT_TTL_MS || savedAt - now > 60_000) {
      store.removeItem(GUEST_DRAFT_KEY);
      return null;
    }
    return sanitizeGuestDraft(parsed);
  } catch {
    return null;
  }
}

export function clearGuestDraft(store: StorageLike | null = storage()): void {
  try {
    store?.removeItem(GUEST_DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}
