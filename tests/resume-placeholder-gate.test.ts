import assert from "node:assert/strict";
import test from "node:test";
import type { GeneratedResume } from "../worker/resume-documents";
import { factLines, isPlaceholderLine, isPlaceholderValue, stripPlaceholderLines } from "../worker/resume-placeholders";
import { assessIntakeSubstance, canonicalSourceRecord } from "../worker/resume-quality";
import { evaluateCriticalResumeGate, thinResumeIssues } from "../worker/resume-quality-hard-gate";
import { generateThroughRoute, harness, modelReturns } from "./helpers/resume-generation-harness";
import { handleResumeBuilderRoute } from "../worker/resume-builder";

// TEST-ONLY: a blank resume template, the shape of the preview reported on Dec 22, 2026.
const BLANK_TEMPLATE = `YOUR NAME
Your City, State | (XXX) XXX-XXXX | yourname@email.com
PROFESSIONAL SUMMARY
Write two or three sentences about your experience here.
WORK EXPERIENCE
Job Title, Company Name, City, State, Month Year - Month Year
Describe your responsibilities and accomplishments here.
SKILLS
List your skills here.`;
const TITLE = "Facilities Maintenance Resume";
const TRADE = "Facilities Maintenance";

// TEST-ONLY: what a model returned for that template, before the honesty checks strip it.
function placeholderDraft(): GeneratedResume {
  return {
    basics: { fullName: "YOUR NAME", targetTitle: TITLE, location: "Your City, State", phone: "(XXX) XXX-XXXX", email: "yourname@email.com" },
    summary: "Skilled trades professional with verified work experience.",
    skills: ["Preventive maintenance", "Work orders", "Hand tools"],
    certifications: [],
    experience: [{ jobTitle: "Maintenance Technician", employer: "ABC Property Management", bullets: ["Completed work orders for apartment units."] }],
    education: [],
    additionalInformation: ["Reliable transportation"],
  };
}

test("placeholder values are recognised", () => {
  for (const value of ["YOUR NAME", "[Your Name]", "First Last", "Your City, State", "City, ST", "(XXX) XXX-XXXX", "xxx-xxx-xxxx",
    "yourname@email.com", "email@domain.com", "Job Title", "Company Name", "Month Year - Month Year", "MM/YYYY", "[Insert skill]"]) {
    assert.ok(isPlaceholderValue(value), value);
  }
});

test("near misses: real contact details, names and titles are not placeholders", () => {
  for (const value of ["Dana Whitfield", "John Doe", "Portland, OR", "(503) 555-0188", "555-0142", "dana.whitfield@example.com",
    "Maintenance Technician", "Title Clerk", "Name Badge Printing", "Month-end inventory counts", "Yourk Mechanical"]) {
    assert.equal(isPlaceholderValue(value), false, value);
  }
  for (const line of ["Added refrigerant and logged readings here at the plant.", "Listed parts on work orders for the night crew.",
    "Wrote lockout/tagout steps for the shop.", "Portland, OR | (503) 555-0188 | dana@example.com"]) {
    assert.equal(isPlaceholderLine(line), false, line);
  }
});

test("a blank template upload leaves no facts and does not pass the intake check", () => {
  assert.deepEqual(factLines(BLANK_TEMPLATE), []);
  assert.equal(stripPlaceholderLines(BLANK_TEMPLATE).includes("XXX"), false);
  const intake = { contact: { fullName: "YOUR NAME", cityState: "Your City, State", phone: "(XXX) XXX-XXXX", email: "yourname@email.com" }, sourceResumeText: BLANK_TEMPLATE };
  const source = canonicalSourceRecord(intake, TITLE);
  assert.deepEqual(source.contact, { fullName: "", email: "", phone: "", location: "" });
  assert.equal(source.targetTitle, "Facilities Maintenance", "the record title is not a job title");
  assert.equal(assessIntakeSubstance(intake, TITLE).ready, false);
});

test("the reported preview fails the final check: no name, no work, only the fallback summary", () => {
  // Before this fix the gate returned ready with zero issues.
  const intake = { sourceResumeText: "Facilities maintenance resume. I want a job in facilities maintenance at a good company near me soon please." };
  // What reached the preview: the honesty repair had already removed every unsupported line.
  const stripped = { ...placeholderDraft(), skills: [], experience: [], additionalInformation: [] };
  const gate = evaluateCriticalResumeGate(stripped, intake, TITLE);
  assert.equal(gate.ready, false);
  assert.equal(gate.resume.basics.fullName, "");
  assert.equal(gate.resume.basics.phone, undefined);
  assert.equal(gate.resume.basics.targetTitle.includes("Resume"), false);
  assert.ok(gate.issues.some((issue) => /full name/.test(issue)));
  assert.ok(gate.issues.some((issue) => /at least one job, apprenticeship or hands-on training/.test(issue)));
});

