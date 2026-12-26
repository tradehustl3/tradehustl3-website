/**
 * Seam S4 (spec #454, ticket #464, ADR-0002): the Interview record becomes the
 * saved intake, and resume generation runs on it unchanged. Customer-stated and
 * Customer-confirmed facts cross; To-confirm items never reach the intake, the
 * model prompt or the rendered resume (PDF and DOCX render the same object).
 *
 * TEST-ONLY DATA: every answer, name and model reply below is synthetic, written
 * for these tests. The model is replaced at the network call (test-only carve-out).
 */
import assert from "node:assert/strict";
import test from "node:test";
import JSZip from "jszip";
import { toWizardData, wizardStepFor } from "../app/resume-builder/interview/interview-handoff";
import { roleFieldActions } from "../app/resume-builder/interview/interview-actions";
import { interviewReducer, newInterview, type InterviewAction, type InterviewState } from "../app/resume-builder/interview/interview-state";
import {
  INTAKE_SCHEMA_VERSION,
  emptyWizardData,
  fromIntake,
  intakeSchemaVersion,
  toIntake,
} from "../app/resume-builder/intake/wizard-data";
import { STEP } from "../app/resume-builder/trade-content";
import { createResumeDocx, createResumePdf, type GeneratedResume } from "../worker/resume-documents";
import { TEMPLATE_KEYS, defaultStyle, isCareerTrack } from "../worker/resume-templates";
import { generateThroughRoute, modelReturns } from "./helpers/resume-generation-harness";

const TODAY = new Date(Date.UTC(2026, 11, 20));
const TRADE = "HVAC & Refrigeration";
const TITLE = "HVAC Service Technician";

// TEST-ONLY: values the Customer marked "not sure". None may appear anywhere downstream.
const UNSURE_CERT = "NATE Core Test Cert";
const UNSURE_EMPLOYER = "Maybe Old Shop Test LLC";
const UNSURE_TOOL = "Recovery Machine Test Unit";

function run(actions: InterviewAction[], start: InterviewState): InterviewState {
  return actions.reduce(interviewReducer, start);
}

function finishedInterview(): InterviewState {
  let state = run(
    [
      { type: "state", fact: { kind: "trade", value: TRADE } },
      { type: "advance" },
      { type: "state", fact: { kind: "experienceLevel", value: "1–2 years" } },
      { type: "advance" },
      { type: "state", fact: { kind: "tool", value: "Multimeter" } },
      { type: "markUnsure", fact: { kind: "tool", value: UNSURE_TOOL } },
      { type: "state", fact: { kind: "certification", value: "EPA 608 Universal" } },
      { type: "markUnsure", fact: { kind: "certification", value: UNSURE_CERT } },
      { type: "advance" },
      { type: "state", fact: { kind: "targetTitle", value: TITLE } },
      { type: "advance" },
      { type: "addRole" },
      { type: "addRole" },
    ],
    newInterview(TODAY),
  );
  const [first, second] = state.roles;
  state = run(
    [
      ...roleFieldActions(state, first, "employer", "Test Air Co", false),
      { type: "state", fact: { kind: "jobTitle", value: "HVAC Helper", roleId: first } },
      { type: "state", fact: { kind: "startDate", value: "2024", roleId: first } },
      { type: "state", fact: { kind: "endDate", value: "Present", roleId: first } },
      { type: "state", fact: { kind: "duty", value: "Recovered refrigerant from split systems", roleId: first } },
      { type: "markUnsure", fact: { kind: "employer", value: UNSURE_EMPLOYER, roleId: second } },
      { type: "advance" },
      // Ticket #477 added the education step between work history and contact.
      { type: "advance" },
      { type: "setContact", field: "fullName", value: "Test Person" },
      { type: "setContact", field: "phone", value: "555-0100" },
      { type: "setContact", field: "cityState", value: "Testville, TX" },
      { type: "advance" },
    ],
    state,
  );
  assert.equal(state.step, "confirm");
  return state;
}

function savedIntake(state: InterviewState): Record<string, unknown> {
  return toIntake(toWizardData(state, { posting: "" }), "member@example.com");
}

test("the intake records that it came from an Interview session, and a wizard save keeps that", () => {
  const intake = savedIntake(finishedInterview());
  const meta = intake.meta as Record<string, unknown>;
  assert.equal(meta.intakeMode, "interview");
  assert.equal(meta.source, "guided_intake", "the server still reads it as a guided intake");
  const reread = fromIntake(intake, { trade: TRADE, title: TITLE, posting: "", fullName: null });
  assert.equal(reread.intakeMode, "interview");
  assert.equal((toIntake(reread, "member@example.com").meta as Record<string, unknown>).intakeMode, "interview");
});

test("a wizard-only intake carries no interview mark", () => {
  const meta = toIntake(emptyWizardData(), "member@example.com").meta as Record<string, unknown>;
  assert.equal("intakeMode" in meta, false);
  const reread = fromIntake({ meta: { intakeMode: "something-else" } }, { trade: TRADE, title: TITLE, posting: "", fullName: null });
  assert.equal(reread.intakeMode, undefined);
});

