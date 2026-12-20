/**
 * Which intake a visitor gets (ticket #462, ADR-0001).
 *
 * Flag off: the Guided wizard, exactly as today. Flag on: only a new guided start
 * for the first-slice trade opens the Interview session. A saved draft (uploads
 * included), wizard answers a guest already has in this browser, and other trades
 * always use the Guided wizard.
 */
import { resolveTradeParam } from "../trade-preselect";
import type { TradeTrack } from "../trade-content";
import { interviewSupportsTrade } from "./interview-handoff";

export type IntakeMode = "interview" | "wizard";

export function chooseIntakeMode(input: {
  /** window.location.search */
  search: string;
  hasGuestWizardDraft: boolean;
  /** Trade carried over from a trade page through the email sign-in link. */
  recalledTrade: TradeTrack | null;
  interviewEnabled: boolean;
}): IntakeMode {
  if (!input.interviewEnabled || input.hasGuestWizardDraft) return "wizard";
  const params = new URLSearchParams(input.search);
  if (params.has("resume_id")) return "wizard";
  const trade = resolveTradeParam(params.get("trade")) ?? input.recalledTrade;
  if (trade && !interviewSupportsTrade(trade)) return "wizard";
  return "interview";
}
