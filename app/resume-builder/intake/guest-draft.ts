/**
 * Guest start for the guided intake.
 *
 * A visitor who is not signed in can open the intake and answer the first two
 * steps (trade and experience level) before giving an email. Those two answers
 * are the only thing kept, in this browser, until the visitor saves with the
 * 6-digit email code. Nothing personal is stored here: no name, phone, email or
 * resume text. Every later step, and resume upload, needs a verified account,
 * so the server-side draft, the AI calls and the recovery webhook still only
 * ever see a verified email.
 */
import { EXPERIENCE_LEVELS, isTradeTrack, type ExperienceLevel, type TradeTrack } from "../trade-content";

/** Steps a guest may work before the save prompt: 0 = trade, 1 = experience. */
export const GUEST_STEP_LIMIT = 2;

const GUEST_DRAFT_KEY = "tradehustl3_guest_intake_v1";
/** Long enough to cover the email-code round trip, short enough to forget an abandoned visit. */
export const GUEST_DRAFT_TTL_MS = 1000 * 60 * 60 * 2;

export type GuestDraft = {
  trade: TradeTrack | "";
  experienceLevel: ExperienceLevel | "";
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

/** Only known trades, known experience levels and a guest-reachable step survive. */
export function sanitizeGuestDraft(value: unknown): GuestDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const trade = typeof record.trade === "string" && isTradeTrack(record.trade) ? record.trade : "";
  const experienceLevel = isExperienceLevel(record.experienceLevel) ? record.experienceLevel : "";
  const rawStep = typeof record.step === "number" && Number.isInteger(record.step) ? record.step : 0;
  const step = Math.min(Math.max(rawStep, 0), GUEST_STEP_LIMIT - 1);
  if (!trade && !experienceLevel) return null;
  return { trade, experienceLevel, step };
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
