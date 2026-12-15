import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  GUEST_DRAFT_TTL_MS,
  GUEST_STEP_LIMIT,
  clearGuestDraft,
  loadGuestDraft,
  sanitizeGuestDraft,
  saveGuestDraft,
} from "../app/resume-builder/intake/guest-draft";
import { STEP, WIZARD_STEPS } from "../app/resume-builder/trade-content";
import { WIZARD_VERSION, currentLastStep, emptyWizardData, fromIntake, toIntake } from "../app/resume-builder/intake/wizard-data";

// Guest start (Dec 4 2026, widened Dec 6 2026): visitors work trade, experience,
// skills/tools/certifications and target job before giving an email, then save
// with the 6-digit code. These tests pin the privacy and account boundaries.

function memoryStore() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
    removeItem: (key: string) => { map.delete(key); },
  };
}

const NOW = Date.parse("2026-12-04T12:00:00.000Z");

const EMPTY_FIELDS = { certifications: [], licenses: "", tools: [], equipmentSystems: [], technicalSkills: [], software: [], safety: [] };
const EMPTY_TARGET = { title: "", company: "", location: "", posting: "" };
const draftOf = (partial: Record<string, unknown>) => ({
  trade: "", experienceLevel: "", fieldValue: EMPTY_FIELDS, education: "", additionalDetails: "", targetJob: EMPTY_TARGET, step: 0, ...partial,
});

test("guests work the four steps before work history, and nothing after", () => {
  assert.equal(GUEST_STEP_LIMIT, 4);
  assert.equal(GUEST_STEP_LIMIT, STEP["work-history"]);
  assert.deepEqual(WIZARD_STEPS.slice(0, GUEST_STEP_LIMIT).map((step) => step.key), ["trade", "experience", "field-value", "target-job"]);
  assert.equal(GUEST_DRAFT_TTL_MS, 24 * 60 * 60 * 1000);
});

test("a guest draft keeps only known values from the guest steps and a guest step", () => {
  assert.deepEqual(
    sanitizeGuestDraft({ trade: "Electrical", experienceLevel: "1–2 years", step: 1 }),
    draftOf({ trade: "Electrical", experienceLevel: "1–2 years", step: 1 }),
  );
  // Unknown values are dropped and later steps are clamped to the last guest step.
  assert.deepEqual(
    sanitizeGuestDraft({ trade: "Electrical", experienceLevel: "forever", step: 5 }),
    draftOf({ trade: "Electrical", step: GUEST_STEP_LIMIT - 1 }),
  );
  const kept = sanitizeGuestDraft({
    trade: "HVAC & Refrigeration",
    experienceLevel: "1–2 years",
    fieldValue: { certifications: ["EPA 608 Universal", 7, ""], tools: ["Manifold gauges"], licenses: "None yet" },
    education: "HVAC certificate",
    targetJob: { title: "HVAC Technician", company: "ABC Mechanical", location: "Atlanta, GA", posting: "Seeking a tech" },
    step: 3,
  });
  assert.deepEqual(kept?.fieldValue?.certifications, ["EPA 608 Universal"]);
  assert.deepEqual(kept?.fieldValue?.tools, ["Manifold gauges"]);
  assert.equal(kept?.targetJob?.title, "HVAC Technician");
  assert.equal(kept?.step, 3);
  // Lengths are bounded so a pasted posting cannot fill the browser's storage.
  const long = sanitizeGuestDraft({ trade: "Electrical", targetJob: { posting: "x".repeat(50_000), title: "y".repeat(500) }, fieldValue: { tools: Array(200).fill("drill") } });
  assert.equal(long?.targetJob?.posting.length, 20_000);
  assert.equal(long?.targetJob?.title.length, 160);
  assert.equal(long?.fieldValue?.tools.length, 60);
  assert.equal(sanitizeGuestDraft({ trade: "Astronaut", experienceLevel: "nope" }), null);
  assert.equal(sanitizeGuestDraft(null), null);
  assert.equal(sanitizeGuestDraft(["Electrical"]), null);
});

