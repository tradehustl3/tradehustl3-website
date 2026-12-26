import assert from "node:assert/strict";
import test from "node:test";

import { unsupportedNumbers } from "../worker/resume-builder-base";
import type { GeneratedResume } from "../worker/resume-documents";
import { canonicalSourceRecord, repairResumeFromSource, validateResumeAgainstSource } from "../worker/resume-quality";

// TEST-ONLY DATA. A fictional welder, and an accurate draft the old word matching rejected.
const intake = {
  contact: { fullName: "Dakota Reyes", email: "welder@example.com", phone: "(555) 010-0166", cityState: "Gary, IN" },
  career: {
    yearsExperience: "3–5 years",
    summaryNotes: "shop welder, mostly mig and flux core on structural steel, learning tig",
    skillsAndTools: "GMAW, FCAW, SMAW, plasma cutter, oxy-fuel torch, overhead crane, tape and square, reading weld symbols",
    licensesAndCertifications: "AWS D1.1 3G and 4G",
  },
  experience: [
    { jobTitle: "Welder / Fabricator", employer: "Lakefront Steel Fabricators", location: "Gary, IN", startDate: "Jan 2022", current: true, endDate: "", responsibilities: "weld beams, columns and stair stringers\nfit up from shop drawings\nflux core flat, vertical and overhead\ngrind, clean and check my own welds before qc\nmove steel with the overhead crane" },
    { jobTitle: "Production Welder", employer: "Harbor Trailer Works", location: "Hammond, IN", startDate: "Jun 2021", endDate: "Dec 2021", responsibilities: "mig welded trailer frames on a line\nkept up with the daily count\nchanged wire and tips" },
  ],
  education: "Welding Certificate, Calumet Shore Vocational School, Gary, IN, 2021",
  additionalDetails: "I passed my forklift class at work",
  targetJob: { title: "Structural Welder", company: "", location: "" },
  trade: "Welding & Fabrication",
};
const source = canonicalSourceRecord(intake, "Structural Welder", "Welding & Fabrication");
const draft: GeneratedResume = {
  basics: { fullName: "Dakota Reyes", targetTitle: "Structural Welder", location: "Gary, IN", phone: "(555) 010-0166", email: "welder@example.com" },
  summary: "Shop welder with 3–5 years of experience, primarily MIG and flux-core welding on structural steel. Holds AWS D1.1 3G and 4G certification and has hands-on experience welding beams, columns, and stair stringers. Reads weld symbols, fits up steel from shop drawings, and checks finished welds before quality control.",
  skills: ["FCAW (flux-core): flat, vertical, and overhead", "SMAW", "GMAW (MIG)", "Fit-up from shop drawings", "Reading weld symbols", "Plasma cutter", "Oxy-fuel torch", "Overhead crane operation", "Tape and square"],
  certifications: [{ name: "AWS D1.1 3G and 4G" }],
  experience: [
    { jobTitle: "Welder / Fabricator", employer: "Lakefront Steel Fabricators", location: "Gary, IN", startDate: "Jan 2022", endDate: "Present", bullets: [
      "Weld beams, columns, and stair stringers using flux-core in flat, vertical, and overhead positions.",
      "Fit up structural steel from shop drawings and move steel with an overhead crane.",
      "Grind and clean completed welds, then check them before quality control (QC).",
    ] },
    { jobTitle: "Production Welder", employer: "Harbor Trailer Works", location: "Hammond, IN", startDate: "Jun 2021", endDate: "Dec 2021", bullets: [
      "MIG-welded trailer frames on a production line and kept pace with the daily count.",
      "Changed wire and tips on MIG welding equipment used for trailer frame production.",
    ] },
  ],
  education: [{ credential: "Welding Certificate", institution: "Calumet Shore Vocational School", location: "Gary, IN", year: "2021" }],
  additionalInformation: ["Passed a workplace forklift class."],
};
const numbers = (generated: GeneratedResume) => unsupportedNumbers(generated, intake, "Structural Welder");
const codes = (generated: GeneratedResume, wordingReviewed = false) =>
  validateResumeAgainstSource(generated, source, numbers(generated).length, false, { wordingReviewed }).map(({ code }) => code);
const withBullet = (bullet: string): GeneratedResume => ({
  ...draft, experience: [{ ...draft.experience[0], bullets: [...draft.experience[0].bullets, bullet] }, draft.experience[1]],
});

