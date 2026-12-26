/**
 * Writing guidance for the resume engine: career stage, trade emphasis, and a
 * deterministic filler scrub.
 *
 * Stage and trade guidance change emphasis and order only. They never name a
 * skill, tool or credential for the model to add: everything the resume says
 * still has to come from the customer's facts (resume-quality.ts enforces it).
 * That is also why this file doesn't reuse TRADE_GUIDANCE's example chips,
 * which are UI suggestions and must never reach the model as fact.
 */
import type { GeneratedResume } from "./resume-documents";

export type CareerStage = "entry" | "established";

const ENTRY_LEVELS = new Set(["no paid experience yet", "less than 1 year"]);

type StageInput = { career?: { yearsExperience?: unknown; experienceLevel?: unknown }; experienceLevel?: unknown };

/**
 * "entry" when the customer chose "No paid experience yet" or "Less than 1 year",
 * or gave no jobs at all. Everyone else is "established"; whether they are
 * changing trades is left to the model, which sees their past jobs and target.
 */
export function careerStage(intake: unknown, roleCount: number): CareerStage {
  const root = (intake && typeof intake === "object" ? intake : {}) as StageInput;
  const level = [root.career?.yearsExperience, root.career?.experienceLevel, root.experienceLevel]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0);
  if (level && ENTRY_LEVELS.has(level.trim().toLowerCase())) return "entry";
  return roleCount === 0 ? "entry" : "established";
}

const ENTRY_GUIDANCE = `ENTRY LEVEL (the customer is new to paid trade work)
- Be honest about the stage: never call them a technician, journeyman, mechanic, or operator unless their own job title says so. A helper stays a helper; a student stays a student.
- Summary: name the target trade and what they bring now, from their facts: training or school program, hands-on labs, helper or apprentice work, credentials in hand, tools they have used, and reliability shown in past jobs.
- Lead with what is strongest in their facts: training and credentials first when they have no trade jobs; trade helper work first when they do.
- Past jobs outside the trades stay, written for skills an employer in this trade values and that their own wording supports (safety habits, physical work, equipment they ran, schedules kept, customer contact).
- Projects they described (school shop, capstone, lab, home or community work) are their proof of skill: write each as tight, specific bullets from their own details and tools, in projects, never as a job.
- Side jobs and paid gigs they listed are real work experience. Keep the title and setting they gave; do not dress a gig up as a company job.
- Honors and awards they gave (class rank, GPA, attendance, competition results) are worth naming once in the summary when they are strong, and again in additionalInformation, worded exactly as given.
- Never pad. A short, honest one-page resume beats a long one.`;

const ESTABLISHED_GUIDANCE = `EXPERIENCED OR CHANGING TRADES
- If the customer's past jobs are in the target trade, lead with their trade identity, the systems and equipment they work on, and verified scope.
- If their past jobs are mostly outside the target trade (a career change), say so honestly: summary names the target trade and the transferable skills their facts support; keep every past title exactly as given; put any trade training, credentials, or side work they gave ahead of unrelated duties.`;

export function stageGuidance(stage: CareerStage): string {
  return stage === "entry" ? ENTRY_GUIDANCE : ESTABLISHED_GUIDANCE;
}

/**
 * What a hiring manager in each lane scans for first. Order and emphasis only:
 * "when the customer's facts include it". Keys match TRADE_TRACKS.
 */
const TRADE_EMPHASIS: Record<string, string> = {
  "HVAC & Refrigeration": "Put EPA 608 type first when they have it. Then system types (residential, commercial, refrigeration), diagnostics, and refrigerant, electrical, and controls work they describe.",
  Electrical: "Put license level or apprenticeship status first when they have it. Then the work they can run (service, rough-in, trim, troubleshooting, controls) and the settings (residential, commercial, industrial).",
  Plumbing: "Put license or apprenticeship status first when they have it. Then service versus new construction, the piping and fixtures they work with, and diagnostics such as leaks, drains, and water heaters.",
  "Construction & Carpentry": "Lead with the phase of work (framing, finish, concrete forms, remodel), reading plans, the tools they run, and safety training.",
  "Facilities Maintenance": "Lead with the building types they keep running, the range of systems (HVAC, electrical, plumbing, general repair), preventive maintenance and work orders, and any CMMS they named.",
  "Welding & Fabrication": "Put weld certifications with process and position exactly as given first. Then processes, materials, fit-up, and blueprint reading they describe. Never generalize a process or position.",
  "General Labor / Trade Helper": "Lead with dependability, safety habits, the job sites and crews they supported, and tools and equipment they used. Keep helper titles as given.",
  "Commercial Driving & Transportation": "Put CDL class and endorsements exactly as given first. Then route types, equipment, clean safety record if they stated it, and logs or inspections they describe.",
  "Warehouse, Logistics & Material Handling": "Lead with equipment they run (forklift, pallet jack, reach truck as given), inventory and shipping work, any warehouse system they named, and safety.",
  "Industrial & Warehouse Maintenance": "Lead with the machinery and systems they maintain (conveyors, motors, hydraulics, PLC work only if stated), troubleshooting, preventive maintenance, and lockout/tagout.",
  "Landscaping & Grounds Maintenance": "Lead with the properties and crews they worked, the equipment they run, irrigation or chemical work and any applicator license as given, and seasonal or route scope.",
  "Roadwork, Paving, Concrete & Heavy Equipment": "Lead with the equipment they operate exactly as given, the project types, grade and finish work, and site safety training.",
  "Roofing & Exterior Trades": "Lead with roof systems and materials they install or repair, tear-off and install scope, fall protection and safety training, and crew role as given.",
  "Automotive, Diesel & Fleet Maintenance": "Put ASE or other certifications exactly as given first. Then vehicle and engine types, diagnostics and scan tools, preventive maintenance, and fleet scope.",
};

