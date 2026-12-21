/**
 * The interview record kept in the browser (ticket #462, spec #454).
 *
 * Guest answers stay in this browser only, like the guided wizard's guest draft:
 * a day's lifetime, bounded sizes, and nothing that is not a known part of the
 * interview survives a reload. Contact details are never kept here.
 *
 * TEST-ONLY DATA: every value below is synthetic, written for these tests.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  INTERVIEW_RECORD_KEY,
  INTERVIEW_RECORD_TTL_MS,
  clearInterviewRecord,
  followUpAskedFor,
  loadInterviewRecord,
  newInterviewRecord,
  resumeAfterSave,
  reusableRecord,
  saveInterviewRecord,
  withFollowUpAsked,
  type InterviewRecord,
} from "../app/resume-builder/interview/interview-storage";
import { interviewReducer } from "../app/resume-builder/interview/interview-state";

const TODAY = new Date(Date.UTC(2026, 11, 20, 15));
const NOW = TODAY.getTime();
const SESSION = "TESTONLYsession0123456789";

/** TEST-ONLY in-memory stand-in for window.localStorage. */
function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

function answered(): InterviewRecord {
  const record = newInterviewRecord(TODAY, SESSION);
  let state = record.state;
  state = interviewReducer(state, { type: "state", fact: { kind: "trade", value: "HVAC & Refrigeration" } });
  state = interviewReducer(state, { type: "advance" });
  state = interviewReducer(state, { type: "markUnsure", fact: { kind: "certification", value: "NATE" } });
  return { ...record, state, consent: true, posting: "TEST-ONLY posting" };
}

test("a new record starts the interview with no consent, no answers and no draft", () => {
  const record = newInterviewRecord(TODAY, SESSION);
  assert.equal(record.state.step, "trade");
  assert.deepEqual(record.state.facts, []);
  assert.equal(record.consent, false);
  assert.equal(record.sessionId, SESSION);
  assert.equal(record.resumeId, "");
  assert.equal(record.posting, "");
  assert.equal(record.handedOff, false);
});

test("a handed-off record keeps its To-confirm items but is marked as handed off", () => {
  const store = memoryStore();
  saveInterviewRecord({ ...answered(), handedOff: true }, store, NOW);
  const loaded = loadInterviewRecord(store, NOW);
  assert.equal(loaded?.handedOff, true);
  assert.equal(loaded?.state.facts.find((fact) => fact.value === "NATE")?.provenance, "to_confirm");
});

test("a saved record comes back the same, To-confirm items included", () => {
  const store = memoryStore();
  const record = answered();
  saveInterviewRecord(record, store, NOW);
  assert.deepEqual(loadInterviewRecord(store, NOW + 1000), record);
});

test("a record older than a day is forgotten and removed", () => {
  const store = memoryStore();
  saveInterviewRecord(answered(), store, NOW);
  assert.equal(loadInterviewRecord(store, NOW + INTERVIEW_RECORD_TTL_MS + 1), null);
  assert.equal(store.data.has(INTERVIEW_RECORD_KEY), false);
});

test("a record dated in the future is not trusted", () => {
  const store = memoryStore();
  saveInterviewRecord(answered(), store, NOW + 10 * 60_000);
  assert.equal(loadInterviewRecord(store, NOW), null);
});

test("contact details are never kept, even if they were in the record", () => {
  const store = memoryStore();
  const record = answered();
  saveInterviewRecord({ ...record, state: { ...record.state, contact: { fullName: "TEST-ONLY Name", phone: "555-0100" } } }, store, NOW);
  assert.doesNotMatch(store.data.get(INTERVIEW_RECORD_KEY) ?? "", /TEST-ONLY Name|555-0100/);
  assert.deepEqual(loadInterviewRecord(store, NOW)?.state.contact, {});
});

test("unknown fact kinds, provenances and oversized values are dropped on load", () => {
  const record = answered();
  const tampered = {
    ...record,
    savedAt: NOW,
    state: {
      ...record.state,
      facts: [
        ...record.state.facts,
        { id: "f90", kind: "ssn", value: "x", provenance: "customer_stated" },
        { id: "f91", kind: "tool", value: "Multimeter", provenance: "made_up" },
        { id: "f92", kind: "tool", value: "x".repeat(400), provenance: "customer_stated" },
        { id: "f93", kind: "tool", value: 42, provenance: "customer_stated" },
      ],
    },
  };
  const store = memoryStore({ [INTERVIEW_RECORD_KEY]: JSON.stringify(tampered) });
  const loaded = loadInterviewRecord(store, NOW);
  assert.deepEqual(loaded?.state.facts, record.state.facts);
});

