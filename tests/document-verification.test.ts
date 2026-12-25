import assert from "node:assert/strict";
import test from "node:test";
import { createCoverLetterDocx, createCoverLetterPdf, type GeneratedCoverLetter } from "../worker/cover-letter-documents";
import { DocumentVerificationError, verifyCoverLetterFiles, verifyResumeFiles } from "../worker/document-verification";
import { createResumeDocx, createResumePdf, type GeneratedResume } from "../worker/resume-documents";
import { defaultStyle, type TemplateKey } from "../worker/resume-templates";

// TEST-ONLY: fictional person and work history.
const resume: GeneratedResume = {
  basics: { fullName: "Marisol O'Neil-Vega", targetTitle: "Senior HVAC Technician", location: "Akron, OH", phone: "(555) 010-0142", email: "marisol@example.com" },
  summary: "Commercial HVAC technician who diagnoses rooftop units, walk-in coolers & low-voltage controls — and documents every repair.",
  skills: ["Superheat and subcooling", "Brazing", "R-410A recovery", "Ductless mini-splits", "Preventive maintenance", "Electrical troubleshooting"],
  certifications: [{ name: "EPA 608 Universal" }, { name: "OSHA 10" }],
  experience: Array.from({ length: 4 }, (_, index) => ({
    jobTitle: ["Lead HVAC Technician", "HVAC Technician", "Refrigeration Technician", "HVAC Helper"][index],
    employer: ["Lakeview Mechanical", "Three Rivers Air & Heat", "Cold Chain Café Service", "Summit Comfort"][index],
    startDate: `${2019 - index * 3}`, endDate: index ? `${2022 - index * 3}` : "Present",
    bullets: [
      "Diagnosed compressor, blower-motor and refrigerant faults on 3–25 ton rooftop units across a multi-site retail account",
      "Replaced contactors, capacitors and fan motors, then verified superheat, subcooling and amp draw before closing the ticket",
      "Recovered refrigerant and pressure-tested line sets on office tenant build-outs",
      "Logged readings, parts and follow-up work in the service software after each call",
    ],
  })),
  education: [{ credential: "HVAC/R Certificate", institution: "Akron Trade Center", year: "2010" }],
  additionalInformation: ["Available for on-call rotation"],
};
const letter: GeneratedCoverLetter = {
  basics: { fullName: "Marisol O'Neil-Vega", email: "marisol@example.com" }, date: "December 25, 2026",
  targetJobTitle: "Senior HVAC Technician", salutation: "Dear Hiring Manager,", closing: "Sincerely,",
  paragraphs: ["I am a commercial HVAC technician applying for your senior technician opening.", "At Lakeview Mechanical I diagnose rooftop units across a multi-site retail account.", "I am available to talk this week."],
} as GeneratedCoverLetter;

const TEMPLATES: TemplateKey[] = ["plain", "blueprint", "premier", "sidebar", "technical", "navy", "lead"];
const problems = async (run: Promise<void>) => {
  try { await run; return []; } catch (error) {
    assert.ok(error instanceof DocumentVerificationError);
    assert.doesNotMatch(error.message, /Marisol|Lakeview/, "problems never carry customer text");
    return error.problems.map(({ file, code }) => `${file}:${code}`);
  }
};

for (const theme of TEMPLATES) {
  test(`${theme}: the finished resume and cover letter open and carry the same content in PDF and DOCX`, async () => {
    const style = defaultStyle(theme);
    const [pdf, docx, preview, coverPdf, coverDocx] = await Promise.all([
      createResumePdf(resume, false, theme, "plain", style), createResumeDocx(resume, theme, "plain", style), createResumePdf(resume, true, theme, "plain", style),
      createCoverLetterPdf(letter, theme, false, style), createCoverLetterDocx(letter, theme, style),
    ]);
    assert.deepEqual(await problems(verifyResumeFiles(resume, { pdf, docx, preview })), []);
    assert.deepEqual(await problems(verifyCoverLetterFiles(letter, { pdf: coverPdf, docx: coverDocx })), []);
  });
}

test("a file missing one bullet, a swapped file and a broken file are all caught", async () => {
  const without = { ...resume, experience: resume.experience.map((role, index) => index ? role : { ...role, bullets: role.bullets.slice(1) }), summary: "A different summary." };
  const [pdf, docx] = await Promise.all([createResumePdf(resume), createResumeDocx(resume)]);
  const [otherPdf, otherDocx] = await Promise.all([createResumePdf(without), createResumeDocx(without)]);
  assert.deepEqual(await problems(verifyResumeFiles(resume, { pdf: otherPdf, docx })), ["pdf:missing_text"]);
  assert.deepEqual(await problems(verifyResumeFiles(resume, { pdf, docx: otherDocx })), ["docx:missing_text"]);
  assert.deepEqual(await problems(verifyResumeFiles(resume, { pdf: docx, docx: pdf })), ["pdf:unreadable", "docx:unreadable"]);
  assert.deepEqual(await problems(verifyResumeFiles(resume, { pdf: pdf.slice(0, 200), docx: docx.slice(0, 200) })), ["pdf:unreadable", "docx:unreadable"]);
});

test("long resumes that break across pages, and trade symbols, are not mistaken for missing text", async () => {
  const symbols = "Set 24V controls at 72°F ±2°, ran ½\" and ¾\" copper → tested ΔT, 480V 3Ø motors ≤ 5 hp, Señor Muñoz’s “rush” jobs – 100% on time";
  const failures: string[] = [];
  await Promise.all(TEMPLATES.flatMap((theme) => [3, 5, 7].map(async (count) => {
    const long: GeneratedResume = {
      ...resume,
      experience: resume.experience.map((role, index) => ({
        ...role,
        bullets: [...role.bullets, symbols, ...role.bullets.slice(0, count - 3).map((bullet) => `${bullet} during season ${index + 1}, ${"checking airflow and refrigerant charge at each site ".repeat(count - 2)}`)],
      })),
    };
    const style = defaultStyle(theme);
    const [pdf, docx, preview] = await Promise.all([createResumePdf(long, false, theme, "plain", style), createResumeDocx(long, theme, "plain", style), createResumePdf(long, true, theme, "plain", style)]);
    failures.push(...(await problems(verifyResumeFiles(long, { pdf, docx, preview }))).map((problem) => `${theme}/${count}/${problem}`));
  })));
  assert.deepEqual(failures, []);
});
