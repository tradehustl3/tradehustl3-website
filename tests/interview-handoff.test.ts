/**
 * Interview → Guided wizard hand-off (ticket #462, spec #454, ADR-0001, ADR-0002).
 *
 * The Interview session collects the first four steps, then hands the existing
 * wizard a WizardData so the save prompt, work history and the server draft work
 * exactly as today. The server stores the intake as sent and resume generation
 * reads all of it, so only Customer-stated and Customer-confirmed facts may cross:
 * a To-confirm item or an open Suggestion never reaches the draft.
 *
 * TEST-ONLY DATA: every answer below is synthetic, written for these tests.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  INTERVIEW_DONE_WIZARD_STEP,
  INTERVIEW_TRADE,
  guestStepsUnchanged,
  interviewSupportsTrade,
  toWizardData,
  wizardStepFor,
} from "../app/resume-builder/interview/interview-handoff";
import { interviewReducer, newInterview, type InterviewAction, type InterviewState } from "../app/resume-builder/interview/interview-state";
import { emptyRole, emptyWizardData } from "../app/resume-builder/intake/wizard-data";
import { STEP } from "../app/resume-builder/trade-content";

const TODAY = new Date(Date.UTC(2026, 11, 20));

function run(actions: InterviewAction[], start: InterviewState = newInterview(TODAY)): InterviewState {
  return actions.reduce(interviewReducer, start);
}

const HVAC_ANSWERS: InterviewAction[] = [
  { type: "state", fact: { kind: "trade", value: "HVAC & Refrigeration" } },
  { type: "advance" },
  { type: "state", fact: { kind: "experienceLevel", value: "1–2 years" } },
  { type: "advance" },
  { type: "state", fact: { kind: "tool", value: "Multimeter" } },
  { type: "state", fact: { kind: "equipment", value: "RTUs" } },
  { type: "state", fact: { kind: "technicalSkill", value: "Brazing" } },
  { type: "state", fact: { kind: "software", value: "ServiceTitan" } },
  { type: "state", fact: { kind: "safety", value: "OSHA 10" } },
  { type: "state", fact: { kind: "certification", value: "EPA 608 Universal" } },
  { type: "state", fact: { kind: "license", value: "Texas ACR Technician" } },
  { type: "advance" },
  { type: "state", fact: { kind: "targetTitle", value: "HVAC Service Technician" } },
];

test("the first slice is HVAC & Refrigeration only", () => {
  assert.equal(INTERVIEW_TRADE, "HVAC & Refrigeration");
  assert.equal(interviewSupportsTrade("HVAC & Refrigeration"), true);
  assert.equal(interviewSupportsTrade("Electrical"), false);
  assert.equal(interviewSupportsTrade(""), false);
});

test("stated facts land in the wizard fields the save and generation already read", () => {
  const data = toWizardData(run(HVAC_ANSWERS), { posting: "" });
  assert.equal(data.sourceProvenance, "guided_intake");
  assert.equal(data.trade, "HVAC & Refrigeration");
  assert.equal(data.experienceLevel, "1–2 years");
  assert.deepEqual(data.fieldValue, {
    certifications: ["EPA 608 Universal"],
    licenses: "Texas ACR Technician",
    tools: ["Multimeter"],
    equipmentSystems: ["RTUs"],
    technicalSkills: ["Brazing"],
    software: ["ServiceTitan"],
    safety: ["OSHA 10"],
  });
  assert.equal(data.targetJob.title, "HVAC Service Technician");
});

test("a To-confirm item never crosses into the draft, so it never reaches generation", () => {
  const state = run([
    ...HVAC_ANSWERS.slice(0, 4),
    { type: "markUnsure", fact: { kind: "certification", value: "NATE" } },
    { type: "markUnsure", fact: { kind: "license", value: "State journeyman/mechanical license" } },
    { type: "state", fact: { kind: "tool", value: "Vacuum pump" } },
  ]);
  const data = toWizardData(state, { posting: "" });
  assert.deepEqual(data.fieldValue.certifications, []);
  assert.equal(data.fieldValue.licenses, "");
  assert.deepEqual(data.fieldValue.tools, ["Vacuum pump"]);
  assert.doesNotMatch(JSON.stringify(data), /NATE|journeyman/);
});

test("an open Suggestion is not a fact; a confirmed one is", () => {
  let state = run([
    ...HVAC_ANSWERS.slice(0, 4),
    { type: "state", fact: { kind: "equipment", value: "RTUs" } },
    { type: "receiveSuggestions", suggestions: [{ kind: "technicalSkill", value: "Rooftop unit repair" }, { kind: "tool", value: "Clamp meter" }] },
  ]);
  assert.doesNotMatch(JSON.stringify(toWizardData(state, { posting: "" })), /Rooftop unit repair|Clamp meter/);
  const rooftop = state.suggestions.find((s) => s.value === "Rooftop unit repair");
  assert.ok(rooftop);
  state = interviewReducer(state, { type: "confirmSuggestion", id: rooftop.id });
  const data = toWizardData(state, { posting: "" });
  assert.deepEqual(data.fieldValue.technicalSkills, ["Rooftop unit repair"]);
  assert.deepEqual(data.fieldValue.tools, []);
});

test("the same answer tapped twice in different case is kept once, in first-tap order", () => {
  const state = run([
    ...HVAC_ANSWERS.slice(0, 4),
    { type: "state", fact: { kind: "tool", value: "Multimeter" } },
    { type: "state", fact: { kind: "tool", value: "Gauge manifold" } },
    { type: "state", fact: { kind: "tool", value: "multimeter" } },
  ]);
  assert.deepEqual(toWizardData(state, { posting: "" }).fieldValue.tools, ["Multimeter", "Gauge manifold"]);
});

test("a changed one-choice answer hands over the latest value", () => {
  const state = run([
    { type: "state", fact: { kind: "trade", value: "HVAC & Refrigeration" } },
    { type: "advance" },
    { type: "state", fact: { kind: "experienceLevel", value: "Less than 1 year" } },
    { type: "state", fact: { kind: "experienceLevel", value: "3–5 years" } },
  ]);
  assert.equal(toWizardData(state, { posting: "" }).experienceLevel, "3–5 years");
});

test("values that are not real trades or experience levels are not handed over", () => {
  const state = run([
    { type: "state", fact: { kind: "trade", value: "Rocket science" } },
    { type: "state", fact: { kind: "experienceLevel", value: "forever" } },
  ]);
  const data = toWizardData(state, { posting: "" });
  assert.equal(data.trade, "");
  assert.equal(data.experienceLevel, "");
});

test("the pasted job posting rides along as the target posting, trimmed", () => {
  const data = toWizardData(run(HVAC_ANSWERS), { posting: "  TEST-ONLY posting text: service tech wanted.  " });
  assert.equal(data.targetJob.posting, "TEST-ONLY posting text: service tech wanted.");
});

test("fields the interview does not ask about stay empty: no contact, roles, education or notes", () => {
  const data = toWizardData(run(HVAC_ANSWERS), { posting: "" });
  const empty = emptyWizardData();
  assert.deepEqual(data.contact, empty.contact);
  assert.deepEqual(data.roles, empty.roles);
  assert.equal(data.education, "");
  assert.equal(data.summaryNotes, "");
  assert.equal(data.additionalDetails, "");
  assert.deepEqual(data.confirmedFields ?? {}, {});
});

test("each interview step opens the matching wizard step", () => {
  assert.equal(wizardStepFor("trade"), STEP.trade);
  assert.equal(wizardStepFor("experience"), STEP.experience);
  assert.equal(wizardStepFor("skills"), STEP["field-value"]);
  assert.equal(wizardStepFor("target-job"), STEP["target-job"]);
  assert.equal(wizardStepFor("work-history"), STEP["work-history"]);
});

// ---- Work history and contact (ticket #463) -------------------------------

function withJobs(): InterviewState {
  let state = run([...HVAC_ANSWERS, { type: "advance" }, { type: "addRole" }, { type: "addRole" }]);
  const [first, second] = state.roles;
  const actions: InterviewAction[] = [
    { type: "state", fact: { kind: "employer", value: "TEST-ONLY Cool Air LLC", roleId: first } },
    { type: "state", fact: { kind: "jobTitle", value: "HVAC Helper", roleId: first } },
    { type: "receiveSuggestions", suggestions: [{ kind: "startDate", value: "2024", roleId: first }, { kind: "endDate", value: "Present", roleId: first }] },
    { type: "state", fact: { kind: "duty", value: "Refrigerant recovery", roleId: first } },
    { type: "state", fact: { kind: "duty", value: "Fixed rooftop units", roleId: first } },
    { type: "markUnsure", fact: { kind: "duty", value: "Brazing maybe", roleId: first } },
    { type: "markUnsure", fact: { kind: "employer", value: "TEST-ONLY Polar something", roleId: second } },
    { type: "state", fact: { kind: "jobTitle", value: "Installer", roleId: second } },
    { type: "state", fact: { kind: "startDate", value: "2021", roleId: second } },
    { type: "markUnsure", fact: { kind: "endDate", value: "2023?", roleId: second } },
  ];
  state = run(actions, state);
  for (const suggestion of [...state.suggestions]) state = interviewReducer(state, { type: "confirmSuggestion", id: suggestion.id });
  state = run([{ type: "advance" }], state);
  for (const [field, value] of [["fullName", "TEST-ONLY Pat Example"], ["phone", "555-0100"], ["cityState", "Austin, TX"]] as const) {
    state = interviewReducer(state, { type: "setContact", field, value });
  }
  return state;
}

test("jobs cross to the wizard with settled facts only; duties become the job's responsibilities", () => {
  const data = toWizardData(withJobs(), { posting: "" });
  assert.equal(data.roles.length, 2);
  assert.deepEqual(data.roles[0], {
    ...emptyRole(),
    employer: "TEST-ONLY Cool Air LLC",
    jobTitle: "HVAC Helper",
    startDate: "2024",
    endDate: "",
    current: true,
    responsibilities: "Refrigerant recovery\nFixed rooftop units",
  });
  assert.deepEqual(data.roles[1], { ...emptyRole(), jobTitle: "Installer", startDate: "2021" });
  assert.doesNotMatch(JSON.stringify(data), /Brazing maybe|Polar something|2023\?/);
});

test("contact details cross to the wizard's contact fields", () => {
  const data = toWizardData(withJobs(), { posting: "" });
  assert.deepEqual(data.contact, { fullName: "TEST-ONLY Pat Example", email: "", phone: "555-0100", cityState: "Austin, TX" });
});

test("a job with nothing settled, or no jobs at all, leaves the wizard its one empty job", () => {
  let state = run([...HVAC_ANSWERS, { type: "advance" }, { type: "addRole" }]);
  state = interviewReducer(state, { type: "markUnsure", fact: { kind: "employer", value: "TEST-ONLY maybe", roleId: state.roles[0] } });
  assert.deepEqual(toWizardData(state, { posting: "" }).roles, [emptyRole()]);
  assert.deepEqual(toWizardData(run(HVAC_ANSWERS), { posting: "" }).roles, [emptyRole()]);
});

test("a finished interview opens the wizard's work history, which still asks what the interview does not", () => {
  // Spec review of #463: going straight to review skipped "what employers should know" and education.
  assert.equal(INTERVIEW_DONE_WIZARD_STEP, STEP["work-history"]);
});

test("a guest goes back to the interview after saving only if they changed nothing in the wizard first", () => {
  const before = toWizardData(run(HVAC_ANSWERS), { posting: "TEST-ONLY posting" });
  const named = { ...before, contact: { ...before.contact, fullName: "TEST-ONLY Pat Example" }, lastStep: STEP["work-history"] };
  assert.equal(guestStepsUnchanged(before, named), true, "the account name and step do not count as edits");
  assert.equal(guestStepsUnchanged(before, { ...before, targetJob: { ...before.targetJob, title: "Installer" } }), false);
  assert.equal(guestStepsUnchanged(before, { ...before, fieldValue: { ...before.fieldValue, tools: ["Multimeter", "Gauges"] } }), false);
  assert.equal(guestStepsUnchanged(before, { ...before, experienceLevel: "3–5 years" }), false);
});

test("settled education reaches the wizard's education field; To-confirm education never does (ticket #477)", () => {
  let state = run(HVAC_ANSWERS);
  state = run([
    { type: "state", fact: { kind: "education", value: "TEST-ONLY Testville High School diploma" } },
    { type: "state", fact: { kind: "education", value: "TEST-ONLY EPA prep class at Testville CC" } },
    { type: "markUnsure", fact: { kind: "education", value: "TEST-ONLY unsure course" } },
  ], state);
  const data = toWizardData(state, { posting: "" });
  assert.equal(data.education, "TEST-ONLY Testville High School diploma\nTEST-ONLY EPA prep class at Testville CC");
  assert.equal(JSON.stringify(data).includes("unsure course"), false);
  assert.equal(wizardStepFor("education"), STEP["work-history"]);
});