test("a record that is not an interview record loads as nothing", () => {
  for (const raw of ["not json", "[]", "null", JSON.stringify({ savedAt: NOW, state: { version: 99 } })]) {
    assert.equal(loadInterviewRecord(memoryStore({ [INTERVIEW_RECORD_KEY]: raw }), NOW), null, raw);
  }
});

test("a bad session ID or draft ID is replaced rather than sent to the server", () => {
  const record = answered();
  const store = memoryStore({
    [INTERVIEW_RECORD_KEY]: JSON.stringify({ ...record, savedAt: NOW, sessionId: "short", resumeId: "../../etc" }),
  });
  const loaded = loadInterviewRecord(store, NOW);
  assert.ok(loaded);
  assert.match(loaded.sessionId, /^[A-Za-z0-9_-]{16,64}$/);
  assert.notEqual(loaded.sessionId, "short");
  assert.equal(loaded.resumeId, "");
});

test("the next ID never repeats one already in the record", () => {
  const record = answered();
  const store = memoryStore({
    [INTERVIEW_RECORD_KEY]: JSON.stringify({ ...record, savedAt: NOW, state: { ...record.state, nextId: 1 } }),
  });
  const loaded = loadInterviewRecord(store, NOW);
  assert.ok(loaded);
  const used = loaded.state.facts.map((fact) => Number(fact.id.slice(1)));
  assert.ok(loaded.state.nextId > Math.max(...used));
});

test("storage that is missing, full or disabled never breaks the interview", () => {
  const throwing = {
    getItem: () => { throw new Error("TEST-ONLY disabled"); },
    setItem: () => { throw new Error("TEST-ONLY full"); },
    removeItem: () => { throw new Error("TEST-ONLY disabled"); },
  };
  assert.doesNotThrow(() => saveInterviewRecord(answered(), throwing, NOW));
  assert.equal(loadInterviewRecord(throwing, NOW), null);
  assert.doesNotThrow(() => clearInterviewRecord(throwing));
  assert.equal(loadInterviewRecord(null, NOW), null);
});

test("clearing removes the record", () => {
  const store = memoryStore();
  saveInterviewRecord(answered(), store, NOW);
  clearInterviewRecord(store);
  assert.equal(store.data.has(INTERVIEW_RECORD_KEY), false);
});

test("a loaded fact goes through the same rules as a typed one: an unreadable stated date is dropped", () => {
  const record = answered();
  let state = interviewReducer(record.state, { type: "addRole" });
  const roleId = state.roles[0];
  state = { ...state, facts: [
    ...state.facts,
    { id: "f40", kind: "startDate", value: "sometime 2019", provenance: "customer_stated", roleId },
    { id: "f41", kind: "startDate", value: "2019", provenance: "customer_stated", roleId },
    { id: "f42", kind: "endDate", value: "sometime 2019", provenance: "to_confirm", roleId },
  ] };
  const store = memoryStore({ [INTERVIEW_RECORD_KEY]: JSON.stringify({ ...record, state, savedAt: NOW }) });
  const loaded = loadInterviewRecord(store, NOW);
  assert.deepEqual(loaded?.state.facts.filter((fact) => fact.roleId).map((fact) => fact.id), ["f41", "f42"]);
});

test("a repeated fact ID keeps only the first fact, so one tap never removes two answers", () => {
  const record = answered();
  const first = record.state.facts[0];
  const store = memoryStore({ [INTERVIEW_RECORD_KEY]: JSON.stringify({ ...record, savedAt: NOW, state: { ...record.state, facts: [
    ...record.state.facts,
    { ...first, kind: "tool", value: "TEST-ONLY duplicate" },
  ] } }) });
  const loaded = loadInterviewRecord(store, NOW);
  assert.deepEqual(loaded?.state.facts, record.state.facts);
});