test("an accurate draft in professional wording passes when the reviewer judges wording", () => {
  assert.deepEqual(codes(draft, true), []);
});

test("word forms and trade names for the same thing are supported even without a reviewer", () => {
  const generated: GeneratedResume = { ...draft, summary: "", additionalInformation: [], experience: [
    { ...draft.experience[0], bullets: ["Welded beams, columns and stair stringers", "Performed fit-up from shop drawings", "FCAW welding in flat, vertical and overhead positions", "Checked, cleaned and ground welds before quality control", "Moved steel with overhead cranes"] },
    { ...draft.experience[1], bullets: ["GMAW welding of trailer frames on a line", "Kept up with daily counts", "Changing wire and tips"] },
  ] };
  assert.deepEqual(codes(generated), []);
});

test("a code such as D1.1 is one term, not the number 1", () => {
  assert.deepEqual(numbers(draft), []);
  const changed = numbers({ ...draft, summary: draft.summary.replace("D1.1", "D1.5") });
  assert.equal(changed.length, 1, "a different code is still caught");
  assert.equal(numbers({ ...draft, summary: `${draft.summary} Completed 40 projects.` }).length, 1);
});

test("a summary may name a listed credential, but its number supports nothing else", () => {
  const flags = (summary: string) => unsupportedNumbers({ ...draft, summary }, { ...intake, career: { ...intake.career, licensesAndCertifications: "OSHA 30-Hour Construction\nEPA 608 Universal" } }, "Structural Welder")
    .filter(({ section }) => section === "career summary").length;
  assert.equal(flags("Welder with OSHA 30 and EPA Section 608 credentials."), 0);
  for (const summary of ["Welder on 30 projects.", "Welder with OSHA 10 training.", "Welder with OSHA 30 training and 30 awards."]) assert.ok(flags(summary) > 0, summary);
});

for (const [label, bullet, code] of [
  ["an invented duty", "Inspected refinery pressure vessels during turnaround shutdowns.", "unsupported_duty"],
  ["a process the customer did not name", "Weld beams and columns with PLC controls.", "unsupported_duty"],
] as const) {
  test(`review never excuses ${label}`, () => {
    assert.ok(codes(withBullet(bullet), true).includes(code));
  });
}

test("review never excuses a hard fact", () => {
  assert.ok(codes({ ...draft, experience: [{ ...draft.experience[0], employer: "Lakefront Bridge" }, draft.experience[1]] }, true).includes("changed_job_identity"));
  assert.ok(codes({ ...draft, experience: [{ ...draft.experience[0], startDate: "Jan 2020" }, draft.experience[1]] }, true).includes("changed_job_dates"));
  assert.ok(codes({ ...draft, certifications: [...draft.certifications, { name: "Certified Welding Inspector" }] }, true).includes("unsupported_credential"));
  assert.ok(codes({ ...draft, skills: [...draft.skills, "Pipe layout"] }, true).includes("unsupported_skill"));
  assert.ok(codes(withBullet("Weld beams, columns and stair stringers, 60 per week."), true).includes("unsupported_number"));
});

test("without a reviewer the strict rule still stops loose rewording", () => {
  assert.ok(codes(withBullet("Weld steel assemblies, following customer blueprints and tolerance requirements."), false).includes("unsupported_duty"));
});

test("repair does not list a skill twice, and keeps lines that are fine", () => {
  const repaired = repairResumeFromSource({ ...draft, skills: [...draft.skills, "Pipe layout"] }, source, false, { trade: "Welding & Fabrication", wordingReviewed: true });
  assert.deepEqual(repaired.skills, draft.skills);
  assert.deepEqual(repaired.experience.map(({ bullets }) => bullets), draft.experience.map(({ bullets }) => bullets));
  assert.equal(repaired.summary, draft.summary);
});

test("a line restored from the customer's notes starts with a capital", () => {
  const repaired = repairResumeFromSource({ ...draft, experience: [draft.experience[0], { ...draft.experience[1], bullets: ["Kept up with the daily count."] }] }, source);
  assert.deepEqual(repaired.experience[1].bullets, ["Kept up with the daily count.", "Mig welded trailer frames on a line", "Changed wire and tips"]);
});
