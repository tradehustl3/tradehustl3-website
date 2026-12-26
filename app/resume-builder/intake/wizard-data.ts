import type { ConfirmedValue } from "../../../worker/resume-upload-requirements";
import { isCurrentDate } from "../../../worker/resume-dates";
/**
 * Wizard state <-> intake JSON mapping.
 *
 * The intake JSON persisted through `POST/PUT /api/resume-builder/resumes` keeps
 * every legacy key (`career.*`, `experience[].responsibilitiesAndWins`,
 * `experience[].dates`, `education`, `additionalDetails`) populated so the
 * existing generation prompt, numeric guard, and review screen keep working with
 * no backend change. New structured fields are additive.
 */

import type { ExperienceLevel, TradeTrack } from "../trade-content";

/**
 * Persisted intake JSON shape version (`meta.schemaVersion`), independent of
 * `meta.wizardVersion` (the wizard UI revision). See docs/resume-intake-schema.md.
 * An intake without the field is version 0 and has the same shape as version 1.
 * Version 2 adds the optional `meta.intakeMode` (ticket #464). Version 3 adds the
 * optional top-level `projects` and `honors` for first-job seekers. 0 to 3 read
 * alike: an intake without them simply has none.
 */
export const INTAKE_SCHEMA_VERSION = 3;

/**
 * Wizard UI revision written to `meta.wizardVersion`. Version 5 (Dec 2026)
 * reordered the steps to trade, experience, field value, target job, work
 * history, review, generate. Earlier versions saved `lastStep` in the old order
 * (trade, experience, work history, field value, target job, review, generate).
 */
export const WIZARD_VERSION = 5;

/**
 * Where a draft saved by an older wizard resumes in the current order: the first
 * step it had not completed. Old `lastStep` L means steps 0..L-1 were done in the
 * old order, so a draft that had finished work history but not field value
 * resumes at field value, and nothing required is skipped.
 */
const LEGACY_LAST_STEP_TO_CURRENT = [0, 1, 2, 2, 3, 5, 6] as const;

export function currentLastStep(savedLastStep: unknown, wizardVersion: unknown): number {
  const lastStep = Number(savedLastStep);
  if (!Number.isInteger(lastStep) || lastStep < 0 || lastStep > 6) return 0;
  const version = Number(wizardVersion);
  return Number.isInteger(version) && version >= WIZARD_VERSION ? lastStep : LEGACY_LAST_STEP_TO_CURRENT[lastStep];
}

export function intakeSchemaVersion(intake: unknown): number {
  const meta = intake && typeof intake === "object" ? (intake as { meta?: unknown }).meta : undefined;
  const version = meta && typeof meta === "object" ? (meta as { schemaVersion?: unknown }).schemaVersion : undefined;
  return Number.isInteger(version) && (version as number) >= 0 ? version as number : 0;
}

export type RoleEntry = {
  employer: string;
  jobTitle: string;
  location: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  current: boolean;
  responsibilities: string;
  equipment: string;
  systems: string;
  workPerformed: string;
  leadership: string;
  workOrders: string;
  measurable: string;
};

/**
 * A school, shop, capstone, home or community project the customer did. Every
 * value is theirs; the resume names the project, place and date exactly as given.
 */
export type ProjectEntry = {
  name: string;
  context: string;
  date: string;
  details: string;
  tools: string;
};

export const MAX_PROJECTS = 4;

export type WizardData = {
  confirmedFields?: Record<string, ConfirmedValue>;
  roleOrigins?: Record<string, RoleEntry>;
  sourceProvenance: "guided_intake" | "upload";
  /**
   * Set when the answers came from an Interview session (ticket #464), saved as
   * `meta.intakeMode`. The server still reads such an intake as a guided intake.
   */
  intakeMode?: "interview";
  sourceResumeText: string;
  trade: TradeTrack | "";
  experienceLevel: ExperienceLevel | "";
  contact: { fullName: string; email?: string; phone: string; cityState: string };
  summaryNotes: string;
  roles: RoleEntry[];
  fieldValue: {
    certifications: string[];
    licenses: string;
    tools: string[];
    equipmentSystems: string[];
    technicalSkills: string[];
    software: string[];
    safety: string[];
  };
  education: string;
  /** Honors, awards, class rank or GPA, in the customer's words. */
  honors: string;
  projects: ProjectEntry[];
  additionalDetails: string;
  targetJob: { title: string; company: string; location: string; posting: string };
  lastStep: number;
};

export function emptyProject(): ProjectEntry {
  return { name: "", context: "", date: "", details: "", tools: "" };
}

