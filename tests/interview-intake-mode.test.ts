/**
 * Which intake a visitor gets (ticket #462, ADR-0001).
 *
 * With the flag off, everyone gets the Guided wizard exactly as today. With it on,
 * only a new guided start for the first-slice trade gets the Interview session:
 * saved drafts (including uploads), guest wizard drafts and other trades never
 * reach the interview.
 *
 * TEST-ONLY DATA.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chooseIntakeMode, interviewStartTrade } from "../app/resume-builder/interview/intake-mode";

const NEW_START = { search: "", hasGuestWizardDraft: false, recalledTrade: null, interviewEnabled: true } as const;

test("flag off: the Guided wizard, whatever else is true", () => {
  assert.equal(chooseIntakeMode({ ...NEW_START, interviewEnabled: false }), "wizard");
  assert.equal(chooseIntakeMode({ ...NEW_START, interviewEnabled: false, search: "?trade=hvac" }), "wizard");
});

test("flag on: a new guided start gets the Interview session", () => {
  assert.equal(chooseIntakeMode(NEW_START), "interview");
  assert.equal(chooseIntakeMode({ ...NEW_START, search: "?utm_source=test-only" }), "interview");
});

test("a saved draft, upload drafts included, always opens in the wizard", () => {
  assert.equal(chooseIntakeMode({ ...NEW_START, search: "?resume_id=00000000-0000-4000-8000-000000000000" }), "wizard");
  assert.equal(chooseIntakeMode({ ...NEW_START, search: "?resume_id=" }), "wizard");
});

test("a guest who already has wizard answers in this browser keeps the wizard", () => {
  assert.equal(chooseIntakeMode({ ...NEW_START, hasGuestWizardDraft: true }), "wizard");
});

test("only HVAC & Refrigeration starts in the interview; other trades keep the wizard", () => {
  assert.equal(chooseIntakeMode({ ...NEW_START, search: "?trade=hvac" }), "interview");
  assert.equal(chooseIntakeMode({ ...NEW_START, search: "?trade=electrical" }), "wizard");
  assert.equal(chooseIntakeMode({ ...NEW_START, recalledTrade: "HVAC & Refrigeration" }), "interview");
  assert.equal(chooseIntakeMode({ ...NEW_START, recalledTrade: "Plumbing" }), "wizard");
});

test("an unreadable trade in the link is ignored, as the wizard ignores it", () => {
  assert.equal(chooseIntakeMode({ ...NEW_START, search: "?trade=not-a-trade" }), "interview");
});

test("the trade the customer already chose on a trade page starts picked (they can change it)", () => {
  assert.equal(interviewStartTrade({ search: "?trade=hvac", recalledTrade: null }), "HVAC & Refrigeration");
  assert.equal(interviewStartTrade({ search: "", recalledTrade: "HVAC & Refrigeration" }), "HVAC & Refrigeration");
  assert.equal(interviewStartTrade({ search: "", recalledTrade: null }), null);
  assert.equal(interviewStartTrade({ search: "?trade=not-a-trade", recalledTrade: null }), null);
  assert.equal(interviewStartTrade({ search: "?trade=electrical", recalledTrade: null }), null);
});