test("through the generate route it goes back to the intake, refunded, and nothing renders", async () => {
  const intake = { sourceResumeText: "Facilities maintenance resume. I want a job in facilities maintenance at a good company near me soon please." };
  const h = harness(intake, TITLE, TRADE);
  let rendered = false;
  const response = await handleResumeBuilderRoute(
    new Request("https://tradehustl3.com/api/resume-builder/resumes/resume-1/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: "tradehustl3_resume_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", Origin: "https://tradehustl3.com" },
      body: "{}",
    }),
    { DB: h.DB as unknown as D1Database, BOOKS: h.BOOKS as unknown as R2Bucket, RESUME_AI_PROVIDER: "gemini",
      RESUME_AI_BRIDGE_URL: "https://resume-ai-bridge.example.run.app", RESUME_AI_BRIDGE_SECRET: "bridge-secret" },
    { geminiFetch: modelReturns(placeholderDraft()), createDocx: async () => { rendered = true; return new Uint8Array(); }, createPdf: async () => { rendered = true; return new Uint8Array(); } },
  );
  const body = await response!.json() as Record<string, unknown>;
  assert.equal(response!.status, 422);
  assert.equal(body.code, "QUALITY_GATE_FAILED");
  assert.equal(body.action, "return_to_intake");
  assert.equal(body.runConsumed, false);
  assert.equal(rendered, false, "no preview or document was made");
  assert.equal(h.state.generatedJson, null, "nothing was saved");
});

test("a beginner with training and two real skills but no jobs still passes", () => {
  const resume: GeneratedResume = {
    basics: { fullName: "Jordan Reyes", targetTitle: "Maintenance Helper" },
    summary: "Entry-level maintenance helper completing a facilities maintenance certificate.",
    skills: ["Hand and power tools", "Preventive maintenance checklists"],
    certifications: [],
    experience: [],
    education: [{ credential: "Facilities Maintenance Certificate (in progress)", institution: "Lakeshore Technical College" }],
    additionalInformation: [],
  };
  assert.deepEqual(thinResumeIssues(resume), []);
});

test("a full real resume still generates (guards existing behaviour)", async () => {
  const { fixtureUploadedIntake, fixtureModelDraft, FIXTURE_TARGET_TITLE, FIXTURE_TRADE } = await import("./helpers/production-resume-fixture");
  const generated = await generateThroughRoute(fixtureUploadedIntake(), FIXTURE_TARGET_TITLE, FIXTURE_TRADE, modelReturns(fixtureModelDraft()));
  assert.ok(generated.basics.fullName);
  assert.ok(generated.experience.length >= 1);
});

test("checkout refuses an already-saved placeholder resume and points back to the intake", async () => {
  const { sqliteD1, seedSession, TEST_SESSION } = await import("./helpers/sqlite-d1");
  const { DB, sqlite } = sqliteD1();
  seedSession(sqlite);
  // TEST-ONLY: the stored shape of the reported preview.
  const stored = { ...placeholderDraft(), skills: [], experience: [], additionalInformation: [] };
  const intake = { sourceResumeText: "Facilities maintenance resume. I want a job in facilities maintenance at a good company near me soon please." };
  sqlite.prepare("INSERT INTO resumes (resume_id,user_id,trade,title,intake_json,generated_json,status,theme,generation_track) VALUES ('r','user-1',?,?,?,?,'ready','lead','lead')")
    .run(TRADE, TITLE, JSON.stringify(intake), JSON.stringify(stored));
  const objects = new Map<string, Uint8Array>();
  const BOOKS = {
    async put(key: string, bytes: Uint8Array) { objects.set(key, bytes); },
    async get(key: string) { return objects.has(key) ? { body: objects.get(key) } : null; },
    async delete(key: string) { objects.delete(key); },
  } as unknown as R2Bucket;
  const response = await handleResumeBuilderRoute(new Request("https://tradehustl3.com/api/resume-builder/resumes/r/checkout", {
    method: "POST",
    headers: { Cookie: `tradehustl3_resume_session=${TEST_SESSION}`, Origin: "https://tradehustl3.com", "Content-Type": "application/json" },
    body: "{}",
  }), { DB, BOOKS } as never,
  { createDocx: async () => new Uint8Array([1]), createPdf: async () => new Uint8Array([2]) });
  assert.equal(response?.status, 409, await response?.clone().text());
  const body = await response!.json() as { code: string; intakeUrl: string; issues: string[]; message: string };
  assert.equal(body.code, "QUALITY_GATE_FAILED");
  assert.equal(body.intakeUrl, "/resume-builder/intake?resume_id=r");
  assert.ok(body.issues.some((issue) => /full name/.test(issue)));
  assert.match(body.message, /Nothing was charged/);
  assert.equal((sqlite.prepare("SELECT count(*) AS n FROM resume_orders").get() as { n: number }).n, 0, "no order was opened");
});
