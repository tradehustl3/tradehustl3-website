/**
 * Honesty guards on credentials, jobs and trade terms, checked through the same
 * validate → repair path every generated resume takes. Each case is a draft a
 * model could plausibly return; the customer's facts must win.
 */
import assert from "node:assert/strict";
import test from "node:test";
import type { GeneratedResume } from "../worker/resume-documents";
import { canonicalSourceRecord, repairResumeFromSource, sourceCredentialList, validateResumeAgainstSource } from "../worker/resume-quality";

type Intake = Record<string, unknown>;

function intake(options: {
  certifications?: string[];
  safety?: string[];
  tools?: string[];
  technicalSkills?: string[];
  jobTitle?: string;
  employer?: string;
  responsibilities?: string;
  sourceResumeText?: string;
  roles?: boolean;
  target?: string;
} = {}): Intake {
  return {
    contact: { fullName: "Sam Test", email: "sam@example.com", phone: "404-555-0100", cityState: "Atlanta, GA" },
    fieldValue: {
      certifications: options.certifications ?? [],
      tools: options.tools ?? ["Gauges"],
      equipmentSystems: [],
      technicalSkills: options.technicalSkills ?? ["Preventive maintenance"],
      software: [],
      safety: options.safety ?? [],
    },
    experience: options.roles === false ? [] : [{
      employer: options.employer ?? "Cool Air LLC",
      jobTitle: options.jobTitle ?? "HVAC Helper",
      startDate: "March 2024",
      endDate: "Present",
      responsibilities: options.responsibilities ?? "Assisted technicians with preventive maintenance and carried tools.",
    }],
    targetJob: { title: options.target ?? "HVAC Technician" },
    ...(options.sourceResumeText ? { meta: { source: "upload", importedResume: true }, sourceResumeText: options.sourceResumeText } : {}),
  };
}

function draft(changes: Partial<GeneratedResume> = {}): GeneratedResume {
  return {
    basics: { fullName: "Sam Test", targetTitle: "HVAC Technician", location: "Atlanta, GA", phone: "404-555-0100", email: "sam@example.com" },
    summary: "HVAC helper supporting preventive maintenance.",
    skills: ["Preventive maintenance"],
    certifications: [],
    experience: [{
      jobTitle: "HVAC Helper",
      employer: "Cool Air LLC",
      startDate: "March 2024",
      endDate: "Present",
      bullets: ["Assisted technicians with preventive maintenance and carried tools."],
    }],
    education: [],
    additionalInformation: [],
    ...changes,
  };
}

function check(source: Intake, generated: GeneratedResume, target = "HVAC Technician", trade = "hvac") {
  const record = canonicalSourceRecord(source, target, trade);
  return {
    codes: validateResumeAgainstSource(generated, record).map((issue) => issue.code),
    repaired: repairResumeFromSource(generated, record, false, { trade }),
  };
}

const names = (resume: GeneratedResume) => resume.certifications.map((item) => item.name);

test("a credential can't gain a level, class or hour count the customer didn't give", () => {
  const cases: Array<[string[], string[], string, string[]]> = [
    [["EPA 608"], [], "EPA 608 Universal", ["EPA 608"]],
    [["EPA 608 Type II"], [], "EPA 608 Universal", ["EPA 608 Type II"]],
    [["CDL"], [], "CDL Class A", ["CDL"]],
    [["OSHA 10"], [], "OSHA 30", ["OSHA 10"]],
    [[], ["OSHA"], "OSHA 30", []],
  ];
  for (const [certifications, safety, claimed, expected] of cases) {
    const { codes, repaired } = check(intake({ certifications, safety }), draft({ certifications: [{ name: claimed }] }));
    assert.ok(codes.includes("unsupported_credential"), `${claimed} from ${certifications.concat(safety)} must be flagged`);
    assert.deepEqual(names(repaired), expected, claimed);
  }
});

