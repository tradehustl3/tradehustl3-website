/**
 * Seam S2 (spec #454, ticket #457, ADR-0002): the Interview state. Code owns the
 * Interview steps and the fact record; only a Customer action creates a Resume
 * fact, and a Suggestion changes nothing until the Customer confirms it.
 *
 * TEST-ONLY DATA: every answer below is synthetic, written for these tests.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  INTERVIEW_STEPS,
  evidence,
  interviewReducer,
  missingForStep,
  durationSuggestions,
  newInterview,
  parseStatedDate,
  roleFacts,
  toConfirmItems,
  type InterviewAction,
  type InterviewState,
} from "../app/resume-builder/interview/interview-state";

// TEST-ONLY: a fixed "today" so date maths is repeatable.
const TODAY = new Date(Date.UTC(2026, 11, 20));

test("a new Interview session starts at the trade step and cannot move on without a trade", () => {
  const state = newInterview(TODAY);
  assert.equal(state.step, "trade");
  assert.deepEqual(missingForStep(state), ["trade"]);
  assert.equal(interviewReducer(state, { type: "advance" }).step, "trade");
});

test("a stated trade is a Customer-stated fact and opens the experience step", () => {
  let state = interviewReducer(newInterview(TODAY), { type: "state", fact: { kind: "trade", value: "HVAC & Refrigeration" } });
  assert.deepEqual(state.facts.map(({ kind, value, provenance }) => ({ kind, value, provenance })), [
    { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
  ]);
  assert.deepEqual(missingForStep(state), []);
  state = interviewReducer(state, { type: "advance" });
  assert.equal(state.step, "experience");
  assert.deepEqual(missingForStep(state), ["experienceLevel"]);
});

test("a trade outside the trade list does not count", () => {
  const state = interviewReducer(newInterview(TODAY), { type: "state", fact: { kind: "trade", value: "Astronaut" } });
  assert.deepEqual(missingForStep(state), ["trade"]);
});

// TEST-ONLY helpers: synthetic answers a Customer might give.
function run(actions: InterviewAction[], start = newInterview(TODAY)): InterviewState {
  return actions.reduce(interviewReducer, start);
}
const throughExperience: InterviewAction[] = [
  { type: "state", fact: { kind: "trade", value: "HVAC & Refrigeration" } },
  { type: "advance" },
  { type: "state", fact: { kind: "experienceLevel", value: "1–2 years" } },
  { type: "advance" },
];

test("the steps run in a fixed order and back never goes before the trade step", () => {
  // Ticket #464 added the To-confirm checklist ("confirm") as the last step; #477 added
  // the education card after work history.
  assert.deepEqual([...INTERVIEW_STEPS], ["trade", "experience", "skills", "target-job", "work-history", "education", "contact", "confirm"]);
  let state = run(throughExperience);
  assert.equal(state.step, "skills");
  state = run([{ type: "back" }, { type: "back" }, { type: "back" }], state);
  assert.equal(state.step, "trade");
});

test("an experience level outside the list does not count", () => {
  const state = run([...throughExperience.slice(0, 2), { type: "state", fact: { kind: "experienceLevel", value: "a lot" } }]);
  assert.deepEqual(missingForStep(state), ["experienceLevel"]);
});

test("a Suggestion changes no fact until the Customer confirms it", () => {
  let state = run([
    ...throughExperience,
    { type: "receiveSuggestions", suggestions: [{ kind: "tool", value: "Refrigerant gauges" }] },
  ]);
  assert.deepEqual(state.facts.filter((f) => f.kind === "tool"), []);
  assert.deepEqual(missingForStep(state), ["skill"]);
  assert.equal(evidence(state).includes("Refrigerant gauges"), false);
  const id = state.suggestions[0].id;
  state = interviewReducer(state, { type: "confirmSuggestion", id });
  assert.deepEqual(state.suggestions, []);
  const tool = state.facts.find((f) => f.kind === "tool");
  assert.equal(tool?.provenance, "customer_confirmed");
  assert.equal(tool?.value, "Refrigerant gauges");
  assert.deepEqual(missingForStep(state), []);
});

test("a dismissed Suggestion leaves no trace", () => {
  let state = run([...throughExperience, { type: "receiveSuggestions", suggestions: [{ kind: "tool", value: "Vacuum pump" }] }]);
  state = interviewReducer(state, { type: "dismissSuggestion", id: state.suggestions[0].id });
  assert.deepEqual(state.suggestions, []);
  assert.deepEqual(state.facts.filter((f) => f.kind === "tool"), []);
});

test("a half-remembered certification is a To-confirm item: it is not evidence, but it lets the Customer move on", () => {
  let state = run([...throughExperience, { type: "markUnsure", fact: { kind: "certification", value: "EPA 608 I think" } }]);
  const item = state.facts.find((f) => f.kind === "certification");
  assert.equal(item?.provenance, "to_confirm");
  assert.deepEqual(toConfirmItems(state).map((f) => f.value), ["EPA 608 I think"]);
  assert.equal(evidence(state).some((v) => v.includes("EPA")), false);
  // Owner decision 2026-12-20: an unsure answer is enough to move on (no dead end);
  // it stays on the To-confirm checklist and never prints.
  assert.deepEqual(missingForStep(state), []);
  state = interviewReducer(state, { type: "settleToConfirm", id: item!.id, value: "EPA 608 Type II" });
  assert.deepEqual(toConfirmItems(state), []);
  assert.equal(state.facts.find((f) => f.id === item!.id)?.provenance, "customer_stated");
  assert.ok(evidence(state).includes("EPA 608 Type II"));
  assert.deepEqual(missingForStep(state), []);
});

test("a To-confirm item can be dropped", () => {
  let state = run([...throughExperience, { type: "markUnsure", fact: { kind: "license", value: "maybe a state license" } }]);
  state = interviewReducer(state, { type: "dropFact", id: state.facts.at(-1)!.id });
  assert.deepEqual(toConfirmItems(state), []);
});

test("an edited fact is Customer-stated, even if it started as a confirmed Suggestion", () => {
  let state = run([...throughExperience, { type: "receiveSuggestions", suggestions: [{ kind: "tool", value: "Manifold gauges" }] }]);
  state = interviewReducer(state, { type: "confirmSuggestion", id: state.suggestions[0].id });
  const id = state.facts.at(-1)!.id;
  state = interviewReducer(state, { type: "editFact", id, value: "Digital manifold gauges" });
  assert.deepEqual(
    state.facts.filter((f) => f.id === id).map(({ value, provenance }) => ({ value, provenance })),
    [{ value: "Digital manifold gauges", provenance: "customer_stated" }],
  );
});

test("blank answers are ignored", () => {
  const state = run([{ type: "state", fact: { kind: "trade", value: "   " } }]);
  assert.deepEqual(state.facts, []);
});

test("the target job needs a stated or confirmed title; a suggested wording is only a Choice until tapped", () => {
  let state = run([...throughExperience, { type: "state", fact: { kind: "tool", value: "Vacuum pump" } }, { type: "advance" }]);
  assert.equal(state.step, "target-job");
  assert.deepEqual(missingForStep(state), ["targetTitle"]);
  state = interviewReducer(state, { type: "receiveSuggestions", suggestions: [{ kind: "targetTitle", value: "HVAC Service Technician" }] });
  assert.deepEqual(missingForStep(state), ["targetTitle"]);
  state = interviewReducer(state, { type: "confirmSuggestion", id: state.suggestions[0].id });
  assert.deepEqual(missingForStep(state), []);
});

test("work history has no required answers, and a role's facts stay with that role", () => {
  let state = run([
    ...throughExperience,
    { type: "state", fact: { kind: "tool", value: "Vacuum pump" } },
    { type: "advance" },
    { type: "state", fact: { kind: "targetTitle", value: "HVAC Helper" } },
    { type: "advance" },
  ]);
  assert.equal(state.step, "work-history");
  assert.deepEqual(missingForStep(state), []);
  state = interviewReducer(state, { type: "addRole" });
  const roleId = state.roles[0];
  state = run(
    [
      { type: "state", fact: { kind: "employer", value: "Polar Air", roleId } },
      { type: "state", fact: { kind: "jobTitle", value: "Helper", roleId } },
    ],
    state,
  );
  assert.deepEqual(roleFacts(state, roleId).map((f) => f.kind), ["employer", "jobTitle"]);
  state = interviewReducer(state, { type: "removeRole", roleId });
  assert.deepEqual(state.roles, []);
  assert.deepEqual(state.facts.filter((f) => f.roleId === roleId), []);
});

test("a role fact for a role that does not exist is ignored", () => {
  const state = run([{ type: "state", fact: { kind: "employer", value: "Polar Air", roleId: "r99" } }]);
  assert.deepEqual(state.facts, []);
});

test("contact details are kept apart from Resume facts and are never evidence", () => {
  let state: InterviewState = { ...newInterview(TODAY), step: "contact" };
  assert.deepEqual(missingForStep(state), ["fullName", "phone", "cityState"]);
  state = run(
    [
      { type: "setContact", field: "fullName", value: "Test Person" },
      { type: "setContact", field: "phone", value: "555-0100" },
      { type: "setContact", field: "email", value: "test@example.invalid" },
      { type: "setContact", field: "cityState", value: "Testville, TX" },
    ],
    state,
  );
  assert.deepEqual(missingForStep(state), []);
  assert.deepEqual(state.facts, []);
  for (const v of ["Test Person", "555-0100", "test@example.invalid", "Testville, TX"]) assert.equal(evidence(state).includes(v), false);
});

test("contact moves on to the To-confirm checklist, which is the last step and needs no answer", () => {
  // Ticket #464: the checklist step was added after contact, so this test (which
  // used to stop at contact) now walks one step further.
  let state: InterviewState = { ...newInterview(TODAY), step: "contact" };
  state = run(
    [
      { type: "setContact", field: "fullName", value: "Test Person" },
      { type: "setContact", field: "phone", value: "555-0100" },
      { type: "setContact", field: "cityState", value: "Testville, TX" },
      { type: "advance" },
    ],
    state,
  );
  assert.equal(state.step, "confirm");
  assert.equal(INTERVIEW_STEPS.at(-1), "confirm");
  assert.deepEqual(missingForStep(state), []);
  assert.equal(run([{ type: "advance" }], state).step, "confirm");
});


function withRole(): { state: InterviewState; roleId: string } {
  const state = interviewReducer({ ...newInterview(TODAY), step: "work-history" }, { type: "addRole" });
  return { state, roleId: state.roles[0] };
}

test("stated dates keep the Customer's precision: a month only when they gave one", () => {
  assert.equal(parseStatedDate("2021"), "2021");
  assert.equal(parseStatedDate("March 2021"), "March 2021");
  assert.equal(parseStatedDate("mar 2021"), "March 2021");
  assert.equal(parseStatedDate("3/2021"), "March 2021");
  assert.equal(parseStatedDate("present"), "Present");
  assert.equal(parseStatedDate("still there"), "Present");
  for (const vague of ["spring 2021", "a while ago", "21", "13/2021", "1850", ""]) assert.equal(parseStatedDate(vague), null, vague);
});

test("a typed date is stored in its plain form, and a date that cannot be read is not stored", () => {
  const { state, roleId } = withRole();
  let next = interviewReducer(state, { type: "state", fact: { kind: "startDate", value: "mar 2021", roleId } });
  assert.deepEqual(roleFacts(next, roleId).map((f) => f.value), ["March 2021"]);
  next = interviewReducer(next, { type: "state", fact: { kind: "endDate", value: "a while ago", roleId } });
  assert.deepEqual(roleFacts(next, roleId).map((f) => f.kind), ["startDate"]);
});

test("an unknown year is a To-confirm item, never a guess", () => {
  const { state, roleId } = withRole();
  const next = interviewReducer(state, { type: "markUnsure", fact: { kind: "startDate", value: "not sure, a few years back", roleId } });
  assert.deepEqual(toConfirmItems(next).map((f) => [f.kind, f.provenance]), [["startDate", "to_confirm"]]);
  assert.deepEqual(evidence(next), []);
});

test("'about 2 years, still there' becomes a year-only Suggestion the Customer must confirm", () => {
  const { state, roleId } = withRole();
  const offered = durationSuggestions("about 2 years, still there", TODAY, roleId);
  assert.deepEqual(offered, [
    { kind: "startDate", value: "2024", roleId },
    { kind: "endDate", value: "Present", roleId },
  ]);
  let next = interviewReducer(state, { type: "receiveSuggestions", suggestions: offered });
  assert.deepEqual(roleFacts(next, roleId), []);
  for (const s of next.suggestions) next = interviewReducer(next, { type: "confirmSuggestion", id: s.id });
  assert.deepEqual(
    roleFacts(next, roleId).map(({ kind, value, provenance }) => [kind, value, provenance]),
    [
      ["startDate", "2024", "customer_confirmed"],
      ["endDate", "Present", "customer_confirmed"],
    ],
  );
});

test("lengths of time in months, words and halves work out to the right year", () => {
  assert.equal(durationSuggestions("8 months, still working there", TODAY, "r1")[0]?.value, "2026");
  assert.equal(durationSuggestions("a year and a half and I still work there", TODAY, "r1")[0]?.value, "2025");
  assert.equal(durationSuggestions("three years, currently there", TODAY, "r1")[0]?.value, "2023");
  assert.equal(durationSuggestions("about a year, still there", TODAY, "r1")[0]?.value, "2025");
});

test("no year range is offered when the end of the job is unknown or the length cannot be read", () => {
  for (const text of ["3 years", "a while, still there", "still there", "", "20000 years, still there"]) {
    assert.deepEqual(durationSuggestions(text, TODAY, "r1"), [], text);
  }
});

test("settling or editing a date needs a date that can be read", () => {
  const { state, roleId } = withRole();
  let next = interviewReducer(state, { type: "markUnsure", fact: { kind: "startDate", value: "not sure", roleId } });
  const id = next.facts[0].id;
  next = interviewReducer(next, { type: "settleToConfirm", id, value: "a while ago" });
  assert.equal(next.facts[0].provenance, "to_confirm");
  next = interviewReducer(next, { type: "settleToConfirm", id, value: "jun 2022" });
  assert.deepEqual([next.facts[0].value, next.facts[0].provenance], ["June 2022", "customer_stated"]);
  next = interviewReducer(next, { type: "editFact", id, value: "sometime" });
  assert.equal(next.facts[0].value, "June 2022");
});

// Regression tests from the #457 code review.

test("editing a To-confirm item keeps it To-confirm: only settling makes it a fact", () => {
  let state = run([...throughExperience, { type: "markUnsure", fact: { kind: "certification", value: "EPA 608 I think" } }]);
  const id = state.facts.at(-1)!.id;
  state = interviewReducer(state, { type: "editFact", id, value: "EPA 608 maybe" });
  assert.deepEqual(toConfirmItems(state).map((f) => f.value), ["EPA 608 maybe"]);
  assert.deepEqual(evidence(state).filter((v) => v.includes("EPA")), []);
});

test("no 'Present' is offered when the Customer says they left, or someone else is still there", () => {
  for (const text of [
    "about 2 years, not still there",
    "3 years, I'm no longer there",
    "2 years, I don't work there now but my brother is still there",
    "2 years; my brother is still there",
  ]) {
    assert.deepEqual(durationSuggestions(text, TODAY, "r1"), [], text);
  }
  assert.equal(durationSuggestions("2 years and I'm still there", TODAY, "r1").length, 2);
});

test("a start date cannot be 'Present'", () => {
  const { state, roleId } = withRole();
  const next = interviewReducer(state, { type: "state", fact: { kind: "startDate", value: "currently", roleId } });
  assert.deepEqual(roleFacts(next, roleId), []);
});

test("month names are read only in full or as a standard short form, never as any prefix", () => {
  assert.equal(parseStatedDate("Sept 2021"), "September 2021");
  assert.equal(parseStatedDate("Dec. 2021"), "December 2021");
  for (const near of ["dece 2021", "ju 2021", "marc 2021", "jul y 2021", "mayo 2021"]) assert.equal(parseStatedDate(near), null, near);
});

test("Present is read only from the listed words", () => {
  for (const near of ["presently gone", "not now", "currently unemployed", "still"]) assert.equal(parseStatedDate(near), null, near);
});

test("number words outside the list give no Suggestion", () => {
  for (const text of ["several years, still there", "twenty years, still there", "few months, still there"]) {
    assert.deepEqual(durationSuggestions(text, TODAY, "r1"), [], text);
  }
});

// Owner decisions of 2026-12-20.

test("the skills step still needs some answer: nothing at all does not move on", () => {
  assert.deepEqual(missingForStep(run(throughExperience)), ["skill"]);
});

test("a past job: a length of time plus the year they left becomes a year range to confirm", () => {
  assert.deepEqual(durationSuggestions("about 2 years, left in 2023", TODAY, "r1"), [
    { kind: "startDate", value: "2021", roleId: "r1" },
    { kind: "endDate", value: "2023", roleId: "r1" },
  ]);
  assert.equal(durationSuggestions("three years, quit in 2019", TODAY, "r1")[0]?.value, "2016");
  assert.equal(durationSuggestions("worked there 4 years until 2022", TODAY, "r1")[0]?.value, "2018");
});

test("a past job gives no range when the start year cannot be known for sure from what was said", () => {
  for (const text of [
    "8 months, left in 2023", // could have started in 2022 or 2023
    "a year and a half, left in 2023",
    "about 2 years, left", // no year
    "2 years, left in 2031", // after today
    "2 years, left in 2023 but my brother is still there",
  ]) {
    assert.deepEqual(durationSuggestions(text, TODAY, "r1"), [], text);
  }
});

test("dates after today are not accepted", () => {
  const { state, roleId } = withRole();
  let next = interviewReducer(state, { type: "state", fact: { kind: "startDate", value: "2099", roleId } });
  next = interviewReducer(next, { type: "state", fact: { kind: "endDate", value: "January 2027", roleId } });
  assert.deepEqual(roleFacts(next, roleId), []);
  next = interviewReducer(next, { type: "state", fact: { kind: "endDate", value: "December 2026", roleId } });
  assert.deepEqual(roleFacts(next, roleId).map((f) => f.value), ["December 2026"]);
  assert.equal(parseStatedDate("2027", TODAY), null);
  assert.equal(parseStatedDate("2026", TODAY), "2026");
});

test("a later day can be set on an interview kept in the browser, so a new year is accepted", () => {
  const { state, roleId } = withRole();
  let next = interviewReducer(state, { type: "setToday", today: new Date(Date.UTC(2027, 0, 5)) });
  next = interviewReducer(next, { type: "state", fact: { kind: "endDate", value: "January 2027", roleId } });
  assert.deepEqual(roleFacts(next, roleId).map((f) => f.value), ["January 2027"]);
});

test("the education step needs no answer, and education is a resume fact, never a job's fact (ticket #477)", () => {
  let state: InterviewState = { ...newInterview(TODAY), step: "work-history" };
  state = run([{ type: "advance" }], state);
  assert.equal(state.step, "education");
  assert.deepEqual(missingForStep(state), []);
  state = run([
    { type: "state", fact: { kind: "education", value: "TEST-ONLY Testville High School diploma" } },
    { type: "markUnsure", fact: { kind: "education", value: "TEST-ONLY HVAC course, not sure I finished" } },
    { type: "addRole" },
  ], state);
  assert.equal(run([{ type: "state", fact: { kind: "education", value: "x", roleId: state.roles[0] } }], state).facts.length, 2, "never tied to a job");
  assert.deepEqual(toConfirmItems(state).map((fact) => fact.kind), ["education"]);
  assert.equal(evidence(state).includes("TEST-ONLY Testville High School diploma"), true);
  assert.equal(run([{ type: "advance" }], state).step, "contact");
});
