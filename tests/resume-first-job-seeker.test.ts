/**
 * First-job seekers: projects, honors and other details from customers with
 * little or no work history. Every intake, model reply and resume in this file
 * is TEST-ONLY synthetic data.
 */
import assert from "node:assert/strict";
import test from "node:test";
import JSZip from "jszip";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createResumeDocx, createResumePdf, type GeneratedResume } from "../worker/resume-documents";
import {
  assessIntakeSubstance,
  canonicalSourceRecord,
  repairResumeFromSource,
  sourceFactCatalog,
  validateClaimSources,
  validateResumeAgainstSource,
} from "../worker/resume-quality";
import { evaluateCriticalResumeGate } from "../worker/resume-quality-hard-gate";
import { unsupportedNumbers, validateGeneratedResume } from "../worker/resume-builder-base";
import { previewBulletJobs, readableBulletKeys } from "../worker/resume-preview-lock";
import { resumeSectionOrder } from "../worker/resume-layout-v2";
import { RESUME_TEMPLATES, TEMPLATE_KEYS, defaultStyle, type TemplateKey } from "../worker/resume-templates";
import {
  INTAKE_SCHEMA_VERSION,
  emptyProject,
  emptyWizardData,
  fromIntake,
  isStartingOut,
  projectErrors,
  toIntake,
} from "../app/resume-builder/intake/wizard-data";

// TEST-ONLY: a trade-school student with no paid job yet.
const studentIntake = {
  contact: { fullName: "Taylor Test", email: "taylor@example.com", phone: "555-0100", cityState: "Atlanta, GA" },
  career: { yearsExperience: "No paid experience yet", summaryNotes: "HVAC student looking for a first helper job." },
  fieldValue: {
    certifications: [],
    licenses: "",
    tools: ["Manifold gauges", "Vacuum pump"],
    equipmentSystems: [],
    technicalSkills: [],
    software: [],
    safety: [],
  },
  experience: [],
  education: "HVAC Technology Diploma — Sample Technical College — expected May 2027",
  honors: "Graduated 1st in a class of 24\nPerfect attendance award",
  projects: [
    {
      name: "Split system install",
      context: "Sample Technical College lab",
      date: "Spring 2026",
      details: "Installed a 2-ton split system on the lab training wall. Brazed the copper line set and pulled a vacuum to 500 microns.",
      tools: "Torch, nitrogen regulator, micron gauge",
    },
    {
      name: "Garage mini-split for a neighbor",
      context: "",
      date: "Summer 2026",
      details: "Mounted the indoor head and ran the condensate line for a neighbor's garage mini-split.",
      tools: "",
    },
  ],
  additionalDetails: "Volunteer at the community food bank warehouse",
  targetJob: { title: "HVAC Helper" },
  meta: { source: "guided_intake" },
};

function studentResume(overrides: Partial<GeneratedResume> = {}): GeneratedResume {
  return {
    basics: { fullName: "Taylor Test", targetTitle: "HVAC Helper", location: "Atlanta, GA", phone: "555-0100", email: "taylor@example.com" },
    summary: "HVAC Technology student who installed a split system and brazed copper line sets in the lab.",
    skills: ["Manifold gauges", "Vacuum pump"],
    certifications: [],
    experience: [],
    education: [{ credential: "HVAC Technology Diploma", institution: "Sample Technical College", year: "expected May 2027" }],
    additionalInformation: ["Graduated 1st in a class of 24", "Volunteer at the community food bank warehouse"],
    projects: [
      {
        name: "Split system install",
        context: "Sample Technical College lab",
        date: "Spring 2026",
        bullets: ["Installed a 2-ton split system on the lab training wall", "Brazed the copper line set and pulled a vacuum to 500 microns with a micron gauge"],
      },
      {
        name: "Garage mini-split for a neighbor",
        date: "Summer 2026",
        bullets: ["Mounted the indoor head and ran the condensate line for a garage mini-split"],
      },
    ],
    ...overrides,
  };
}

/** A resume shaped like one generated before projects existed (no `projects` key). */
function withoutProjectsOf(resume: GeneratedResume): GeneratedResume {
  const copy = { ...resume };
  delete copy.projects;
  return copy;
}

test("projects and honors become source facts, each project fact tagged with its project", () => {
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  assert.equal(source.projects.length, 2);
  assert.equal(source.projects[0].name, "Split system install");
  assert.equal(source.projects[0].context, "Sample Technical College lab");
  assert.deepEqual(source.projects[0].tools, ["Torch", "nitrogen regulator", "micron gauge"]);
  assert.deepEqual(source.honors, ["Graduated 1st in a class of 24", "Perfect attendance award"]);
  const catalog = sourceFactCatalog(source);
  const bullet = catalog.find((fact) => fact.id === "projects.0.bullets.0");
  assert.equal(bullet?.projectIndex, 0);
  assert.equal(bullet?.roleIndex, undefined);
  assert.ok(catalog.some((fact) => fact.id === "honors.0"));
});

