/**
 * What each tap on the interview screen records (ticket #462, ADR-0002).
 * Nothing becomes a fact until the Customer types, taps or confirms it, and a
 * Suggestion changes nothing until they tap it.
 *
 * TEST-ONLY DATA: every answer below is synthetic, written for these tests.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  addDutyActions,
  addEducationActions,
  chooseOneActions,
  confirmSuggestionActions,
  cycleCredentialActions,
  dutyRewordingActions,
  finishesInterview,
  freshSuggestions,
  keepUnreadableDateActions,
  roleFieldActions,
  NOT_KNOWN,
  roleListActions,
  setListActions,
  settleItemActions,
  typeTitleActions,
} from "../app/resume-builder/interview/interview-actions";
import { interviewReducer, newInterview, type InterviewAction, type InterviewState } from "../app/resume-builder/interview/interview-state";

const TODAY = new Date(Date.UTC(2026, 11, 20));

function apply(state: InterviewState, actions: InterviewAction[]): InterviewState {
  return actions.reduce(interviewReducer, state);
}

function facts(state: InterviewState) {
  return state.facts.map(({ kind, value, provenance }) => ({ kind, value, provenance }));
}

const SKILLS = apply(newInterview(TODAY), [
  { type: "state", fact: { kind: "trade", value: "HVAC & Refrigeration" } },
  { type: "advance" },
  { type: "state", fact: { kind: "experienceLevel", value: "1–2 years" } },
  { type: "advance" },
]);

test("choosing a one-choice answer replaces the earlier one", () => {
  let state = apply(newInterview(TODAY), chooseOneActions(newInterview(TODAY), "trade", "Electrical"));
  state = apply(state, chooseOneActions(state, "trade", "HVAC & Refrigeration"));
  assert.deepEqual(facts(state), [{ kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" }]);
});

test("a chip list change records exactly the taps: added values stated, removed values dropped", () => {
  let state = apply(SKILLS, setListActions(SKILLS, "tool", ["Multimeter", "Vacuum pump"]));
  state = apply(state, setListActions(state, "tool", ["Vacuum pump", "Clamp meter"]));
  assert.deepEqual(facts(state).filter((f) => f.kind === "tool"), [
    { kind: "tool", value: "Vacuum pump", provenance: "customer_stated" },
    { kind: "tool", value: "Clamp meter", provenance: "customer_stated" },
  ]);
});

test("a chip list ignores a change of letter case only", () => {
  const state = apply(SKILLS, setListActions(SKILLS, "tool", ["Multimeter"]));
  assert.deepEqual(setListActions(state, "tool", ["multimeter"]), []);
});

test("a certification cycles: I hold it, then not sure (To-confirm), then off", () => {
  let state = apply(SKILLS, cycleCredentialActions(SKILLS, "certification", "EPA 608 Universal"));
  assert.deepEqual(facts(state).at(-1), { kind: "certification", value: "EPA 608 Universal", provenance: "customer_stated" });
  state = apply(state, cycleCredentialActions(state, "certification", "EPA 608 Universal"));
  assert.deepEqual(facts(state).filter((f) => f.kind === "certification"), [
    { kind: "certification", value: "EPA 608 Universal", provenance: "to_confirm" },
  ]);
  state = apply(state, cycleCredentialActions(state, "certification", "EPA 608 Universal"));
  assert.deepEqual(facts(state).filter((f) => f.kind === "certification"), []);
});

test("a license cycles the same way and stays a license", () => {
  let state = apply(SKILLS, cycleCredentialActions(SKILLS, "license", "TEST-ONLY State HVAC license"));
  state = apply(state, cycleCredentialActions(state, "license", "TEST-ONLY State HVAC license"));
  assert.deepEqual(facts(state).filter((f) => f.kind === "license"), [
    { kind: "license", value: "TEST-ONLY State HVAC license", provenance: "to_confirm" },
  ]);
});

test("the typed job title is the one Customer-stated title; clearing the box removes it", () => {
  let state = apply(SKILLS, typeTitleActions(SKILLS, "HVAC"));
  state = apply(state, typeTitleActions(state, "HVAC Service Tech"));
  assert.deepEqual(facts(state).filter((f) => f.kind === "targetTitle"), [
    { kind: "targetTitle", value: "HVAC Service Tech", provenance: "customer_stated" },
  ]);
  state = apply(state, typeTitleActions(state, "   "));
  assert.deepEqual(facts(state).filter((f) => f.kind === "targetTitle"), []);
});

test("an open Suggestion is not a fact until tapped; then it is Customer-confirmed", () => {
  let state = apply(SKILLS, [{ type: "receiveSuggestions", suggestions: [{ kind: "technicalSkill", value: "Rooftop unit repair" }] }]);
  assert.deepEqual(facts(state).filter((f) => f.kind === "technicalSkill"), []);
  state = apply(state, confirmSuggestionActions(state, state.suggestions[0].id));
  assert.deepEqual(facts(state).filter((f) => f.kind === "technicalSkill"), [
    { kind: "technicalSkill", value: "Rooftop unit repair", provenance: "customer_confirmed" },
  ]);
  assert.deepEqual(state.suggestions, []);
});

test("choosing a suggested job title replaces the typed one, so there is one target title", () => {
  let state = apply(SKILLS, typeTitleActions(SKILLS, "hvac tech"));
  state = apply(state, [{ type: "receiveSuggestions", suggestions: [{ kind: "targetTitle", value: "HVAC Service Technician" }] }]);
  state = apply(state, confirmSuggestionActions(state, state.suggestions[0].id));
  assert.deepEqual(facts(state).filter((f) => f.kind === "targetTitle"), [
    { kind: "targetTitle", value: "HVAC Service Technician", provenance: "customer_confirmed" },
  ]);
});

test("an unknown suggestion ID records nothing", () => {
  assert.deepEqual(apply(SKILLS, confirmSuggestionActions(SKILLS, "s999")).facts, SKILLS.facts);
});

test("the Coach is not offered again what the Customer already has or already sees", () => {
  let state = apply(SKILLS, [{ type: "state", fact: { kind: "tool", value: "Multimeter" } }]);
  state = apply(state, [{ type: "receiveSuggestions", suggestions: [{ kind: "tool", value: "Clamp meter" }] }]);
  assert.deepEqual(freshSuggestions(state, [
    { kind: "tool", value: "multimeter" },
    { kind: "tool", value: "Clamp Meter" },
    { kind: "tool", value: "Vacuum pump" },
    { kind: "technicalSkill", value: "Multimeter" },
  ]), [
    { kind: "tool", value: "Vacuum pump" },
    { kind: "technicalSkill", value: "Multimeter" },
  ]);
});

// ---- Jobs (ticket #463) ----------------------------------------------------

function withJob(): { state: InterviewState; job: string } {
  const state = apply(SKILLS, [{ type: "addRole" }]);
  return { state, job: state.roles[0] };
}

function roleValues(state: InterviewState, job: string) {
  return state.facts.filter((f) => f.roleId === job).map(({ kind, value, provenance }) => ({ kind, value, provenance }));
}

test("typing a job's employer, title or date records the Customer's words; retyping replaces them", () => {
  const start = withJob();
  const job = start.job;
  let state = start.state;
  state = apply(state, roleFieldActions(state, job, "employer", "TEST-ONLY Cool Air", false));
  state = apply(state, roleFieldActions(state, job, "employer", "TEST-ONLY Cool Air LLC", false));
  state = apply(state, roleFieldActions(state, job, "startDate", "May 2022", false));
  assert.deepEqual(roleValues(state, job), [
    { kind: "employer", value: "TEST-ONLY Cool Air LLC", provenance: "customer_stated" },
    { kind: "startDate", value: "May 2022", provenance: "customer_stated" },
  ]);
  state = apply(state, roleFieldActions(state, job, "employer", "", false));
  assert.deepEqual(roleValues(state, job).map((f) => f.kind), ["startDate"]);
});

test("a date that cannot be read is not recorded and no month is guessed; marked unsure it becomes a To-confirm item", () => {
  const start = withJob();
  const job = start.job;
  let state = start.state;
  state = apply(state, roleFieldActions(state, job, "startDate", "around spring 2021", false));
  assert.deepEqual(roleValues(state, job), []);
  state = apply(state, roleFieldActions(state, job, "startDate", "2021", false));
  assert.deepEqual(roleValues(state, job), [{ kind: "startDate", value: "2021", provenance: "customer_stated" }]);
  state = apply(state, roleFieldActions(state, job, "startDate", "2021 or 2022", true));
  assert.deepEqual(roleValues(state, job), [{ kind: "startDate", value: "2021 or 2022", provenance: "to_confirm" }]);
});

test("one job's answers never touch another job's", () => {
  let state = apply(SKILLS, [{ type: "addRole" }, { type: "addRole" }]);
  const [first, second] = state.roles;
  state = apply(state, roleFieldActions(state, first, "jobTitle", "Helper", false));
  state = apply(state, roleFieldActions(state, second, "jobTitle", "Installer", false));
  state = apply(state, roleFieldActions(state, first, "jobTitle", "HVAC Helper", false));
  assert.deepEqual(roleValues(state, second), [{ kind: "jobTitle", value: "Installer", provenance: "customer_stated" }]);
});

test("duty types tap on and off for one job; a typed duty is added once", () => {
  const start = withJob();
  const job = start.job;
  let state = start.state;
  state = apply(state, roleListActions(state, job, "duty", ["Refrigerant recovery", "Brazing"]));
  state = apply(state, roleListActions(state, job, "duty", ["Brazing"]));
  state = apply(state, addDutyActions(state, job, "  I fixed stuff on rooftop units "));
  state = apply(state, addDutyActions(state, job, "i fixed stuff on rooftop units"));
  assert.deepEqual(roleValues(state, job), [
    { kind: "duty", value: "Brazing", provenance: "customer_stated" },
    { kind: "duty", value: "I fixed stuff on rooftop units", provenance: "customer_stated" },
  ]);
});

test("a confirmed date from a length of time replaces the job's earlier date of that kind", () => {
  const start = withJob();
  const job = start.job;
  let state = start.state;
  state = apply(state, roleFieldActions(state, job, "startDate", "2019", false));
  state = apply(state, [{ type: "receiveSuggestions", suggestions: [{ kind: "startDate", value: "2024", roleId: job }] }]);
  state = apply(state, confirmSuggestionActions(state, state.suggestions[0].id));
  assert.deepEqual(roleValues(state, job), [{ kind: "startDate", value: "2024", provenance: "customer_confirmed" }]);
});

test("a date that cannot be read is kept in the Customer's words as a To-confirm item when they leave the box", () => {
  const start = withJob();
  const job = start.job;
  let state = apply(start.state, roleFieldActions(start.state, job, "startDate", "summer 2019", false));
  assert.deepEqual(roleValues(state, job), []);
  state = apply(state, keepUnreadableDateActions(state, job, "startDate", "summer 2019"));
  assert.deepEqual(roleValues(state, job), [{ kind: "startDate", value: "summer 2019", provenance: "to_confirm" }]);
  // A readable date, or an empty box, records nothing more.
  assert.deepEqual(keepUnreadableDateActions(state, job, "startDate", "summer 2019"), []);
  assert.deepEqual(keepUnreadableDateActions(state, job, "endDate", ""), []);
});

test("duty rewordings are new only against the same job", () => {
  let state = apply(SKILLS, [{ type: "addRole" }, { type: "addRole" }]);
  const [first, second] = state.roles;
  state = apply(state, addDutyActions(state, first, "Replaced compressors"));
  const offered = [{ kind: "duty" as const, value: "Replaced compressors" }];
  assert.deepEqual(freshSuggestions(state, offered, first), []);
  assert.deepEqual(freshSuggestions(state, offered, second), offered);
});

test("'Not sure' with an empty date box still leaves a To-confirm item, so the gap shows on the checklist", () => {
  const start = withJob();
  const state = apply(start.state, roleFieldActions(start.state, start.job, "startDate", "", true));
  assert.deepEqual(roleValues(state, start.job), [{ kind: "startDate", value: "Not known yet", provenance: "to_confirm" }]);
  const sure = apply(start.state, roleFieldActions(start.state, start.job, "startDate", "", false));
  assert.deepEqual(roleValues(sure, start.job), []);
});

test("a new Coach reply replaces this job's open duty rewordings, so there are never more than three", () => {
  let state = apply(SKILLS, [{ type: "addRole" }, { type: "addRole" }]);
  const [first, second] = state.roles;
  state = apply(state, [{ type: "receiveSuggestions", suggestions: [
    { kind: "duty", value: "Fixed rooftop units", roleId: first },
    { kind: "duty", value: "Repaired rooftop units", roleId: first },
    { kind: "duty", value: "Brazed lines", roleId: second },
  ] }]);
  state = apply(state, dutyRewordingActions(state, first, [{ kind: "duty", value: "Serviced rooftop units" }]));
  assert.deepEqual(state.suggestions.map((s) => [s.roleId, s.value]), [[second, "Brazed lines"], [first, "Serviced rooftop units"]]);
});

// ---- To-confirm checklist (ticket #464) ---------------------------------------

function roleOnly(state: InterviewState, roleId: string) {
  return state.facts.filter((fact) => fact.roleId === roleId).map(({ kind, value, provenance }) => ({ kind, value, provenance }));
}

test("settling a checklist item makes it Customer-stated in the Customer's words", () => {
  const state = apply(SKILLS, [{ type: "markUnsure", fact: { kind: "certification", value: "NATE Core" } }]);
  const item = state.facts[state.facts.length - 1];
  const result = settleItemActions(state, item.id, "  NATE Core  ");
  assert.ok(result.ok);
  const settled = apply(state, result.actions);
  assert.deepEqual(facts(settled).at(-1), { kind: "certification", value: "NATE Core", provenance: "customer_stated" });
});

test("a checklist item cannot be settled with nothing, or with the 'Not known yet' placeholder", () => {
  const { state: start, job: roleId } = withJob();
  const state = apply(start, roleFieldActions(start, roleId, "employer", "", true));
  const item = state.facts.find((fact) => fact.roleId === roleId)!;
  assert.equal(item.value, NOT_KNOWN);
  assert.deepEqual(settleItemActions(state, item.id, "   "), { ok: false, reason: "empty" });
  assert.deepEqual(settleItemActions(state, item.id, NOT_KNOWN), { ok: false, reason: "empty" });
});

test("a checklist date must be readable: no month or year is guessed", () => {
  const { state: start, job: roleId } = withJob();
  const state = apply(start, roleFieldActions(start, roleId, "startDate", "a while back", true));
  const item = state.facts.find((fact) => fact.roleId === roleId)!;
  assert.deepEqual(settleItemActions(state, item.id, "sometime"), { ok: false, reason: "date" });
  assert.deepEqual(settleItemActions(state, item.id, "2099"), { ok: false, reason: "date" });
  const result = settleItemActions(state, item.id, "2021");
  assert.ok(result.ok);
  assert.deepEqual(roleOnly(apply(state, result.actions), roleId), [{ kind: "startDate", value: "2021", provenance: "customer_stated" }]);
});

test("settling a job's employer, title or date leaves that job with one answer of that kind", () => {
  const { state: start, job: roleId } = withJob();
  let state = apply(start, [{ type: "markUnsure", fact: { kind: "employer", value: "Test Air Co maybe", roleId } }]);
  state = apply(state, [{ type: "state", fact: { kind: "employer", value: "Test Air Co", roleId } }]);
  const item = state.facts.find((fact) => fact.provenance === "to_confirm");
  assert.ok(item);
  const result = settleItemActions(state, item.id, "Test Air Company");
  assert.ok(result.ok);
  assert.deepEqual(roleOnly(apply(state, result.actions), roleId), [{ kind: "employer", value: "Test Air Company", provenance: "customer_stated" }]);
});

test("only a To-confirm item can be settled from the checklist", () => {
  const state = apply(SKILLS, [{ type: "state", fact: { kind: "tool", value: "Multimeter" } }]);
  assert.deepEqual(settleItemActions(state, state.facts.at(-1)!.id, "Fluke multimeter"), { ok: false, reason: "not_found" });
  assert.deepEqual(settleItemActions(state, "f999", "x"), { ok: false, reason: "not_found" });
});

test("settling an item to a value the Customer already has drops the item instead of listing it twice", () => {
  let state = apply(SKILLS, [
    { type: "state", fact: { kind: "certification", value: "EPA 608 Universal" } },
    { type: "markUnsure", fact: { kind: "certification", value: "EPA 608 maybe" } },
  ]);
  const item = state.facts.at(-1)!;
  const result = settleItemActions(state, item.id, "epa 608 universal");
  assert.ok(result.ok);
  state = apply(state, result.actions);
  assert.deepEqual(facts(state).filter((fact) => fact.kind === "certification"), [
    { kind: "certification", value: "EPA 608 Universal", provenance: "customer_stated" },
  ]);
});

test("a one-answer item (like the target job title) settled from the checklist replaces the earlier answer", () => {
  let state = apply(SKILLS, [
    { type: "state", fact: { kind: "targetTitle", value: "HVAC Helper" } },
    { type: "markUnsure", fact: { kind: "targetTitle", value: "Service Tech" } },
  ]);
  const result = settleItemActions(state, state.facts.at(-1)!.id, "HVAC Service Technician");
  assert.ok(result.ok);
  state = apply(state, result.actions);
  assert.deepEqual(facts(state).filter((fact) => fact.kind === "targetTitle"), [
    { kind: "targetTitle", value: "HVAC Service Technician", provenance: "customer_stated" },
  ]);
});

test("the interview ends after contact when nothing is left to check, else after the checklist", () => {
  const clear = { ...SKILLS, step: "contact" as const };
  assert.equal(finishesInterview(clear), true);
  const unsure = apply(clear, [{ type: "markUnsure", fact: { kind: "certification", value: "NATE Core" } }]);
  assert.equal(finishesInterview(unsure), false);
  assert.equal(finishesInterview({ ...unsure, step: "confirm" }), true);
  assert.equal(finishesInterview({ ...unsure, step: "work-history" }), false);
});

test("education is added in the Customer's words, once, or kept as a To-confirm item when unsure (ticket #477)", () => {
  let state = apply(SKILLS, addEducationActions(SKILLS, "  TEST-ONLY Testville High School diploma ", false));
  state = apply(state, addEducationActions(state, "test-only testville high school diploma", false));
  state = apply(state, addEducationActions(state, "TEST-ONLY HVAC certificate, not sure", true));
  assert.deepEqual(facts(state).filter((fact) => fact.kind === "education"), [
    { kind: "education", value: "TEST-ONLY Testville High School diploma", provenance: "customer_stated" },
    { kind: "education", value: "TEST-ONLY HVAC certificate, not sure", provenance: "to_confirm" },
  ]);
  assert.deepEqual(addEducationActions(state, "   ", false), []);
});
