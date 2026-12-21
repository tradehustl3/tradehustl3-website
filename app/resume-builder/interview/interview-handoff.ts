/**
 * Interview session → Guided wizard hand-off (ticket #462, ADR-0001, ADR-0002).
 *
 * The Interview session asks the first four questions, then gives the existing
 * wizard a WizardData so the email save, work history and the server draft work
 * as they do today. The server stores the intake as sent and resume generation
 * reads all of it as verified intake, so only Customer-stated and
 * Customer-confirmed facts cross here. A To-confirm item or an open Suggestion
 * never does: To-confirm items stay with the interview record in the browser.
 */
import { emptyRole, emptyWizardData, type RoleEntry, type WizardData } from "../intake/wizard-data";
import { EXPERIENCE_LEVELS, STEP, isTradeTrack, type ExperienceLevel, type TradeTrack } from "../trade-content";
import type { FactKind, InterviewState, InterviewStep, ResumeFact } from "./interview-state";

/** The first slice covers one trade (spec #454). Other trades use the Guided wizard. */
export const INTERVIEW_TRADE: TradeTrack = "HVAC & Refrigeration";

export function interviewSupportsTrade(trade: string): boolean {
  return trade === INTERVIEW_TRADE;
}

type ListField = Exclude<keyof WizardData["fieldValue"], "licenses">;

/** Interview fact kinds that are a chip list in the wizard. */
const LIST_FIELD: Partial<Record<FactKind, ListField>> = {
  certification: "certifications",
  tool: "tools",
  equipment: "equipmentSystems",
  technicalSkill: "technicalSkills",
  software: "software",
  safety: "safety",
};

const WIZARD_STEP: Record<InterviewStep, number> = {
  trade: STEP.trade,
  experience: STEP.experience,
  skills: STEP["field-value"],
  "target-job": STEP["target-job"],
  "work-history": STEP["work-history"],
  education: STEP["work-history"],
  contact: STEP["work-history"],
  confirm: STEP["work-history"],
};

export function wizardStepFor(step: InterviewStep): number {
  return WIZARD_STEP[step];
}

/**
 * Where the wizard opens once the whole interview is answered (ticket #463): its
 * work-history step, which shows the jobs and contact just given and still asks
 * what the interview does not (what employers should know).
 */
export const INTERVIEW_DONE_WIZARD_STEP = STEP["work-history"];

/**
 * True when a guest changed none of their guest-step answers in the wizard before
 * saving, so the interview may take over again without losing an edit. The name
 * the save fills in from the account and the step do not count.
 */
export function guestStepsUnchanged(before: WizardData, after: WizardData): boolean {
  const guestSteps = (data: WizardData) => JSON.stringify([
    data.trade, data.experienceLevel, data.fieldValue, data.targetJob, data.education, data.additionalDetails,
  ]);
  return guestSteps(before) === guestSteps(after);
}

/** Facts the Customer gave or confirmed for the resume as a whole (no role facts). */
function settledResumeFacts(state: InterviewState): ResumeFact[] {
  return state.facts.filter((fact) => fact.provenance !== "to_confirm" && !fact.roleId && fact.value.trim() !== "");
}

function latest(facts: ResumeFact[], kind: FactKind): string {
  return facts.findLast((fact) => fact.kind === kind)?.value.trim() ?? "";
}

/** Values of one kind, first-tap order, the same answer kept once whatever its case. */
function valuesOf(facts: ResumeFact[], kind: FactKind): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const fact of facts) {
    if (fact.kind !== kind) continue;
    const value = fact.value.trim();
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

function isExperienceLevel(value: string): value is ExperienceLevel {
  return (EXPERIENCE_LEVELS as readonly string[]).includes(value);
}

/**
 * The wizard data for the answers so far. `posting` is the job posting the
 * Customer pasted on the target-job card: target information, not a resume fact.
 */
export function toWizardData(state: InterviewState, extra: { posting: string }): WizardData {
  const facts = settledResumeFacts(state);
  const data = emptyWizardData();
  const trade = latest(facts, "trade");
  const level = latest(facts, "experienceLevel");
  data.trade = isTradeTrack(trade) ? trade : "";
  data.experienceLevel = isExperienceLevel(level) ? level : "";
  for (const [kind, field] of Object.entries(LIST_FIELD) as Array<[FactKind, ListField]>) {
    data.fieldValue[field] = valuesOf(facts, kind);
  }
  data.fieldValue.licenses = valuesOf(facts, "license").join("\n");
  data.education = valuesOf(facts, "education").join("\n");
  data.targetJob = { ...data.targetJob, title: latest(facts, "targetTitle"), posting: extra.posting.trim() };
  const roles = state.roles.map((roleId) => toRole(state, roleId)).filter((role): role is RoleEntry => role !== null);
  data.roles = roles.length ? roles : [emptyRole()];
  data.contact = {
    fullName: state.contact.fullName ?? "",
    email: "",
    phone: state.contact.phone ?? "",
    cityState: state.contact.cityState ?? "",
  };
  data.lastStep = wizardStepFor(state.step);
  data.intakeMode = "interview";
  return data;
}

/**
 * One job in the wizard's shape, from its settled facts. A job with nothing settled
 * is left out. Duties become the job's responsibilities, one per line, in the
 * Customer's (or their confirmed) words.
 */
function toRole(state: InterviewState, roleId: string): RoleEntry | null {
  const facts = state.facts.filter((fact) => fact.roleId === roleId && fact.provenance !== "to_confirm" && fact.value.trim() !== "");
  if (!facts.length) return null;
  const end = latest(facts, "endDate");
  return {
    ...emptyRole(),
    employer: latest(facts, "employer"),
    jobTitle: latest(facts, "jobTitle"),
    startDate: latest(facts, "startDate"),
    endDate: end === "Present" ? "" : end,
    current: end === "Present",
    responsibilities: valuesOf(facts, "duty").join("\n"),
  };
}

/** What the wizard opens with after the interview. */
export type WizardHandoff = {
  data: WizardData;
  step: number;
  /** The guest finished the four steps: open "Save your progress" straight away. */
  openSavePrompt: boolean;
  /** Draft the interview already created for a signed-in Customer, if any. */
  resumeId: string;
};
