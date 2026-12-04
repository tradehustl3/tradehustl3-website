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

// Guest start (Dec 4 2026): visitors answer trade + experience before giving an
// email, then save with the 6-digit code. These tests pin the privacy and
// account boundaries of that change.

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

test("a guest draft keeps only a known trade, a known experience level and a guest step", () => {
  assert.equal(GUEST_STEP_LIMIT, 2);
  assert.deepEqual(
    sanitizeGuestDraft({ trade: "Electrical", experienceLevel: "1–2 years", step: 1 }),
    { trade: "Electrical", experienceLevel: "1–2 years", step: 1 },
  );
  // Unknown values are dropped and later steps are clamped to the last guest step.
  assert.deepEqual(
    sanitizeGuestDraft({ trade: "Electrical", experienceLevel: "forever", step: 5 }),
    { trade: "Electrical", experienceLevel: "", step: GUEST_STEP_LIMIT - 1 },
  );
  assert.equal(sanitizeGuestDraft({ trade: "Astronaut", experienceLevel: "nope" }), null);
  assert.equal(sanitizeGuestDraft(null), null);
  assert.equal(sanitizeGuestDraft(["Electrical"]), null);
});

test("a guest draft never stores personal details, even if they are passed in", () => {
  const store = memoryStore();
  const withExtras = {
    trade: "Plumbing",
    experienceLevel: "Less than 1 year",
    step: 1,
    email: "someone@example.com",
    fullName: "Jordan Vega",
    phone: "555-0100",
  } as unknown as Parameters<typeof saveGuestDraft>[0];
  saveGuestDraft(withExtras, store, NOW);
  const raw = [...store.map.values()].join("");
  assert.doesNotMatch(raw, /@|Jordan|555/);
  assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), ["experienceLevel", "savedAt", "step", "trade"]);
  assert.deepEqual(loadGuestDraft(store, NOW), { trade: "Plumbing", experienceLevel: "Less than 1 year", step: 1 });
});

test("a guest draft expires, ignores clock skew and can be cleared", () => {
  const store = memoryStore();
  saveGuestDraft({ trade: "Welding & Fabrication", experienceLevel: "", step: 0 }, store, NOW);
  assert.deepEqual(loadGuestDraft(store, NOW + GUEST_DRAFT_TTL_MS - 1), { trade: "Welding & Fabrication", experienceLevel: "", step: 0 });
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
  // No storage (private mode, server render) is a no-op, not an error.
  saveGuestDraft({ trade: "Welding & Fabrication", experienceLevel: "", step: 0 }, null, NOW);
  assert.equal(loadGuestDraft(null, NOW), null);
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
