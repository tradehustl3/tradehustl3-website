import assert from "node:assert/strict";
import test from "node:test";
import type { GeneratedResume } from "../worker/resume-documents";
import {
  evaluateCriticalResumeGate,
  hardenResumeCriticalFacts,
} from "../worker/resume-quality-hard-gate";

const intake = {
  contact: {
    fullName: "Kam Ellis",
    email: "kam@example.com",
    phone: "404-555-0100",
    cityState: "Atlanta, GA",
  },
  targetJob: { title: "Facilities Maintenance Technician" },
  fieldValue: {
    certifications: ["EPA 608"],
    technicalSkills: ["HVAC diagnostics", "Plumbing repair", "Preventive maintenance"],
    tools: ["Multimeter", "Gauge manifolds"],
    equipmentSystems: ["Split systems", "Heat pumps"],
  },
  experience: [
    {
      employer: "Property Services LLC",
      jobTitle: "Maintenance Technician",
      location: "Atlanta, GA",
      startDate: "2021",
      endDate: "Present",
      responsibilities: "Diagnosed HVAC faults. Repaired plumbing fixtures. Completed preventive maintenance.",
    },
  ],
  education: "HVAC Technical Certificate — Metro Technical College",
};

const incomplete: GeneratedResume = {
  basics: {
    fullName: "Kam Ellis",
    targetTitle: "Facilities Maintenance Technician",
    location: "Atlanta, GA",
    phone: "404-555-0100",
    email: "kam@example.com",
  },
  summary: "Skilled trades professional with verified experience in HVAC diagnostics and plumbing repair.",
  skills: ["HVAC diagnostics", "Plumbing repair", "Preventive maintenance"],
  certifications: [{ name: "EPA 608" }],
  experience: [{
    employer: "Property Services LLC",
    jobTitle: "Maintenance Technician",
    location: "Atlanta, GA",
    startDate: "2021",
    endDate: "Present",
    bullets: [
      "Diagnosed HVAC faults.",
      "Repaired plumbing fixtures.",
      "Completed preventive maintenance.",
    ],
  }],
  education: [],
  additionalInformation: [],
};

test("hard gate restores verified education that the model dropped", () => {
  const hardened = hardenResumeCriticalFacts(incomplete, intake, "Facilities Maintenance Technician");
  assert.equal(hardened.education.length, 1);
  assert.equal(hardened.education[0].credential, "HVAC Technical Certificate");
  assert.equal(hardened.education[0].institution, "Metro Technical College");
});

test("hard gate returns a checkout-ready resume only after critical facts are preserved", () => {
  const result = evaluateCriticalResumeGate(incomplete, intake, "Facilities Maintenance Technician");
  assert.equal(result.resume.education.length, 1);
  assert.equal(result.issues.length, 0);
  assert.equal(result.ready, true);
  assert.ok(result.score >= 80);
});

test("hard gate blocks a resume that loses verified contact information", () => {
  const result = evaluateCriticalResumeGate({
    ...incomplete,
    basics: { ...incomplete.basics, phone: "" },
  }, intake, "Facilities Maintenance Technician");
  assert.equal(result.ready, true);
  assert.equal(result.resume.basics.phone, "404-555-0100");
});

test("hard gate keeps source facts instead of inventing replacement education", () => {
  const result = evaluateCriticalResumeGate({
    ...incomplete,
    education: [{ credential: "Bachelor of Engineering", institution: "Invented University" }],
  }, intake, "Facilities Maintenance Technician");
  assert.equal(result.ready, true);
  assert.equal(JSON.stringify(result.resume).includes("Invented University"), false);
  assert.equal(JSON.stringify(result.resume).includes("Metro Technical College"), true);
});

test("hard gate replaces corrupted model contact data with verified intake values", () => {
  const result = evaluateCriticalResumeGate({
    ...incomplete,
    basics: {
      ...incomplete.basics,
      fullName: "Kam Ellis - candidate maybe?",
      email: "wrong-model-email@example.net",
      phone: "404-555-0100 wait use this number instead maybe 404-555-0100",
      location: "Atlanta, GA or nearby",
    },
  }, intake, "Facilities Maintenance Technician");

  assert.equal(result.ready, true);
  assert.equal(result.resume.basics.fullName, "Kam Ellis");
  assert.equal(result.resume.basics.email, "kam@example.com");
  assert.equal(result.resume.basics.phone, "404-555-0100");
  assert.equal(result.resume.basics.location, "Atlanta, GA");
});