test("characterization: an intake from before projects existed has none", () => {
  const legacy = { ...studentIntake, projects: undefined, honors: undefined };
  const source = canonicalSourceRecord(legacy, "HVAC Helper");
  assert.deepEqual(source.projects, []);
  assert.deepEqual(source.honors, []);
});

test("a student with only a described project and two tools has enough for a resume", () => {
  // No education text and no narrative: before projects, this intake was refused.
  const projectOnly = {
    ...studentIntake,
    education: "",
    honors: "",
    additionalDetails: "",
    career: { yearsExperience: "No paid experience yet", summaryNotes: "" },
  };
  const result = assessIntakeSubstance(projectOnly, "HVAC Helper");
  assert.equal(result.ready, true);
  assert.ok(result.anchors.includes("hands-on project"));
  const nothing = { ...projectOnly, projects: [] };
  assert.equal(assessIntakeSubstance(nothing, "HVAC Helper").ready, false);
});

test("a supported student resume passes the source check", () => {
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  const issues = validateResumeAgainstSource(studentResume(), source);
  assert.deepEqual(issues.map((issue) => issue.code), []);
});

test("an invented project, an invented project claim or a changed place is caught", () => {
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  const projects = studentResume().projects!;
  const invented = validateResumeAgainstSource(studentResume({
    projects: [...projects, { name: "Rooftop unit replacement", bullets: ["Replaced a rooftop unit"] }],
  }), source);
  assert.ok(invented.some((issue) => issue.code === "unsupported_project"));

  const inventedClaim = validateResumeAgainstSource(studentResume({
    projects: [{ ...projects[0], bullets: ["Commissioned a chiller plant and programmed building controls"] }, projects[1]],
  }), source);
  assert.ok(inventedClaim.some((issue) => issue.code === "unsupported_project"));

  const changedPlace = validateResumeAgainstSource(studentResume({
    projects: [{ ...projects[0], context: "Commercial jobsite" }, projects[1]],
  }), source);
  assert.ok(changedPlace.some((issue) => issue.code === "unsupported_project"));

  const missing = validateResumeAgainstSource(studentResume({ projects: [projects[0]] }), source);
  assert.ok(missing.some((issue) => issue.code === "missing_project"));
});

test("a general skill is not proof it was used on a given project (fail closed)", () => {
  // TEST-ONLY: "Vacuum pump" is a general tool of this customer, not something they said about the neighbor's mini-split.
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  const projects = studentResume().projects!;
  const issues = validateResumeAgainstSource(studentResume({
    projects: [projects[0], { ...projects[1], bullets: ["Evacuated the system with a vacuum pump and manifold gauges"] }],
  }), source);
  assert.ok(issues.some((issue) => issue.code === "unsupported_project"));
});

test("a project dressed up as a job is not allowed into work experience", () => {
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  const issues = validateResumeAgainstSource(studentResume({
    experience: [{ jobTitle: "HVAC Installer", employer: "Sample Technical College", bullets: ["Installed a 2-ton split system"] }],
  }), source);
  assert.ok(issues.some((issue) => issue.code === "unsupported_job"));
});

test("repair keeps the customer's projects and drops what they did not give", () => {
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  const repaired = repairResumeFromSource(studentResume({
    projects: [
      { name: "Split system install", context: "Commercial jobsite", bullets: ["Installed a 2-ton split system on the lab training wall", "Cut energy use 30% for the lab"] },
      { name: "Rooftop unit replacement", bullets: ["Replaced a rooftop unit"] },
    ],
  }), source);
  assert.deepEqual(repaired.projects!.map((project) => project.name), ["Split system install", "Garage mini-split for a neighbor"]);
  assert.equal(repaired.projects![0].context, "Sample Technical College lab");
  assert.equal(repaired.projects![0].date, "Spring 2026");
  assert.ok(!repaired.projects![0].bullets.some((bullet) => /30%/.test(bullet)), "an invented number is dropped");
  assert.ok(repaired.projects![0].bullets.some((bullet) => /Brazed the copper line set/.test(bullet)), "the customer's dropped line comes back");
  assert.deepEqual(validateResumeAgainstSource(repaired, source).filter((issue) => issue.code.includes("project")), []);
});

test("characterization: repair leaves a resume with no projects anywhere without a projects key", () => {
  const legacy = { ...studentIntake, projects: undefined };
  const source = canonicalSourceRecord(legacy, "HVAC Helper");
  const withoutProjects = withoutProjectsOf(studentResume());
  const repaired = repairResumeFromSource(withoutProjects, source);
  assert.equal("projects" in repaired, false);
});

