import assert from "node:assert/strict";
import test from "node:test";

import type { GeneratedResume } from "../worker/resume-documents";
import { evaluateCriticalResumeGate } from "../worker/resume-quality-hard-gate";
import { isListedCredential } from "../worker/resume-section-classifier";

// TEST-ONLY DATA. Fictional customer.
const intake = (licensesAndCertifications: string) => ({
  contact: { fullName: "Dakota Reyes", email: "dakota@example.com", phone: "(555) 010-0166", cityState: "Gary, IN" },
  career: { yearsExperience: "3-5 years", summaryNotes: "Shop welder on structural steel.", skillsAndTools: "GMAW, FCAW, plasma cutter", licensesAndCertifications },
  experience: [{ jobTitle: "Welder", employer: "Lakefront Steel", startDate: "Jan 2022", current: true, responsibilities: "Weld beams and columns\nFit up parts from shop drawings\nGrind and clean finished welds" }],
  education: "",
  targetJob: { title: "Structural Welder" },
  trade: "Welding & Fabrication",
});
const draft = (certifications: string[]): GeneratedResume => ({
  basics: { fullName: "Dakota Reyes", targetTitle: "Structural Welder" },
  summary: "Shop welder on structural steel.",
  skills: ["GMAW", "FCAW", "plasma cutter"],
  certifications: certifications.map((name) => ({ name })),
  experience: [{ jobTitle: "Welder", employer: "Lakefront Steel", startDate: "Jan 2022", endDate: "Present", bullets: ["Weld beams and columns", "Fit up parts from shop drawings", "Grind and clean finished welds"] }],
  education: [], additionalInformation: [],
});
const finished = (entered: string, drafted: string[]) => {
  const gate = evaluateCriticalResumeGate(draft(drafted), intake(entered), "Structural Welder");
  return { names: gate.resume.certifications.map(({ name }) => name), ready: gate.ready };
};

for (const credential of [
  "AWS D1.1 3G and 4G", "Backflow Prevention Assembly Tester", "CDL Class A", "Certified Maintenance & Reliability Technician (CMRT)", "NATE Core", "TWIC card",
]) {
  test(`the credential a customer listed is printed: ${credential}`, () => {
    assert.deepEqual(finished(credential, [credential]), { names: [credential], ready: true });
    assert.deepEqual(finished(credential, []), { names: [credential], ready: true }, "restored when the draft leaves it out");
  });
}

test("an unlisted credential in the draft is still removed", () => {
  assert.deepEqual(finished("AWS D1.1 3G and 4G", ["AWS D1.1 3G and 4G", "Forklift Operator Card"]).names, ["AWS D1.1 3G and 4G"]);
});

for (const [entered, drafted] of [["OSHA ten", "OSHA 10-Hour"], ["CDL Class A", "Class A CDL"], ["NATE Core", "NATE Certified Core"]]) {
  test(`one credential in two wordings prints once: ${entered} / ${drafted}`, () => {
    assert.deepEqual(finished(entered, [drafted]).names, [drafted]);
  });
}

test("different levels of one credential both print", () => {
  assert.deepEqual(finished("OSHA 10\nOSHA 30", ["OSHA 10"]).names, ["OSHA 10", "OSHA 30"]);
});

test("a draft that adds to a listed credential is replaced by what the customer wrote", () => {
  assert.deepEqual(finished("AWS D1.1 3G and 4G", ["AWS D1.1 3G and 4G and 6G"]).names, ["AWS D1.1 3G and 4G"]);
});

for (const answer of ["None", "none yet", "N/A", "No", "Not certified", "working on my CWI", "Studying for NATE Core", "Will take the CWI test in May", "I have ten years experience welding", "Certifications"]) {
  test(`an answer that is not a held credential is not printed: ${answer}`, () => {
    assert.equal(isListedCredential(answer), false);
    assert.deepEqual(finished(answer, []).names, []);
  });
}