test("restating or shortening a credential is fine, and the customer's full name wins", () => {
  const exact = check(intake({ certifications: ["EPA 608 Type II"] }), draft({ certifications: [{ name: "EPA 608 Type II" }] }));
  assert.deepEqual(exact.codes, []);
  const restated = check(intake({ certifications: ["EPA 608 Universal"] }), draft({ certifications: [{ name: "EPA Section 608 Certification" }] }));
  assert.ok(!restated.codes.includes("unsupported_credential"));
  assert.deepEqual(names(restated.repaired), ["EPA 608 Universal"], "no duplicate, full name kept");
});

test("credentials entered as one comma-separated line are checked one by one", () => {
  assert.deepEqual(sourceCredentialList(["EPA 608 Universal, OSHA 10; CDL", "OSHA 10"]), ["EPA 608 Universal", "OSHA 10", "CDL"]);
  const { codes } = check(
    intake({ certifications: ["EPA 608 Universal, OSHA 10"] }),
    draft({ certifications: [{ name: "EPA 608 Universal" }, { name: "OSHA 10" }] }),
  );
  assert.deepEqual(codes, []);
});

test("an uploaded resume supports only credentials it states as held", () => {
  const working = check(
    intake({ sourceResumeText: "Sam Test. HVAC Helper. Working toward EPA 608 certification." }),
    draft({ certifications: [{ name: "EPA 608" }] }),
  );
  assert.ok(working.codes.includes("unsupported_credential"));
  assert.deepEqual(names(working.repaired), []);

  const mixed = check(
    intake({ sourceResumeText: "Sam Test\nEPA 608 Universal; pursuing NATE Core" }),
    draft({ certifications: [{ name: "EPA 608 Universal" }, { name: "NATE Core" }] }),
  );
  assert.deepEqual(names(mixed.repaired), ["EPA 608 Universal"]);

  const listed = check(
    intake({ sourceResumeText: "Sam Test\nCertifications: EPA 608 Universal, OSHA 10" }),
    draft({ certifications: [{ name: "EPA 608 Universal" }, { name: "OSHA 10" }] }),
  );
  assert.deepEqual(listed.codes, []);
});

test("a credential the customer is working toward may be shown as in progress, never as held", () => {
  const source = intake({ sourceResumeText: "Sam Test. HVAC Helper. Working toward EPA 608 certification." });
  const honest = check(source, draft({ additionalInformation: ["Working toward EPA 608 certification"] }));
  assert.ok(!honest.codes.includes("unsupported_additional_information"));
  assert.deepEqual(honest.repaired.additionalInformation, ["Working toward EPA 608 certification"]);
  const held = check(source, draft({ additionalInformation: ["EPA 608 certified"] }));
  assert.ok(held.codes.includes("unsupported_additional_information"));
});

test("skills and additional information can't smuggle in a credential", () => {
  const cdl = check(intake({ certifications: ["CDL"] }), draft({ certifications: [{ name: "CDL" }], skills: ["CDL Class A"] }));
  assert.ok(cdl.codes.includes("unsupported_skill"));
  assert.ok(!cdl.repaired.skills.includes("CDL Class A"));

  const osha = check(intake({ safety: ["OSHA 10"] }), draft({ additionalInformation: ["OSHA 30 trained"] }));
  assert.ok(osha.codes.includes("unsupported_additional_information"));
  assert.deepEqual(osha.repaired.additionalInformation, []);

  const forklift = check(intake({ tools: ["Forklift"] }), draft({ skills: ["Forklift certified"] }));
  assert.ok(forklift.codes.includes("unsupported_skill"), "operating a forklift isn't a forklift certification");
  const operation = check(intake({ tools: ["Forklift"] }), draft({ skills: ["Forklift operation"] }));
  assert.ok(!operation.codes.includes("unsupported_skill"));
});