test("honors and other details may print as additional information, worded as given", () => {
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  const supported = validateResumeAgainstSource(studentResume(), source);
  assert.ok(!supported.some((issue) => issue.code === "unsupported_additional_information"));
  const repaired = repairResumeFromSource(studentResume(), source);
  assert.ok(repaired.additionalInformation.includes("Volunteer at the community food bank warehouse"));
  assert.ok(repaired.additionalInformation.includes("Graduated 1st in a class of 24"));
});

test("near miss: an award the customer did not give is still rejected", () => {
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  const issues = validateResumeAgainstSource(studentResume({ additionalInformation: ["Dean's List scholarship recipient"] }), source);
  assert.ok(issues.some((issue) => issue.code === "unsupported_additional_information"));
});

test("a raised number in an honor is flagged", () => {
  const flags = unsupportedNumbers(studentResume({ additionalInformation: ["Graduated 1st in a class of 40"] }), studentIntake, "HVAC Helper");
  assert.ok(flags.some((flag) => flag.section === "additional information" && flag.token.includes("40")));
});

test("numbers in project bullets must be the customer's", () => {
  assert.deepEqual(unsupportedNumbers(studentResume(), studentIntake, "HVAC Helper").filter((flag) => flag.section === "projects"), []);
  const projects = studentResume().projects!;
  const flags = unsupportedNumbers(studentResume({
    projects: [{ ...projects[0], bullets: ["Installed a 3-ton split system on the lab training wall"] }, projects[1]],
  }), studentIntake, "HVAC Helper");
  assert.ok(flags.some((flag) => flag.section === "projects"));
});

test("a project bullet must cite a fact of that same project", () => {
  const source = canonicalSourceRecord(studentIntake, "HVAC Helper");
  const resume = studentResume({ summary: "", skills: [], education: [], additionalInformation: [], projects: [studentResume().projects![0]] });
  const own = [
    { claimPath: "projects.0.bullets.0", sourceFactIds: ["projects.0.bullets.0"] },
    { claimPath: "projects.0.bullets.1", sourceFactIds: ["projects.0.bullets.1", "projects.0.tools.2"] },
  ];
  assert.equal(validateClaimSources(resume, source, own), true);
  const borrowed = [
    { claimPath: "projects.0.bullets.0", sourceFactIds: ["projects.1.bullets.0"] },
    own[1],
  ];
  assert.equal(validateClaimSources(resume, source, borrowed), false);
});

test("stored resumes keep projects; resumes from before projects stay without them", () => {
  const withProjects = validateGeneratedResume(studentResume());
  assert.equal(withProjects.ok, true);
  assert.equal(withProjects.ok && withProjects.resume.projects?.length, 2);
  const legacy = withoutProjectsOf(studentResume());
  const legacyResult = validateGeneratedResume(legacy);
  assert.equal(legacyResult.ok, true);
  assert.equal(legacyResult.ok && "projects" in legacyResult.resume, false);
});

test("the final gate passes a no-job student resume and restores a project the model left out", () => {
  const result = evaluateCriticalResumeGate(studentResume({ projects: [studentResume().projects![0]] }), studentIntake, "HVAC Helper");
  assert.equal(result.ready, true, result.issues.join("\n"));
  assert.deepEqual(result.resume.projects!.map((project) => project.name), ["Split system install", "Garage mini-split for a neighbor"]);
});

test("the preview locks project bullets like job bullets", () => {
  const resume = studentResume();
  assert.equal(previewBulletJobs(resume).length, 2);
  const readable = readableBulletKeys(previewBulletJobs(resume));
  // 3 project bullets: at most half are readable.
  assert.equal(readable.size, 1);
  const legacy = withoutProjectsOf(resume);
  assert.deepEqual(previewBulletJobs(legacy), legacy.experience);
});

test("with no jobs, education comes first, then projects, in every look that shows education in the main column", () => {
  const resume = studentResume();
  for (const theme of TEMPLATE_KEYS) {
    const order = resumeSectionOrder(resume, theme);
    assert.ok(order.includes("projects"), theme);
    if (order.includes("education")) assert.ok(order.indexOf("education") < order.indexOf("projects"), theme);
  }
  // Someone with jobs keeps the look's order, with projects right after experience.
  const withJob = studentResume({ experience: [{ jobTitle: "Helper", bullets: ["Carried materials"] }] });
  for (const theme of TEMPLATE_KEYS) {
    const order = resumeSectionOrder(withJob, theme);
    assert.equal(order.indexOf("projects"), order.indexOf("experience") + 1, theme);
  }
});