export function tradeEmphasis(trade: string): string {
  return TRADE_EMPHASIS[trade.trim()] ?? "Lead with the trade work, equipment, and credentials the customer gave, strongest first.";
}

export function tradeEmphasisTrades(): string[] {
  return Object.keys(TRADE_EMPHASIS);
}

// ---------------------------------------------------------------- filler scrub

/** Words and phrases that read as corporate filler on a trades resume or letter. Banned in output. */
export const FILLER_PHRASES: readonly string[] = [
  "results-driven", "results-oriented", "synergy", "team player", "go-getter", "self-starter", "passionate",
  "hard-working", "hardworking", "highly motivated", "dynamic", "proven track record", "think outside the box",
  "leverage", "utilize", "detail-oriented professional", "seasoned professional", "rockstar", "ninja",
];

const ADJECTIVES = /\b(?:results[- ]driven|results[- ]oriented|highly motivated|hard[- ]?working|passionate|dynamic|seasoned)\s+/gi;
const VERB_SWAPS: Array<[RegExp, string]> = [
  [/\bleverage\b/gi, "use"], [/\bleverages\b/gi, "uses"], [/\bleveraged\b/gi, "used"], [/\bleveraging\b/gi, "using"],
  [/\butilize\b/gi, "use"], [/\butilizes\b/gi, "uses"], [/\butilized\b/gi, "used"], [/\butilizing\b/gi, "using"],
];
const FILLER_CLAUSE = /\b(?:team player|go-getter|self-starter|rockstar|ninja|synergy|synergies|proven track record|think(?:s|ing)? outside the box)\b/i;

function fixArticles(text: string): string {
  return text
    .replace(/\b([Aa]) (?=[aeioAEIO])/g, (_match, article: string) => `${article === "A" ? "An" : "an"} `)
    .replace(/\b([Aa])n (?=[b-df-hj-np-tv-zB-DF-HJ-NP-TV-Z])/g, (_match, article: string) => `${article} `);
}

/** Removes filler adjectives and swaps "utilize"/"leverage" for plain verbs, keeping the facts. */
export function scrubFillerText(text: string): string {
  let result = text.replace(ADJECTIVES, "");
  for (const [pattern, replacement] of VERB_SWAPS) {
    result = result.replace(pattern, (match) => match[0] === match[0].toUpperCase() ? replacement[0].toUpperCase() + replacement.slice(1) : replacement);
  }
  if (result === text) return text;
  result = result.replace(/^\s*([a-z])/, (letter) => letter.toUpperCase());
  return fixArticles(result.replace(/\s{2,}/g, " ").replace(/\s+([,.;])/g, "$1").trim());
}

/** Drops sentences that are only filler ("Team player who…") when other sentences remain. */
function dropFillerSentences(text: string): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((sentence) => !FILLER_CLAUSE.test(sentence));
  return kept.length ? kept.join(" ") : text.replace(FILLER_CLAUSE, "").replace(/\s{2,}/g, " ").trim();
}

export function scrubResumeFiller(resume: GeneratedResume): GeneratedResume {
  const clean = (text: string) => scrubFillerText(dropFillerSentences(text));
  return {
    ...resume,
    summary: resume.summary ? clean(resume.summary) : resume.summary,
    skills: resume.skills.filter((skill) => !FILLER_CLAUSE.test(skill) && !/^(?:hard[- ]?working|passionate|dynamic|results[- ]driven)$/i.test(skill.trim())),
    experience: resume.experience.map((role) => ({ ...role, bullets: role.bullets.map(clean).filter(Boolean) })),
    additionalInformation: resume.additionalInformation.map(clean).filter(Boolean),
    ...(resume.projects ? { projects: resume.projects.map((project) => ({ ...project, bullets: project.bullets.map(clean).filter(Boolean) })) } : {}),
  };
}

export function fillerPhrasesIn(text: string): string[] {
  const lower = text.toLowerCase();
  return FILLER_PHRASES.filter((phrase) => lower.includes(phrase));
}
