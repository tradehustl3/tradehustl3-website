import assert from "node:assert/strict";
import test from "node:test";

import { unsupportedNumbers, validateGeneratedResume } from "../worker/resume-builder-base";
import { withoutRejectedLines } from "../worker/ai/document-review";
import type { GeneratedResume } from "../worker/resume-documents";
import { hardenResumeStructure } from "../worker/resume-quality-hard-gate";
import { dedupeFinishedSkills } from "../worker/resume-section-classifier";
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

// Lines a live model wrote for fictional customers, each refused by the earlier rules.
const roleOf = (jobTitle: string, employer: string, responsibilities: string) => ({ jobTitle, employer, startDate: "Jan 2022", endDate: "Present", responsibilities });
function checkFor(role: ReturnType<typeof roleOf>, career: Record<string, string>, change: Partial<GeneratedResume>, bullets?: string[]) {
  const answers = { contact: intake.contact, career, experience: [role], targetJob: { title: role.jobTitle }, education: "", trade: "Facilities Maintenance" };
  const generated: GeneratedResume = {
    basics: draft.basics, summary: "", skills: [], certifications: [], education: [], additionalInformation: [], ...change,
    experience: [{ jobTitle: role.jobTitle, employer: role.employer, startDate: role.startDate, endDate: role.endDate, bullets: bullets ?? role.responsibilities.split("\n") }],
  };
  const record = canonicalSourceRecord(answers, role.jobTitle);
  return {
    numbers: unsupportedNumbers(generated, answers, role.jobTitle).map(({ token }) => token),
    codes: validateResumeAgainstSource(generated, record, 0, false, { wordingReviewed: true }).map(({ code }) => code),
    repaired: repairResumeFromSource(generated, record, false, { wordingReviewed: true, backfillCompetencies: false }),
  };
}
const electrician = roleOf("Journeyman Electrician", "Sawtooth Electric", "set and terminate panels up to 480v 3 phase\npull wire\nservice rooftop units from 3 to 25 tons");
const custodian = roleOf("Building Maintenance Technician", "Pinehollow Charter School", "answer work orders for a 3 building campus\nwalk the fire extinguishers every month and log it\nreplaced bearings, chains, cylinders and gearboxes");

test("the same number written another way is supported", () => {
  const { numbers, repaired } = checkFor(electrician, {}, { skills: ["Panel termination up to 480 V three-phase", "Rooftop unit repair (3 to 25 tons)"] },
    ["Set and terminate electrical panels rated up to 480 V three-phase.", "Pull wire.", "Service rooftop units from 3 to 25 tons."]);
  assert.deepEqual(numbers, []);
  assert.equal(repaired.experience[0].bullets[0], "Set and terminate electrical panels rated up to 480 V three-phase.");
  assert.deepEqual(checkFor(electrician, {}, { skills: ["Panel termination up to 600 V"] }).numbers, ["600"]);
});

test("a reviewed skill may sum up several notes, but not add a tool", () => {
  const skills = ["Bearing, chain, cylinder, and gearbox replacement", "Monthly fire extinguisher checks and logging"];
  assert.deepEqual(checkFor(custodian, {}, { skills }).codes, []);
  for (const skill of ["Boiler tuning", "SAP", "PLC troubleshooting"]) assert.ok(checkFor(custodian, {}, { skills: [skill] }).codes.includes("unsupported_skill"), skill);
});

test("a duty may name the employer's setting", () => {
  const bullets = ["Respond to building maintenance work orders across a three-building charter school campus.", "Check fire extinguishers monthly and record the checks in a log.", "Replaced bearings, chains, cylinders, and gearboxes."];
  assert.deepEqual(checkFor(custodian, {}, {}, bullets).codes, []);
});

test("a listed credential may be repeated under additional information", () => {
  const career = { licensesAndCertifications: "OSHA 30-Hour General Industry" };
  assert.deepEqual(checkFor(custodian, career, { additionalInformation: ["OSHA 30-Hour General Industry"] }).numbers, []);
  assert.deepEqual(checkFor(custodian, career, { additionalInformation: ["OSHA 10-Hour General Industry"] }).numbers, ["10"]);
});

test("a credential being studied for may be stated only that way", () => {
  const career = { summaryNotes: "I am studying for my EPA 608 but have not taken the test yet" };
  assert.deepEqual(checkFor(custodian, career, { additionalInformation: ["Studying for EPA 608."] }).codes, []);
  assert.ok(checkFor(custodian, career, { additionalInformation: ["EPA 608 certified."] }).codes.includes("unsupported_additional_information"));
});

test("a stated goal does not count against the summary", () => {
  const career = { summaryNotes: "just finished trade school, lab work on split systems" };
  const summary = "Trade school graduate with lab work on split systems. Seeking an apprenticeship to assist lead installers and grow with a contractor.";
  assert.deepEqual(checkFor(custodian, career, { summary }).codes, []);
});

test("education without a school is kept", () => {
  const checked = validateGeneratedResume({ ...draft, education: [{ credential: "GED", institution: "", location: "", year: "2015" }] });
  assert.deepEqual(checked.ok && checked.resume.education.map(({ credential, year }) => [credential, year]), [["GED", "2015"]]);
});

test("lines the reviewer still refuses are taken out, within limits", () => {
  const refuse = (...paths: string[]) => paths.map((path) => ({ check: "unsupported_claim" as const, path, problem: "x" }));
  const trimmed = withoutRejectedLines(draft, refuse("skills.1", "experience.0.bullets.2", "additionalInformation.0"))!;
  assert.deepEqual(trimmed.skills, draft.skills.filter((_, index) => index !== 1));
  assert.equal(trimmed.experience[0].bullets.length, 2);
  assert.deepEqual(trimmed.additionalInformation, []);
  const issued = { ...draft, certifications: [{ name: "AWS D1.1 3G and 4G", issuer: "Lakefront Steel" }] };
  assert.deepEqual(withoutRejectedLines(issued, [{ check: "wrong_credential", path: "certifications.0.issuer", problem: "x" }])!.certifications, [{ name: "AWS D1.1 3G and 4G" }]);
  for (const paths of [["summary"], ["skills.99"], ["certifications.0"], ["skills.0", "skills.1", "skills.2", "skills.3"], ["experience.1.bullets.0", "experience.1.bullets.1"]]) {
    assert.equal(withoutRejectedLines(draft, refuse(...paths)), null, paths.join());
  }
  assert.equal(withoutRejectedLines(draft, [{ check: "wrong_date", path: "experience.0.bullets.0", problem: "x" }]), null);
});

test("the finished resume keeps a skill phrase whole and still splits a plain list", () => {
  const long = "Electrical and controls troubleshooting: variable frequency drives (VFDs), contactors, and economizers";
  const skills = ["FCAW (flux-core): flat, vertical, and overhead", "Bearing, chain, and gearbox replacement", "Rooftop units (gas, electric)", "Panel terminations up to 480 V, three-phase", long];
  assert.deepEqual(dedupeFinishedSkills(skills), skills);
  assert.deepEqual(dedupeFinishedSkills(["Multimeter, manifold gauges, brazing", "Brazing"]), ["Multimeter", "manifold gauges", "brazing"]);
  const checked = validateGeneratedResume({ ...draft, skills: [long] });
  assert.deepEqual(checked.ok && checked.resume.skills, [long]);
  assert.deepEqual(hardenResumeStructure(draft, intake, "Structural Welder").skills, draft.skills);
});