test("a guest draft never stores contact details or work history, even if they are passed in", () => {
  const store = memoryStore();
  const withExtras = {
    trade: "Plumbing",
    experienceLevel: "Less than 1 year",
    step: 1,
    email: "someone@example.com",
    fullName: "Jordan Vega",
    phone: "555-0100",
    contact: { fullName: "Jordan Vega", phone: "555-0100", email: "someone@example.com", cityState: "Macon, GA" },
    roles: [{ employer: "Vega Plumbing Co", jobTitle: "Helper" }],
    summaryNotes: "Jordan is reliable",
    sourceResumeText: "Jordan Vega resume",
  } as unknown as Parameters<typeof saveGuestDraft>[0];
  saveGuestDraft(withExtras, store, NOW);
  const raw = [...store.map.values()].join("");
  assert.doesNotMatch(raw, /@|Jordan|555|Vega|Macon/);
  assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), ["additionalDetails", "education", "experienceLevel", "fieldValue", "savedAt", "step", "targetJob", "trade"]);
  assert.deepEqual(loadGuestDraft(store, NOW), draftOf({ trade: "Plumbing", experienceLevel: "Less than 1 year", step: 1 }));
});

test("a guest draft expires after a day, ignores clock skew and can be cleared", () => {
  const store = memoryStore();
  saveGuestDraft(draftOf({ trade: "Welding & Fabrication" }) as Parameters<typeof saveGuestDraft>[0], store, NOW);
  assert.deepEqual(loadGuestDraft(store, NOW + GUEST_DRAFT_TTL_MS - 1), draftOf({ trade: "Welding & Fabrication" }));
  assert.equal(loadGuestDraft(store, NOW + GUEST_DRAFT_TTL_MS + 1), null);
  assert.equal(store.map.size, 0, "an expired draft is removed");

  saveGuestDraft({ trade: "Welding & Fabrication", experienceLevel: "", step: 0 }, store, NOW + 10 * 60_000);
  assert.equal(loadGuestDraft(store, NOW), null, "a draft from the future is not trusted");

  saveGuestDraft({ trade: "Welding & Fabrication", experienceLevel: "", step: 0 }, store, NOW);
  clearGuestDraft(store);
  assert.equal(loadGuestDraft(store, NOW), null);

  store.map.set("tradehustl3_guest_intake_v1", "{not json");
  assert.equal(loadGuestDraft(store, NOW), null);
  // An empty draft removes the stored copy instead of saving a blank one.
  saveGuestDraft({ trade: "Welding & Fabrication", experienceLevel: "", step: 0 }, store, NOW);
  saveGuestDraft({ trade: "", experienceLevel: "", step: 0 }, store, NOW);
  assert.equal(store.map.size, 0);
  // A draft written by the previous release (trade and experience only) still loads.
  store.map.set("tradehustl3_guest_intake_v1", JSON.stringify({ trade: "Electrical", experienceLevel: "1–2 years", step: 1, savedAt: NOW }));
  assert.deepEqual(loadGuestDraft(store, NOW), draftOf({ trade: "Electrical", experienceLevel: "1–2 years", step: 1 }));
  // No storage (private mode, server render) is a no-op, not an error.
  saveGuestDraft({ trade: "Welding & Fabrication", experienceLevel: "", step: 0 }, null, NOW);
  assert.equal(loadGuestDraft(null, NOW), null);
});

test("drafts saved in the old step order resume at their first unfinished step", () => {
  // Old order: trade 0, experience 1, work history 2, field value 3, target job 4, review 5, generate 6.
  const legacy = [0, 1, 2, 3, 4, 5, 6].map((step) => currentLastStep(step, 4));
  assert.deepEqual(legacy, [STEP.trade, STEP.experience, STEP["field-value"], STEP["field-value"], STEP["target-job"], STEP.review, STEP.generate]);
  assert.equal(currentLastStep(3, undefined), STEP["field-value"], "drafts without a version are old-order drafts");
  // Current drafts keep their step; bad values fall back to the start.
  assert.equal(currentLastStep(4, WIZARD_VERSION), STEP["work-history"]);
  assert.equal(currentLastStep(9, WIZARD_VERSION), 0);
  assert.equal(currentLastStep("x", 4), 0);
  const saved = toIntake({ ...emptyWizardData(), lastStep: STEP["target-job"] }, "smoke-test@tradehustl3.invalid");
  assert.equal((saved.meta as { wizardVersion: number }).wizardVersion, WIZARD_VERSION);
  assert.equal(fromIntake(saved, { trade: "Electrical", title: "", posting: "", fullName: null }).lastStep, STEP["target-job"]);
});

