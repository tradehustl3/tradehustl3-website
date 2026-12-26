import assert from "node:assert/strict";
import test from "node:test";
import { withoutRejectedLines } from "../worker/ai/document-review";
import { verifyResumeFiles } from "../worker/document-verification";
import { createResumeDocx, createResumePdf, type GeneratedResume } from "../worker/resume-documents";
import { canonicalSourceRecord, projectsFromSource, validateResumeAgainstSource } from "../worker/resume-quality";

// TEST-ONLY: a fictional trade-school student.
const intake = {
  contact: { fullName: "Taylor Test", email: "taylor@example.com", phone: "202-555-0100" },
  experience: [],
  education: "HVAC Technology Diploma, Sample Technical College",
  projects: [{ name: "Split system install", context: "Sample Technical College lab", date: "Spring 2026", details: "Installed a split system on the training wall. Brazed the copper line set.", tools: "Torch, micron gauge" }],
  targetJob: { title: "HVAC Helper" },
};
const resume: GeneratedResume = {
  basics: { fullName: "Taylor Test", targetTitle: "HVAC Helper", email: "taylor@example.com", phone: "202-555-0100" },
  summary: "HVAC student who installed a split system in the lab.",
  skills: ["Torch", "Micron gauge"], certifications: [], experience: [],
  education: [{ credential: "HVAC Technology Diploma", institution: "Sample Technical College" }],
  additionalInformation: [],
  projects: [{ name: "Split system install", context: "Sample Technical College lab", date: "Spring 2026", bullets: ["Installed a split system on the training wall", "Brazed the copper line set"] }],
};
const refuse = (path: string) => [{ check: "unsupported_claim" as const, path, problem: "x" }];

test("one refused project line is removed; a project is never left empty", () => {
  const trimmed = withoutRejectedLines(resume, refuse("projects.0.bullets.1"));
  assert.deepEqual(trimmed?.projects?.[0].bullets, ["Installed a split system on the training wall"]);
  const single = { ...resume, projects: [{ ...resume.projects![0], bullets: ["Brazed the copper line set"] }] };
  assert.equal(withoutRejectedLines(single, refuse("projects.0.bullets.0")), null);
  assert.equal(withoutRejectedLines(resume, refuse("projects.4.bullets.0")), null);
});

test("a file that lost a project is refused", async () => {
  const render = async (value: GeneratedResume) => ({ pdf: await createResumePdf(value, false, "plain"), docx: await createResumeDocx(value, "plain") });
  await verifyResumeFiles(resume, await render(resume));
  const lost = await render({ ...resume, projects: [] });
  await assert.rejects(verifyResumeFiles(resume, lost), /missing_text/);
});

test("reviewed wording may restate a project line, but not add a tool or a number", () => {
  const source = canonicalSourceRecord(intake, "HVAC Helper", "hvac");
  const project = (bullet: string) => ({ ...resume, projects: [{ ...resume.projects![0], bullets: [bullet] }] });
  const keeps = (bullet: string, wordingReviewed: boolean) => projectsFromSource(project(bullet), source, { wordingReviewed })[0].bullets.includes(bullet);
  const reworded = "Performed brazing of copper line set joints";
  assert.equal(keeps(reworded, true), true);
  assert.ok(!validateResumeAgainstSource(project(reworded), source, 0, false, { wordingReviewed: true }).some(({ code }) => code === "unsupported_project"));
  assert.equal(keeps("Brazed the copper line set to TIG standard", true), false);
  assert.equal(keeps("Brazed the copper line set in 4 hours", true), false);
});