/** Customers just starting out: no paid experience yet, or less than a year. */
export function isStartingOut(level: string): boolean {
  return level === "No paid experience yet" || level === "Less than 1 year";
}

/** What a listed project still needs before Continue. Empty rows are ignored. */
export function projectErrors(projects: ProjectEntry[]): string[] {
  const listed = projects.filter(projectHasContent);
  const errors: string[] = [];
  if (listed.some((project) => !project.name.trim())) errors.push("Give each project you added a short name.");
  if (listed.some((project) => project.details.trim().split(/\s+/).filter(Boolean).length < 3)) {
    errors.push("Say what you did on each project in a few words.");
  }
  return errors;
}

export function projectHasContent(project: ProjectEntry): boolean {
  return Boolean(project.name.trim() || project.context.trim() || project.date.trim() || project.details.trim() || project.tools.trim());
}

export function emptyRole(): RoleEntry {
  return {
    employer: "",
    jobTitle: "",
    location: "",
    employmentType: "",
    startDate: "",
    endDate: "",
    current: false,
    responsibilities: "",
    equipment: "",
    systems: "",
    workPerformed: "",
    leadership: "",
    workOrders: "",
    measurable: "",
  };
}

export function emptyWizardData(): WizardData {
  return {
    sourceProvenance: "guided_intake",
    sourceResumeText: "",
    trade: "",
    experienceLevel: "",
    contact: { fullName: "", email: "", phone: "", cityState: "" },
    summaryNotes: "",
    roles: [emptyRole()],
    fieldValue: {
      certifications: [],
      licenses: "",
      tools: [],
      equipmentSystems: [],
      technicalSkills: [],
      software: [],
      safety: [],
    },
    education: "",
    honors: "",
    projects: [],
    additionalDetails: "",
    targetJob: { title: "", company: "", location: "", posting: "" },
    lastStep: 0,
  };
}

function joinLines(parts: Array<string | undefined>): string {
  return parts.map((part) => (part ?? "").trim()).filter(Boolean).join("\n");
}

function labelledBlock(label: string, value: string): string {
  const trimmed = value.trim();
  return trimmed ? `${label}: ${trimmed}` : "";
}

export function roleDates(role: RoleEntry): string {
  const end = role.current ? "Present" : role.endDate.trim();
  return [role.startDate.trim(), end].filter(Boolean).join(" – ");
}

/** A single role's structured detail flattened for the legacy `responsibilitiesAndWins` field. */
export function roleNarrative(role: RoleEntry): string {
  return joinLines([
    role.responsibilities,
    labelledBlock("Equipment", role.equipment),
    labelledBlock("Systems", role.systems),
    labelledBlock("Installs / repairs / maintenance", role.workPerformed),
    labelledBlock("Leadership", role.leadership),
    labelledBlock("Work orders / CMMS", role.workOrders),
    labelledBlock("Measurable results", role.measurable),
  ]);
}

function chips(values: string[]): string {
  return values.map((value) => value.trim()).filter(Boolean).join(", ");
}

export function roleHasContent(role: RoleEntry): boolean {
  return Boolean(
    role.employer || role.jobTitle || role.location || role.employmentType
    || role.startDate || role.endDate || role.responsibilities || role.equipment
    || role.systems || role.workPerformed || role.leadership || role.workOrders || role.measurable,
  );
}

export function fieldValueHasContent(fieldValue: WizardData["fieldValue"]): boolean {
  return Boolean(
    fieldValue.certifications.length || fieldValue.licenses.trim() || fieldValue.tools.length
    || fieldValue.equipmentSystems.length || fieldValue.technicalSkills.length
    || fieldValue.software.length || fieldValue.safety.length,
  );
}

/** The body the draft save sends (POST/PUT /api/resume-builder/resumes). Shared by the wizard and the interview. */
export function draftBody(data: WizardData, email: string) {
  return {
    trade: data.trade,
    title: data.targetJob.title.trim() || (data.trade ? `${data.trade} Resume` : ""),
    targetJobPosting: data.targetJob.posting.trim(),
    intake: toIntake(data, email),
  };
}