const wizard = readFileSync(new URL("../app/resume-builder/intake/wizard.tsx", import.meta.url), "utf8");
const accountStart = readFileSync(new URL("../app/resume-builder/account-start.tsx", import.meta.url), "utf8");

test("signed-out visitors get the guest start instead of a redirect, and stop at the save prompt", () => {
  const signedOut = wizard.slice(wizard.indexOf("meResponse.status === 401"), wizard.indexOf("const account = (await meResponse.json())"));
  assert.match(signedOut, /setGuest\(true\)/);
  assert.match(signedOut, /trackResumeGuestIntakeStarted\(\)/);
  assert.doesNotMatch(signedOut, /location\.(replace|assign)/);
  assert.doesNotMatch(signedOut, /fetch\(/, "nothing reaches the server for a guest");
  // Continue past the guest steps, jumping ahead, and uploading all open the save prompt.
  assert.match(wizard, /if \(guest\) \{\s*if \(step \+ 1 >= GUEST_STEP_LIMIT\) \{\s*openSavePrompt\("continue"\)/);
  assert.match(wizard, /if \(guest && target >= GUEST_STEP_LIMIT\) \{\s*openSavePrompt\("continue"\)/);
  assert.match(wizard, /if \(guest\) \{\s*openSavePrompt\("upload"\)/);
});

test("saving with the email code creates the server draft that starts recovery emails", () => {
  const save = wizard.slice(wizard.indexOf("async function completeGuestSave"), wizard.indexOf("async function goNext"));
  assert.match(save, /\/api\/resume-builder\/me/);
  assert.match(save, /setGuest\(false\)/);
  assert.match(save, /clearGuestDraft\(\)/);
  assert.match(save, /persistLatest\(target\)/);
  // The save prompt reuses the same code sign-in as the email page and tells the visitor about reminders.
  assert.match(wizard, /<EmailCodeSignIn[\s\S]*?onVerified=\{completeGuestSave\}/);
  assert.match(wizard, /we may send a reminder about your unfinished resume, and every reminder lets you opt out/);
  // Server saves are still only made for a verified user.
  assert.match(wizard, /const user = userRef\.current;\s*if \(!user\) return null;/);
});

test("the email page offers the guest start and keeps the email code form", () => {
  assert.match(accountStart, /data-cta="resume-builder-guest-start"/);
  assert.match(accountStart, /<EmailCodeSignIn\b/);
  assert.match(accountStart, /fieldIds=\{\{ email: "email", code: "login-code" \}\}/);
});

test("guest answers carry into the account, and contact and work history come after the save", () => {
  const apply = wizard.slice(wizard.indexOf("function applyGuestDraft"), wizard.indexOf("function classSet"));
  for (const field of ["trade", "experienceLevel", "fieldValue", "education", "additionalDetails", "targetJob"]) assert.match(apply, new RegExp(`next\\.${field} =`));
  assert.doesNotMatch(apply, /contact|roles|summaryNotes/);
  // Only the guest steps render before the save; work history (with contact) is after it.
  assert.ok(STEP["work-history"] >= GUEST_STEP_LIMIT);
  assert.match(wizard, /Your answers so far carry over, and everything after this saves to your account\./);
});

test("a link for a different trade than the saved guest answers opens on the trade step", () => {
  assert.match(wizard, /const tradeChanged = Boolean\(requestedTrade && saved\?\.trade && saved\.trade !== requestedTrade\);/);
  assert.match(wizard, /setStep\(saved && !tradeChanged && isTradeTrack\(guestData\.trade\) \? saved\.step : 0\);/);
});

test("the wizard records each guest step before the save, and only while signed out", () => {
  const wizard = readFileSync(new URL("../app/resume-builder/intake/wizard.tsx", import.meta.url), "utf8");
  const analytics = readFileSync(new URL("../app/resume-builder/funnel-analytics.tsx", import.meta.url), "utf8");
  assert.match(wizard, /if \(initializing \|\| !guest \|\| savePrompt \|\| step >= GUEST_STEP_LIMIT\) return;/);
  assert.match(wizard, /trackResumeGuestStepViewed\(stepKey\)/);
  assert.match(analytics, /trackResumeFunnelEvent\("resume_guest_step_viewed", \{ step \}\)/);
  // One event per step per session: the step is part of the dedupe key.
  assert.match(analytics, /firstPartyDedupeKey\(eventName, resumeId, step\)/);
});