test("characterization: a resume with no projects keeps each look's section order exactly", () => {
  const legacy = withoutProjectsOf(studentResume());
  for (const theme of TEMPLATE_KEYS) assert.deepEqual(resumeSectionOrder(legacy, theme), [...RESUME_TEMPLATES[theme].sections]);
});

async function pdfText(bytes: Uint8Array): Promise<string> {
  const task = getDocument({ data: Uint8Array.from(bytes), isEvalSupported: false });
  const pdf = await task.promise;
  try {
    const parts: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const content = await (await pdf.getPage(pageNumber)).getTextContent();
      for (const item of content.items) if ("str" in item && item.str.trim()) parts.push(item.str);
    }
    return parts.join(" ").replace(/\s+/g, " ");
  } finally {
    await task.destroy();
  }
}

async function docxText(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")!.async("string");
  return xml.replace(/<w:tab\/>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
}

test("PDF and DOCX show the same projects in the same order, in every look and in the legacy renderer", async () => {
  const resume = studentResume();
  const looks: Array<{ theme: TemplateKey; version: 1 | 2 }> = [
    ...TEMPLATE_KEYS.map((theme) => ({ theme, version: 2 as const })),
    { theme: "plain", version: 1 }, { theme: "navy", version: 1 }, { theme: "lead", version: 1 },
  ];
  for (const { theme, version } of looks) {
    const style = defaultStyle(theme, version);
    const pdf = await pdfText(await createResumePdf(resume, false, theme, "plain", style));
    const docx = await docxText(await createResumeDocx(resume, theme, "plain", style));
    for (const [format, text] of [["pdf", pdf], ["docx", docx]] as const) {
      const label = `${theme} v${version} ${format}`;
      const heading = theme === "premier" ? "PROJECTS" : "HANDS-ON PROJECTS";
      assert.ok(text.includes(heading), `${label}: projects heading\n${text}`);
      assert.ok(text.indexOf("Split system install") < text.indexOf("Garage mini-split for a neighbor"), `${label}: project order`);
      assert.ok(text.includes("Sample Technical College lab"), `${label}: project place`);
      assert.ok(text.replace(/\s/g, "").includes("Brazedthecopperlineset"), `${label}: project bullet`);
      if (theme !== "sidebar") {
        assert.ok(text.indexOf("HVAC Technology Diploma") < text.indexOf("Split system install"), `${label}: education before projects`);
      }
      assert.doesNotMatch(text, /WORK EXPERIENCE|PROFESSIONAL EXPERIENCE/, `${label}: no empty experience heading`);
    }
  }
});

test("the watermarked preview never puts locked project wording in the PDF", async () => {
  const bytes = await createResumePdf(studentResume(), true, "plain", "plain", defaultStyle("plain"));
  const text = await pdfText(bytes);
  assert.ok(text.includes("HANDS-ON PROJECTS"));
  assert.ok(text.includes("Split system install"), "project names stay readable");
  assert.ok(!text.replace(/\s/g, "").includes("Mountedtheindoorhead"), "a locked project bullet is not in the PDF text");
});

test("wizard data: projects and honors survive a save and reload; empty project rows are not saved", () => {
  const data = emptyWizardData();
  data.honors = "Perfect attendance award";
  data.projects = [{ name: "Shed wiring", context: "Home", date: "2026", details: "Ran a 20 amp circuit to a backyard shed.", tools: "Fish tape" }, emptyProject()];
  const intake = toIntake(data, "taylor@example.com");
  assert.equal((intake.meta as { schemaVersion: number }).schemaVersion, INTAKE_SCHEMA_VERSION);
  assert.equal(INTAKE_SCHEMA_VERSION, 3);
  assert.equal((intake.projects as unknown[]).length, 1);
  const back = fromIntake(intake, { trade: "Electrical", title: "", posting: "", fullName: null });
  assert.equal(back.honors, "Perfect attendance award");
  assert.deepEqual(back.projects, [data.projects[0]]);
});

test("characterization: an older intake loads with no projects and no honors", () => {
  const back = fromIntake({ education: "GED", meta: { schemaVersion: 2 } }, { trade: "Electrical", title: "", posting: "", fullName: null });
  assert.deepEqual(back.projects, []);
  assert.equal(back.honors, "");
});

test("wizard checks: a listed project needs a name and what was done; blank rows are fine", () => {
  assert.deepEqual(projectErrors([emptyProject()]), []);
  assert.deepEqual(projectErrors([{ ...emptyProject(), details: "Built a sawhorse from scrap lumber" }]), ["Give each project you added a short name."]);
  assert.deepEqual(projectErrors([{ ...emptyProject(), name: "Sawhorse" }]), ["Say what you did on each project in a few words."]);
  assert.equal(isStartingOut("No paid experience yet"), true);
  assert.equal(isStartingOut("Less than 1 year"), true);
  assert.equal(isStartingOut("1–2 years"), false);
});