test("hard gate rejects a credential-only intake instead of approving a nearly blank resume", () => {
  const thinIntake = {
    contact: { fullName: "Kamyren Ellis", email: "example@example.com" },
    targetJob: { title: "HVAC" },
    career: { yearsExperience: "Less than 1 year" },
    fieldValue: { certifications: ["ASME Section IX"] },
    experience: [],
  };
  const thinResume: GeneratedResume = {
    basics: { fullName: "Kamyren Ellis", targetTitle: "HVAC", email: "example@example.com" },
    summary: "HVAC professional with ASME Section IX credential and less than 1 year of experience.",
    skills: [],
    certifications: [{ name: "ASME Section IX" }],
    experience: [],
    education: [],
    additionalInformation: [],
  };

  const result = evaluateCriticalResumeGate(thinResume, thinIntake, "HVAC");
  assert.equal(result.ready, false);
  assert.ok(result.issues.some((issue) => /job, apprenticeship, school or lab project/i.test(issue)));
  assert.ok(result.issues.some((issue) => /at least two real tools/i.test(issue)));
});

test("hard gate still accepts an entry-level candidate with training and hands-on skills", () => {
  const entryLevelIntake = {
    contact: { fullName: "Devon Price" },
    targetJob: { title: "HVAC Apprentice" },
    career: {
      yearsExperience: "No paid experience yet",
      summaryNotes: "Trade-school graduate with hands-on lab training and a strong safety mindset",
      skillsAndTools: "Brazing, multimeter",
      licensesAndCertifications: "OSHA ten",
    },
    experience: [],
    education: "HVAC Certificate — Akron Career Center",
  };
  const entryLevelResume: GeneratedResume = {
    basics: { fullName: "Devon Price", targetTitle: "HVAC Apprentice" },
    summary: "Trade-school graduate with hands-on lab training and a strong safety mindset.",
    skills: ["Brazing", "Multimeter"],
    certifications: [{ name: "OSHA 10" }],
    experience: [],
    education: [{ credential: "HVAC Certificate", institution: "Akron Career Center" }],
    additionalInformation: [],
  };

  const result = evaluateCriticalResumeGate(entryLevelResume, entryLevelIntake, "HVAC Apprentice");
  assert.equal(result.ready, true);
});

test("HVAC Excellence survives final review once and is restored only from supplied facts", () => {
  const verified = { ...intake, fieldValue: { ...intake.fieldValue, certifications: ["EPA 608", "HVAC Excellence"] } };
  for (const draft of [incomplete, { ...incomplete, certifications: [{ name: "HVAC Excellence" }, { name: "HVAC Excellence" }] }]) {
    const result = evaluateCriticalResumeGate(draft, verified, intake.targetJob.title);
    assert.equal(result.ready, true);
    assert.deepEqual(result.issues, []);
    assert.equal(result.resume.certifications.filter(c => c.name === "HVAC Excellence").length, 1);
  }
  assert.ok(!evaluateCriticalResumeGate(incomplete, intake, intake.targetJob.title).resume.certifications.some(c => c.name === "HVAC Excellence"));
});

test("a rejected first build leaves the retry free to use Lead on Field Pro", async () => {
  const { handleResumeBuilderRoute } = await import("../worker/resume-builder");
  const { harness, modelReturns } = await import("./helpers/resume-generation-harness");
  const saved = { ...intake, fieldValue: { ...intake.fieldValue, certifications: ["EPA 608", "HVAC Excellence"] } };
  const h = harness(saved, intake.targetJob.title, "HVAC & Refrigeration");
  const tracks: string[] = [];
  const build = (draft: GeneratedResume, writingTrack: string) => handleResumeBuilderRoute(
    new Request("https://tradehustl3.com/api/resume-builder/resumes/resume-1/generate", {
      method: "POST",
      headers: {
        Origin: "https://tradehustl3.com", "Content-Type": "application/json",
        Cookie: "tradehustl3_resume_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      },
      body: JSON.stringify({ writingTrack }),
    }),
    {
      DB: h.DB as unknown as D1Database, BOOKS: h.BOOKS as unknown as R2Bucket,
      RESUME_AI_PROVIDER: "gemini", RESUME_AI_BRIDGE_URL: "https://resume-ai-bridge.example.run.app",
      RESUME_AI_BRIDGE_SECRET: "bridge-secret",
    },
    {
      geminiFetch: modelReturns(draft),
      createDocx: async (_, _theme, track) => { tracks.push(String(track)); return new Uint8Array([1]); },
      createPdf: async (_, _preview, _theme, track) => { tracks.push(String(track)); return new Uint8Array([2]); },
    },
  );
  const failed = await build({ ...incomplete, summary: "My maintenance experience includes HVAC diagnostics and plumbing repair." }, "plain");
  assert.equal(failed?.status, 422, await failed?.clone().text());
  assert.equal((await failed?.json() as { runConsumed: boolean }).runConsumed, false);
  assert.equal(h.state.status, "draft");
  assert.equal(h.state.generatedJson, null);
  assert.deepEqual(tracks, []);
  const retry = await build(incomplete, "lead");
  assert.equal(retry?.status, 200, await retry?.clone().text());
  assert.equal(h.state.track, "lead");
  assert.deepEqual(tracks, ["lead", "lead", "lead"]);
  assert.match(String(h.state.generatedJson), /HVAC Excellence/);
  assert.equal((await build(incomplete, "plain"))?.status, 402);
});