/** Build the intake JSON payload (legacy-compatible + structured). */
export function toIntake(data: WizardData, accountEmail: string): Record<string, unknown> {
  const skillsAndTools = joinLines([
    labelledBlock("Tools", chips(data.fieldValue.tools)),
    labelledBlock("Equipment & systems", chips(data.fieldValue.equipmentSystems)),
    labelledBlock("Technical skills", chips(data.fieldValue.technicalSkills)),
    labelledBlock("Software / CMMS", chips(data.fieldValue.software)),
  ]);
  const licensesAndCertifications = joinLines([
    chips(data.fieldValue.certifications),
    data.fieldValue.licenses,
  ]);
  const safetyTraining = chips(data.fieldValue.safety);

  // Persisted job indexes follow `experience`, which omits empty wizard rows;
  // correction paths are re-keyed so the server and a reload see the same job.
  const persistedIndex = new Map<number, number>();
  data.roles.forEach((role, index) => { if (roleHasContent(role)) persistedIndex.set(index, persistedIndex.size); });
  const rekey = <T,>(entries: Record<string, T>) => Object.fromEntries(Object.entries(entries).flatMap(([path, value]) => {
    const match = path.match(/^roles\.(\d+)(\..+)?$/);
    if (!match) return [[path, value]];
    const index = persistedIndex.get(Number(match[1]));
    return index === undefined ? [] : [[`roles.${index}${match[2] ?? ""}`, value]];
  }));
  const experience = data.roles.filter(roleHasContent).map((role) => ({
    employer: role.employer.trim(),
    jobTitle: role.jobTitle.trim(),
    location: role.location.trim(),
    employmentType: role.employmentType.trim(),
    startDate: role.startDate.trim(),
    endDate: role.current ? "Present" : role.endDate.trim(),
    current: role.current,
    dates: roleDates(role),
    responsibilities: role.responsibilities.trim(),
    equipment: role.equipment.trim(),
    systems: role.systems.trim(),
    workPerformed: role.workPerformed.trim(),
    leadership: role.leadership.trim(),
    workOrders: role.workOrders.trim(),
    measurable: role.measurable.trim(),
    responsibilitiesAndWins: roleNarrative(role),
  }));

  return {
    contact: {
      fullName: data.contact.fullName.trim(),
      email: data.contact.email?.trim() || accountEmail,
      phone: data.contact.phone.trim(),
      cityState: data.contact.cityState.trim(),
    },
    career: {
      yearsExperience: data.experienceLevel,
      summaryNotes: data.summaryNotes.trim(),
      skillsAndTools,
      licensesAndCertifications,
      safetyTraining,
    },
    fieldValue: {
      certifications: data.fieldValue.certifications,
      licenses: data.fieldValue.licenses.trim(),
      tools: data.fieldValue.tools,
      equipmentSystems: data.fieldValue.equipmentSystems,
      technicalSkills: data.fieldValue.technicalSkills,
      software: data.fieldValue.software,
      safety: data.fieldValue.safety,
    },
    experience,
    education: data.education.trim(),
    honors: data.honors.trim(),
    // Empty rows are not saved, the same as jobs.
    projects: data.projects.filter(projectHasContent).map((project) => ({
      name: project.name.trim(),
      context: project.context.trim(),
      date: project.date.trim(),
      details: project.details.trim(),
      tools: project.tools.trim(),
    })),
    additionalDetails: data.additionalDetails.trim(),
    sourceResumeText: data.sourceProvenance === "upload" ? data.sourceResumeText.trim() : "",
    targetJob: {
      title: data.targetJob.title.trim(),
      company: data.targetJob.company.trim(),
      location: data.targetJob.location.trim(),
    },
    meta: {
      schemaVersion: INTAKE_SCHEMA_VERSION,
      wizardVersion: WIZARD_VERSION,
      // Explicit customer corrections. Field confidence states are computed by the
      // server from the saved intake, never supplied by the browser.
      confirmedFields: rekey(Object.fromEntries(Object.entries(data.confirmedFields ?? {}).map(([path, value]) => [path, typeof value === "string" ? value.trim() : Array.isArray(value) ? value.map((item) => item.trim()) : value]))),
      roleOrigins: rekey(Object.fromEntries(Object.entries(data.roleOrigins ?? {}).map(([index, role]) => [`roles.${index}`, role]))),
      lastStep: data.lastStep,
      source: data.sourceProvenance,
      ...(data.intakeMode === "interview" ? { intakeMode: "interview" } : {}),
      importedResume: data.sourceProvenance === "upload",
      sourceResumePreserved: data.sourceProvenance === "upload" && Boolean(data.sourceResumeText.trim()),
    },
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Hydrate wizard state from a persisted resume, tolerating the legacy shape. */
export function fromIntake(
  intake: unknown,
  fallback: { trade: string; title: string; posting: string; fullName: string | null; email?: string | null },
): WizardData {
  const data = emptyWizardData();
  const root = (intake && typeof intake === "object" ? intake : {}) as Record<string, unknown>;
  const contact = (root.contact ?? {}) as Record<string, unknown>;
  const career = (root.career ?? {}) as Record<string, unknown>;
  const fieldValue = (root.fieldValue ?? {}) as Record<string, unknown>;
  const targetJob = (root.targetJob ?? {}) as Record<string, unknown>;
  const meta = (root.meta ?? {}) as Record<string, unknown>;

  data.confirmedFields = meta.confirmedFields && typeof meta.confirmedFields === "object" && !Array.isArray(meta.confirmedFields)
    ? meta.confirmedFields as WizardData["confirmedFields"] : {};
  const roleOrigins = meta.roleOrigins && typeof meta.roleOrigins === "object" && !Array.isArray(meta.roleOrigins)
    ? meta.roleOrigins as Record<string, RoleEntry> : {};
  data.roleOrigins = Object.fromEntries(Object.entries(roleOrigins).map(([key, role]) => [key.replace(/^roles\./, ""), role]));
  data.sourceProvenance = meta.importedResume === true || asString(meta.source) === "upload"
    ? "upload"
    : "guided_intake";
  data.sourceResumeText = data.sourceProvenance === "upload" ? asString(root.sourceResumeText) : "";
  if (meta.intakeMode === "interview") data.intakeMode = "interview";

  data.trade = (fallback.trade || "") as WizardData["trade"];
  data.experienceLevel = asString(career.yearsExperience) as WizardData["experienceLevel"];
  data.contact = {
    fullName: asString(contact.fullName) || fallback.fullName || "",
    email: asString(contact.email) || fallback.email || "",
    phone: asString(contact.phone),
    cityState: asString(contact.cityState),
  };
  data.summaryNotes = asString(career.summaryNotes);
  data.education = asString(root.education);
  data.honors = asString(root.honors);
  data.projects = (Array.isArray(root.projects) ? root.projects : []).slice(0, MAX_PROJECTS).flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const project = item as Record<string, unknown>;
    return [{
      name: asString(project.name),
      context: asString(project.context),
      date: asString(project.date),
      details: asString(project.details),
      tools: asString(project.tools),
    }];
  });
  data.additionalDetails = asString(root.additionalDetails);
  data.targetJob = {
    title: asString(targetJob.title) || fallback.title || "",
    company: asString(targetJob.company),
    location: asString(targetJob.location),
    posting: fallback.posting || "",
  };

  const structuredFieldValue = Object.keys(fieldValue).length > 0;
  if (structuredFieldValue) {
    data.fieldValue = {
      certifications: asStringArray(fieldValue.certifications),
      licenses: asString(fieldValue.licenses),
      tools: asStringArray(fieldValue.tools),
      equipmentSystems: asStringArray(fieldValue.equipmentSystems),
      technicalSkills: asStringArray(fieldValue.technicalSkills),
      software: asStringArray(fieldValue.software),
      safety: asStringArray(fieldValue.safety),
    };
  } else {
    // Legacy resume: keep the free-text values visible as custom entries.
    data.fieldValue.licenses = asString(career.licensesAndCertifications);
    data.fieldValue.safety = asString(career.safetyTraining)
      ? asString(career.safetyTraining).split(/[,\n]/).map((item) => item.trim()).filter(Boolean)
      : [];
    if (asString(career.skillsAndTools)) {
      data.fieldValue.technicalSkills = asString(career.skillsAndTools)
        .split(/[,\n]/).map((item) => item.trim()).filter(Boolean).slice(0, 40);
    }
  }

  const roles = Array.isArray(root.experience) ? (root.experience as Record<string, unknown>[]) : [];
  data.roles = roles.length
    ? roles.map((role) => {
        const next = emptyRole();
        next.employer = asString(role.employer);
        next.jobTitle = asString(role.jobTitle);
        next.location = asString(role.location);
        next.employmentType = asString(role.employmentType);
        let startDate = asString(role.startDate);
        let endDate = asString(role.endDate);
        // Legacy resumes stored one free-text `dates` string ("2023 – Present").
        if (!startDate && !endDate && asString(role.dates)) {
          const [start, ...rest] = asString(role.dates).split(/\s*[–—-]\s*|\s+to\s+/i);
          startDate = (start ?? "").trim();
          endDate = rest.join(" ").trim();
        }
        next.startDate = startDate;
        next.current = isCurrentDate(endDate) || role.current === true;
        next.endDate = next.current ? "" : endDate;
        next.responsibilities = asString(role.responsibilities) || asString(role.responsibilitiesAndWins);
        next.equipment = asString(role.equipment);
        next.systems = asString(role.systems);
        next.workPerformed = asString(role.workPerformed);
        next.leadership = asString(role.leadership);
        next.workOrders = asString(role.workOrders);
        next.measurable = asString(role.measurable);
        return next;
      })
    : [emptyRole()];

  data.lastStep = currentLastStep(meta.lastStep, meta.wizardVersion);
  return data;
}