// Version 3 (first-job seekers) adds the optional `projects` and `honors`; the
// expected version changed from 2 to 3 on purpose, and version 2 joins the older
// versions that must still read the same way.
test("the intake schema is version 3, and versions 0, 1 and 2 still read the same way", () => {
  assert.equal(INTAKE_SCHEMA_VERSION, 3);
  const current = savedIntake(finishedInterview());
  assert.equal(intakeSchemaVersion(current), 3);
  for (const version of [undefined, 0, 1, 2]) {
    const older = JSON.parse(JSON.stringify(current)) as Record<string, unknown>;
    const meta = older.meta as Record<string, unknown>;
    delete meta.intakeMode;
    if (version === undefined) delete meta.schemaVersion;
    else meta.schemaVersion = version;
    const reread = fromIntake(older, { trade: TRADE, title: TITLE, posting: "", fullName: null });
    assert.deepEqual(reread.fieldValue.certifications, ["EPA 608 Universal"], `version ${String(version)}`);
    assert.equal(reread.roles[0].employer, "Test Air Co");
    assert.equal(reread.intakeMode, undefined);
  }
});

test("the checklist step opens the wizard where the finished interview does", () => {
  assert.equal(wizardStepFor("confirm"), STEP["work-history"]);
});

test("To-confirm items never reach the saved intake; a settled one does", () => {
  const state = finishedInterview();
  const before = JSON.stringify(savedIntake(state));
  for (const unsure of [UNSURE_CERT, UNSURE_EMPLOYER, UNSURE_TOOL]) assert.equal(before.includes(unsure), false, unsure);
  const cert = state.facts.find((fact) => fact.value === UNSURE_CERT);
  assert.ok(cert);
  const settled = run([{ type: "settleToConfirm", id: cert.id, value: UNSURE_CERT }], state);
  assert.equal(JSON.stringify(savedIntake(settled)).includes(UNSURE_CERT), true);
});

function draftTrying(): GeneratedResume {
  // TEST-ONLY model reply that tries to print the Customer's "not sure" items.
  return {
    basics: { fullName: "Test Person", targetTitle: TITLE, location: "Testville, TX", phone: "555-0100", email: "member@example.com" },
    summary: "HVAC helper with 1–2 years of field work.",
    skills: ["Multimeter", UNSURE_TOOL],
    certifications: [{ name: "EPA 608 Universal" }, { name: UNSURE_CERT }],
    experience: [
      { jobTitle: "HVAC Helper", employer: "Test Air Co", startDate: "2024", endDate: "Present", bullets: ["Recovered refrigerant from split systems."] },
      { jobTitle: "Helper", employer: UNSURE_EMPLOYER, startDate: "2022", endDate: "2023", bullets: ["Assisted technicians."] },
    ],
    education: [],
    additionalInformation: [],
  };
}

test("seam S4: generation from an interview sends no To-confirm item to the model and prints none", async () => {
  const intake = savedIntake(finishedInterview());
  const bodies: string[] = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    bodies.push(String(init?.body ?? ""));
    return modelReturns(draftTrying())(input, init);
  }) as typeof fetch;
  const generated = await generateThroughRoute(intake, TITLE, TRADE, fetcher);
  const sent = bodies.join("\n");
  const printed = JSON.stringify(generated);
  for (const unsure of [UNSURE_CERT, UNSURE_EMPLOYER, UNSURE_TOOL]) {
    assert.equal(sent.includes(unsure), false, `prompt must not carry ${unsure}`);
    assert.equal(printed.includes(unsure), false, `resume must not print ${unsure}`);
  }
  assert.deepEqual(generated.certifications.map((c) => c.name), ["EPA 608 Universal"]);
  assert.deepEqual(generated.experience.map((role) => role.employer), ["Test Air Co"]);
});

test("seam S4: no To-confirm item prints in the PDF or DOCX of any Template", async () => {
  const intake = savedIntake(finishedInterview());
  const generated = await generateThroughRoute(intake, TITLE, TRADE, modelReturns(draftTrying()));
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  for (const template of TEMPLATE_KEYS) {
    const track = isCareerTrack(template) ? template : "plain";
    for (const style of [undefined, defaultStyle(template)]) {
      const task = getDocument({ data: Uint8Array.from(await createResumePdf(generated, false, template, track, style)), isEvalSupported: false });
      let pdfText = "";
      try {
        const pdf = await task.promise;
        for (let n = 1; n <= pdf.numPages; n++) pdfText += (await (await pdf.getPage(n)).getTextContent()).items.map((item) => ("str" in item ? item.str : "")).join(" ");
      } finally {
        await task.destroy();
      }
      const zip = await JSZip.loadAsync(await createResumeDocx(generated, template, track, style));
      const docxText = await zip.file("word/document.xml")!.async("string");
      const label = `${template}${style ? " v2" : ""}`;
      assert.match(pdfText.replace(/\s+/g, " "), /EPA 608 Universal/, `${label} PDF prints the stated certification`);
      assert.match(docxText, /EPA 608 Universal/, `${label} DOCX prints the stated certification`);
      for (const unsure of [UNSURE_CERT, UNSURE_EMPLOYER, UNSURE_TOOL]) {
        assert.equal(pdfText.replace(/\s+/g, " ").includes(unsure), false, `${label} PDF must not print ${unsure}`);
        assert.equal(docxText.includes(unsure), false, `${label} DOCX must not print ${unsure}`);
      }
    }
  }
});