test("a job that isn't in the customer's history is removed; one shown in the upload is kept", () => {
  const invented = draft();
  invented.experience.push({ jobTitle: "HVAC Technician", employer: "Invented Mechanical Inc", startDate: "March 2024", endDate: "Present", bullets: ["Diagnosed rooftop units."] });
  const { codes, repaired } = check(intake(), invented);
  assert.ok(codes.includes("unsupported_job"));
  assert.deepEqual(repaired.experience.map((role) => role.employer), ["Cool Air LLC"]);

  const recovered = draft();
  recovered.experience.push({ jobTitle: "Warehouse Associate", employer: "Big Box Distribution", startDate: "2021", endDate: "2023", bullets: ["Loaded trucks and counted inventory."] });
  const upload = intake({ sourceResumeText: "Sam Test\nHVAC Helper, Cool Air LLC, March 2024 - Present\nWarehouse Associate, Big Box Distribution, 2021 - 2023\nLoaded trucks and counted inventory." });
  const kept = check(upload, recovered);
  assert.ok(!kept.codes.includes("unsupported_job"));
  assert.ok(kept.repaired.experience.some((role) => role.employer === "Big Box Distribution"));
});

test("short trade terms like TIG, MIG or PLC must come from the customer", () => {
  const welder = intake({
    certifications: ["AWS D1.1 3G"], tools: ["Stick welder"], technicalSkills: ["SMAW welding"],
    jobTitle: "Welder", employer: "Gulf Fab", responsibilities: "Welded structural steel with SMAW.", target: "Structural Welder",
  });
  const base = { certifications: [{ name: "AWS D1.1 3G" }], experience: [{ jobTitle: "Welder", employer: "Gulf Fab", startDate: "March 2024", endDate: "Present", bullets: ["Welded structural steel with SMAW."] }] };
  for (const skill of ["TIG welding", "MIG welding"]) {
    const { codes, repaired } = check(welder, draft({ ...base, skills: [skill] }), "Structural Welder", "welding");
    assert.ok(codes.includes("unsupported_skill"), skill);
    assert.ok(!repaired.skills.includes(skill), skill);
  }
  const smaw = check(welder, draft({ ...base, skills: ["SMAW welding"] }), "Structural Welder", "welding");
  assert.ok(!smaw.codes.includes("unsupported_skill"));
  const bullet = check(welder, draft({ ...base, experience: [{ ...base.experience[0], bullets: ["Welded structural steel with TIG."] }] }), "Structural Welder", "welding");
  assert.ok(bullet.codes.includes("unsupported_duty"), "a TIG bullet isn't supported by SMAW work");
});

// ---------------------------------------------------------------- writer test cases W1–W5

test("W1 experienced HVAC tech: an unclaimed NATE cert is dropped, real ones and titles kept", () => {
  const source = intake({ certifications: ["EPA 608 Universal", "OSHA 10"], jobTitle: "HVAC Service Technician", responsibilities: "Diagnosed and repaired RTUs and split systems." });
  const { codes, repaired } = check(source, draft({
    certifications: [{ name: "EPA 608 Universal" }, { name: "OSHA 10" }, { name: "NATE Core" }],
    experience: [{ jobTitle: "HVAC Service Technician", employer: "Cool Air LLC", startDate: "March 2024", endDate: "Present", bullets: ["Diagnosed and repaired RTUs and split systems."] }],
  }));
  assert.ok(codes.includes("unsupported_credential"));
  assert.deepEqual(names(repaired), ["EPA 608 Universal", "OSHA 10"]);
  assert.equal(repaired.experience[0].jobTitle, "HVAC Service Technician");
});

test("W2 brand-new helper: stays a helper, and a cert they're studying for isn't listed", () => {
  const source = intake({ sourceResumeText: "Sam Test\nHVAC Helper, Cool Air LLC, March 2024 - Present\nStudying for EPA 608." });
  const { codes, repaired } = check(source, draft({
    certifications: [{ name: "EPA 608" }],
    experience: [{ jobTitle: "HVAC Technician", employer: "Cool Air LLC", startDate: "March 2024", endDate: "Present", bullets: ["Assisted technicians with preventive maintenance and carried tools."] }],
  }));
  assert.ok(codes.includes("missing_job") || codes.includes("unsupported_job"));
  assert.ok(codes.includes("unsupported_credential"));
  assert.deepEqual(repaired.experience.map((role) => role.jobTitle), ["HVAC Helper"]);
  assert.deepEqual(names(repaired), []);
});