test("who may reuse a kept interview: a guest their guest answers; a signed-in visitor only their own open draft", () => {
  const guestRecord = answered();
  const withDraft = { ...answered(), resumeId: "00000000-0000-4000-8000-000000000000" };
  // Guest answers on this browser: kept for a guest, as the wizard's guest draft is.
  assert.equal(reusableRecord(guestRecord, { signedIn: false, draftOpen: false }), true);
  // Someone signing in on a shared computer never inherits another visitor's unsaved answers.
  assert.equal(reusableRecord(guestRecord, { signedIn: true, draftOpen: false }), false);
  // A draft is reused only by the account that owns it, while it is still an unpaid draft.
  assert.equal(reusableRecord(withDraft, { signedIn: true, draftOpen: true }), true);
  assert.equal(reusableRecord(withDraft, { signedIn: true, draftOpen: false }), false);
  assert.equal(reusableRecord(withDraft, { signedIn: false, draftOpen: false }), false);
  // Handed off: a new interview starts fresh.
  assert.equal(reusableRecord({ ...guestRecord, handedOff: true }, { signedIn: false, draftOpen: false }), false);
  assert.equal(reusableRecord(null, { signedIn: false, draftOpen: false }), false);
});

test("after a guest saves with their email, the interview picks up at work history on the new draft", () => {
  let state = answered().state;
  state = interviewReducer(state, { type: "state", fact: { kind: "experienceLevel", value: "1–2 years" } });
  state = interviewReducer(state, { type: "advance" });
  state = interviewReducer(state, { type: "state", fact: { kind: "tool", value: "Multimeter" } });
  state = interviewReducer(state, { type: "advance" });
  state = interviewReducer(state, { type: "state", fact: { kind: "targetTitle", value: "HVAC Technician" } });
  const handedOff: InterviewRecord = { ...answered(), state, handedOff: true };
  assert.equal(handedOff.state.step, "target-job");
  const next = resumeAfterSave(handedOff, "00000000-0000-4000-8000-000000000000");
  assert.ok(next);
  assert.equal(next.state.step, "work-history");
  assert.equal(next.handedOff, false);
  assert.equal(next.resumeId, "00000000-0000-4000-8000-000000000000");
  assert.deepEqual(next.state.facts, state.facts, "To-confirm items stay with the interview");
});

test("only a guest interview handed off at the target job picks up again, and only with a real draft ID", () => {
  const atSkills: InterviewRecord = { ...answered(), handedOff: true };
  assert.equal(resumeAfterSave(atSkills, "00000000-0000-4000-8000-000000000000"), null);
  assert.equal(resumeAfterSave(null, "00000000-0000-4000-8000-000000000000"), null);
  const notHandedOff = answered();
  assert.equal(resumeAfterSave(notHandedOff, "00000000-0000-4000-8000-000000000000"), null);
});

test("a record saved on the To-confirm checklist step comes back on that step (ticket #464)", () => {
  const store = memoryStore();
  const record = answered();
  const onChecklist = { ...record, state: { ...record.state, step: "confirm" as const } };
  saveInterviewRecord(onChecklist, store, NOW);
  assert.equal(loadInterviewRecord(store, NOW + 1000)?.state.step, "confirm");
});

test("which jobs had their one Coach question is kept, survives a reload and forgets removed jobs (ticket #476)", () => {
  const store = memoryStore();
  let record = answered();
  let state = interviewReducer(record.state, { type: "addRole" });
  state = interviewReducer(state, { type: "addRole" });
  const [kept, removed] = state.roles;
  record = { ...record, state };
  assert.equal(followUpAskedFor(record, kept), false);
  record = withFollowUpAsked(withFollowUpAsked(withFollowUpAsked(record, kept), removed), kept);
  assert.deepEqual(record.followUpRoles, [kept, removed], "each job once");
  record = { ...record, state: interviewReducer(record.state, { type: "removeRole", roleId: removed }) };
  saveInterviewRecord(record, store, NOW);
  const loaded = loadInterviewRecord(store, NOW + 1000)!;
  assert.equal(followUpAskedFor(loaded, kept), true);
  assert.deepEqual(loaded.followUpRoles, [kept]);
});

test("a record saved before ticket #476 (no follow-up list) still loads, with no job asked", () => {
  const store = memoryStore();
  const record = answered();
  saveInterviewRecord(record, store, NOW);
  const loaded = loadInterviewRecord(store, NOW + 1000)!;
  assert.equal("followUpRoles" in loaded, false);
  assert.equal(followUpAskedFor(loaded, "r1"), false);
});