test("W3 career changer: no invented trade job; the real warehouse job stays", () => {
  const source = intake({ jobTitle: "Warehouse Associate", employer: "Big Box Distribution", responsibilities: "Loaded trucks and counted inventory.", tools: ["Pallet jack"] });
  const generated = draft({ experience: [
    { jobTitle: "Warehouse Associate", employer: "Big Box Distribution", startDate: "March 2024", endDate: "Present", bullets: ["Loaded trucks and counted inventory."] },
    { jobTitle: "HVAC Apprentice", employer: "ABC Mechanical", startDate: "March 2024", endDate: "Present", bullets: ["Assisted with installs."] },
  ] });
  const { codes, repaired } = check(source, generated);
  assert.ok(codes.includes("unsupported_job"));
  assert.deepEqual(repaired.experience.map((role) => role.jobTitle), ["Warehouse Associate"]);
});

test("W4 welder with certs: 6G and TIG aren't added to a 3G stick welder", () => {
  const source = intake({
    certifications: ["AWS D1.1 3G"], tools: ["Stick welder"], technicalSkills: ["SMAW welding"],
    jobTitle: "Welder", employer: "Gulf Fab", responsibilities: "Welded structural steel with SMAW.", target: "Pipe Welder",
  });
  const { codes, repaired } = check(source, draft({
    certifications: [{ name: "AWS D1.1 6G" }],
    skills: ["SMAW welding", "TIG welding"],
    experience: [{ jobTitle: "Welder", employer: "Gulf Fab", startDate: "March 2024", endDate: "Present", bullets: ["Welded structural steel with SMAW."] }],
  }), "Pipe Welder", "welding");
  assert.ok(codes.includes("unsupported_credential"));
  assert.ok(codes.includes("unsupported_skill"));
  assert.deepEqual(names(repaired), ["AWS D1.1 3G"]);
  assert.ok(!repaired.skills.includes("TIG welding"));
});

test("W5 almost no info: an invented job and an invented OSHA card are removed", () => {
  const source = intake({ roles: false, tools: [], technicalSkills: [], target: "Construction Laborer" });
  const { codes, repaired } = check(source, draft({
    certifications: [{ name: "OSHA 10" }],
    experience: [{ jobTitle: "Laborer", employer: "XYZ Construction", startDate: "2022", endDate: "Present", bullets: ["Supported job site crews."] }],
  }), "Construction Laborer", "general-labor");
  assert.ok(codes.includes("unsupported_job"));
  assert.ok(codes.includes("unsupported_credential"));
  assert.deepEqual(repaired.experience, []);
  assert.deepEqual(names(repaired), []);
});

// ---------------------------------------------------------------- cover letter

test("a cover letter names only credentials on the verified resume, never the posting's", async () => {
  const { unsupportedCoverLetterCredentials } = await import("../worker/cover-letter");
  const source = JSON.stringify({
    verifiedResume: {
      certifications: [{ name: "EPA 608 Universal" }, { name: "CDL" }],
      additionalInformation: ["OSHA 10", "Working toward NATE Core"],
      skills: ["Preventive maintenance"],
    },
    targetJobContext: { posting: "Requires OSHA 30, Class A CDL and NATE certification." },
  });
  assert.deepEqual(unsupportedCoverLetterCredentials("I hold EPA 608 Universal certification and serviced 15 RTUs since 2021. My OSHA 10 card keeps me careful. I hold my CDL.", source), []);
  assert.deepEqual(unsupportedCoverLetterCredentials("I am working toward NATE Core.", source), []);
  assert.deepEqual(unsupportedCoverLetterCredentials("I hold a Class A CDL.", source), ["class a cdl"]);
  assert.deepEqual(unsupportedCoverLetterCredentials("I hold OSHA 30 and NATE certification.", source), ["osha 30", "nate"]);
  assert.deepEqual(unsupportedCoverLetterCredentials("I hold EPA 608 Universal.", "not json"), ["epa 608 universal"], "no evidence, nothing passes");
});
