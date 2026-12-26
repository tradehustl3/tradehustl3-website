import type { GeneratedResume, ResumeCertification, ResumeExperience, ResumeProject } from "./resume-documents";
import { resumeProjects } from "./resume-projects";
import { CREDENTIAL_IN_PROGRESS_RE } from "./resume-section-classifier";
import { factLines, isPlaceholderLine, withoutPlaceholder, stripPlaceholderLines } from "./resume-placeholders";
import { overlappingRoleDates } from "./resume-experience-claims";

export type FactProvenance = "upload" | "guided_intake" | "user_edit";

export type CanonicalSourceRole = {
  sourceIndex: number;
  employer: string;
  jobTitle: string;
  location: string;
  startDate: string;
  endDate: string;
  bullets: string[];
  provenance: FactProvenance;
};

/**
 * A project the customer described (school, shop, capstone, home or community
 * work). `bullets` are their own lines; `tools` are what they said they used.
 */
export type CanonicalSourceProject = {
  sourceIndex: number;
  name: string;
  context: string;
  date: string;
  bullets: string[];
  tools: string[];
  provenance: FactProvenance;
};

export type CanonicalSourceRecord = {
  contact: { fullName: string; email: string; phone: string; location: string };
  targetTitle: string;
  roles: CanonicalSourceRole[];
  certifications: string[];
  licenses: string[];
  tools: string[];
  equipmentSystems: string[];
  technicalSkills: string[];
  software: string[];
  safety: string[];
  narrativeFacts: string[];
  education: string;
  /** Customer's projects (first-job seekers); empty for every older intake. */
  projects: CanonicalSourceProject[];
  /** Honors, awards, class rank or GPA, exactly as the customer gave them. */
  honors: string[];
  /** Lines from "Other relevant details" (awards, languages, volunteer work). */
  additionalFacts: string[];
  sourceResumeText: string;
  metrics: string[];
  provenance: FactProvenance;
  factProvenance: Record<string, FactProvenance>;
};

export type QualityIssueCode =
  | "missing_job"
  | "unsupported_job"
  | "changed_job_identity"
  | "changed_job_dates"
  | "missing_source_duties"
  | "missing_credential"
  | "unsupported_credential"
  | "unsupported_skill"
  | "unsupported_summary"
  | "unsupported_duty"
  | "unsupported_education"
  | "unsupported_additional_information"
  | "unsupported_number"
  | "thin_work_history"
  | "missing_project"
  | "unsupported_project";

export type QualityIssue = {
  code: QualityIssueCode;
  message: string;
  sourceIndex?: number;
};

export type ResumeQualityScore = {
  total: number;
  label: "Needs work" | "Getting stronger" | "Ready to review";
  dimensions: {
    completeness: number;
    workHistory: number;
    bulletStrength: number;
    tradeRelevance: number;
    atsReadability: number;
    chronologyIntegrity: number;
    contactInformation: number;
    credentials: number;
    truthfulness: number;
  };
  issues: string[];
};

export type IntakeSubstanceAssessment = {
  ready: boolean;
  anchors: string[];
  practicalEvidenceCount: number;
  missing: string[];
};

type EditorialSelection = {
  jobIndex: number;
  bulletIndex: number;
  choice: "suggestion" | "original" | "edited";
  suggestion?: string;
  provenance?: FactProvenance;
};

export type StoredGeneratedResume = GeneratedResume & {
  editorial?: { selections?: EditorialSelection[] };
  grounding?: ResumeGroundingAudit;
};

export type SourceFact = {
  id: string;
  value: string;
  roleIndex?: number;
  /** Set on facts that belong to one customer project. */
  projectIndex?: number;
};

export type ModelClaimSource = {
  claimPath: string;
  sourceFactIds: string[];
};

export type ResumeGroundingAudit = {
  version: 1;
  repaired: boolean;
  claims: ModelClaimSource[];
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function text(value: unknown, maxLength = 4_000): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, maxLength) : "";
}

function textList(value: unknown, maxItems = 80): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map((item) => text(item, 240)).filter(Boolean))).slice(0, maxItems);
}

/**
 * Lower-case words separated by single spaces, for comparing claims. Also turns
 * "ten" and "thirty" into digits so "OSHA ten" matches "OSHA 10".
 */
export function normalized(value: string): string {
  return value.toLowerCase()
    .replace(/\bten\b/g, "10")
    .replace(/\bthirty\b/g, "30")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

const EMAIL_TERM_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const URL_TERM_RE = /^(?:https?:\/\/|www\.)\S+$/i;
const PHONE_FRAGMENT_RE = /\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/;
const CITY_STATE_TERM_RE = /^[A-Za-z .'-]+,\s*[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?$/;

function phoneLike(value: string): boolean {
  return /^[+()\d\s.-]+$/.test(value) && value.replace(/\D/g, "").length >= 7;
}

type ResumeIdentity = {
  contact: CanonicalSourceRecord["contact"];
  targetTitle: string;
  roles?: ReadonlyArray<{ jobTitle: string }>;
};

// Title and trade labels are compared singular/plural-insensitively so
// "Facilities" and "Facility Maintenance" match the same identity.
/** One normalized word in singular form: "facilities" → "facility", "units" → "unit". */
export function singularWord(word: string): string {
  return word.length > 4 && word.endsWith("ies") ? `${word.slice(0, -3)}y`
    : word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
}

function identityKey(value: string): string {
  return normalized(value).split(" ").map(singularWord).join(" ");
}

// Trade / department labels. Standalone, "Plumbing" or "Electrical" can be a real
// capability; next to a job title they are identity ("Service Supervisor · HVAC").
const TRADE_LABEL_KEYS = new Set([
  "hvac", "hvac r", "hvacr", "refrigeration", "hvac and refrigeration", "hvac refrigeration", "heating and cooling",
  "electrical", "plumbing", "mechanical", "construction", "carpentry", "construction and carpentry",
  "facility", "facility maintenance", "maintenance", "building engineering", "welding", "fabrication",
  "welding and fabrication", "welding fabrication", "general labor", "trade helper", "general labor trade helper",
].map(identityKey));

// A segment whose final word is a role noun is a job title, not a capability.
/** Words that make a phrase a job title. */
export const ROLE_NOUNS: readonly string[] = [
  "technician", "tech", "mechanic", "supervisor", "manager", "foreman", "forewoman", "foreperson", "superintendent", "electrician", "plumber", "pipefitter", "fitter", "steamfitter", "carpenter", "welder", "fabricator", "installer", "operator", "engineer", "specialist", "director", "lead", "helper", "apprentice", "journeyman", "journeyperson", "laborer", "labourer", "custodian", "janitor", "porter", "millwright", "estimator", "inspector", "coordinator", "administrator", "assistant", "associate", "worker", "handyman",
];
const ROLE_NOUN_RE = new RegExp(`\\b(?:${ROLE_NOUNS.join("|")})\\s*(?:i{1,3}|iv|[1-4])?$`);

// Separators that join header identity ("Title | Trade", "Title · Trade", "Trade / Title").
const IDENTITY_SEPARATOR_RE = /\s*[|·•▪◦●/]\s*|\s+[—–-]\s+/;

function exactIdentityKeys(identity: ResumeIdentity, trade: string): Set<string> {
  const locationParts = identity.contact.location.split(",").map((part) => part.trim());
  return new Set([
    identity.contact.fullName,
    identity.contact.email,
    identity.contact.phone,
    identity.contact.location,
    ...locationParts,
    identity.targetTitle,
    trade,
    ...trade.split(/\s*(?:&|\/|\band\b)\s*/i),
    ...(identity.roles ?? []).map((role) => role.jobTitle),
  ].map(identityKey).filter(Boolean));
}

function contactLike(value: string): boolean {
  return EMAIL_TERM_RE.test(value) || URL_TERM_RE.test(value) || phoneLike(value) || PHONE_FRAGMENT_RE.test(value)
    || CITY_STATE_TERM_RE.test(value);
}

function titleLike(value: string): boolean {
  return ROLE_NOUN_RE.test(normalized(value));
}

/**
 * Splits a skill candidate into the capability segments that may render as
 * competencies. Returns [] when the whole value is header identity (contact,
 * target title, trade, a verified job title, or a composite of those such as
 * "Building Equipment Mechanic · HVAC"). A value with no identity segment is
 * kept intact, so "Plumbing / Building Maintenance" stays one competency.
 */
export function competencySegments(value: string, identity: ResumeIdentity, trade = ""): string[] {
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned || contactLike(cleaned)) return [];
  const exact = exactIdentityKeys(identity, trade);
  if (exact.has(identityKey(cleaned)) || titleLike(cleaned)) return [];
  const segments = cleaned.split(IDENTITY_SEPARATOR_RE).map((part) => part.trim()).filter(Boolean);
  if (segments.length < 2) return [cleaned];
  const anchored = segments.some((part) => contactLike(part) || exact.has(identityKey(part)) || titleLike(part));
  if (!anchored) return [cleaned];
  return segments.filter((part) => !contactLike(part) && !exact.has(identityKey(part)) && !titleLike(part)
    && !TRADE_LABEL_KEYS.has(identityKey(part)));
}

/**
 * Header identity (name, target title, trade, city/state, phone, email) and
 * verified job titles belong in the header or work history only. They are never
 * a professional skill, even when a contact line such as
 * "Title | Trade | City, ST | phone | email" was split into list items upstream
 * or a composite such as "Building Equipment Mechanic · HVAC" survived intact.
 */
export function isResumeIdentityTerm(value: string, identity: ResumeIdentity, trade = ""): boolean {
  return competencySegments(value, identity, trade).length === 0;
}

// Evidence-backed competency labels. A label is offered only when one verified
// work-history or skill fact matches every pattern in one of its evidence sets.
const HVAC_EVIDENCE = /\b(?:hvac|heating|cooling|air[- ]?condition\w*|a\/c|heat pumps?|rooftop units?|rtus?|furnaces?|boilers?|chillers?|refrigeration|split systems?|air handlers?)\b/i;
const COMPETENCY_RULES: ReadonlyArray<{ label: string; evidence: RegExp[][] }> = [
  { label: "HVAC Diagnostics", evidence: [[HVAC_EVIDENCE, /\b(?:diagnos\w*|troublesho\w*)/i]] },
  { label: "Preventive Maintenance", evidence: [[/\bprevent(?:at)?ive\s+maintenance\b/i], [/\bPMs?\b/]] },
  { label: "Electrical Troubleshooting", evidence: [[/\belectrical\b/i, /\b(?:troublesho\w*|diagnos\w*|repair\w*)/i]] },
  { label: "Plumbing / Building Maintenance", evidence: [[/\bplumbing\b/i, /\b(?:buildings?|facilit(?:y|ies)|propert(?:y|ies)|apartments?|units?|maintenance)\b/i]] },
  { label: "Refrigerant Service", evidence: [[/\brefrigerants?\b/i, /\b(?:recover\w*|charg\w*|recharg\w*|leak\w*|handl\w*|servic\w*|evacuat\w*)/i]] },
  { label: "Equipment Installation", evidence: [[/\binstall\w*/i, /\b(?:equipment|units?|systems?|fixtures?|motors?|pumps?|compressors?|thermostats?|appliances?|panels?|controls?|condensers?)\b/i]] },
  { label: "Emergency Response", evidence: [[/\b(?:emergenc\w*|after[- ]hours|on[- ]call)\b/i]] },
  { label: "Facility Maintenance", evidence: [[/\b(?:facilit(?:y|ies)|buildings?|propert(?:y|ies)|campus|apartments?|communit(?:y|ies))\b/i, /\b(?:maint\w*|repair\w*|upkeep)/i]] },
  { label: "Work Order Management", evidence: [[/\bwork[- ]orders?\b/i]] },
  { label: "Vendor Coordination", evidence: [[/\b(?:vendors?|contractors?|subcontractors?)\b/i, /\b(?:coordinat\w*|schedul\w*|manag\w*|oversaw|oversee\w*|supervis\w*|liaison|worked with)/i]] },
  { label: "Team Leadership", evidence: [[/\b(?:led|leads?|leading|supervis\w*|manag\w*|mentor\w*|train\w*|direct\w*|oversaw)\b/i, /\b(?:teams?|technicians?|techs|staff|crews?|mechanics?|employees|workers|apprentices|helpers)\b/i]] },
  { label: "Blueprint Reading", evidence: [[/\b(?:blueprints?|schematics?|drawings)\b/i, /\b(?:read\w*|interpret\w*|follow\w*|review\w*)/i]] },
  { label: "Wiring & Conduit Installation", evidence: [[/\b(?:conduit|wiring|circuits?)\b/i, /\b(?:install\w*|ran|run|pull\w*|bend\w*)/i]] },
  { label: "MIG Welding", evidence: [[/\bMIG\b/]] },
  { label: "TIG Welding", evidence: [[/\bTIG\b/]] },
  { label: "Metal Fabrication", evidence: [[/\bfabricat\w*/i, /\b(?:metal|steel|aluminum|parts?|brackets?|frames?)\b/i]] },
  { label: "Framing & Carpentry", evidence: [[/\bfram(?:e|ed|es|ing)\b/i, /\b(?:walls?|studs?|build\w*|built|install\w*)/i]] },
  { label: "Equipment Operation", evidence: [[/\boperat\w*/i, /\b(?:forklifts?|machinery|lifts?|excavators?|loaders?|heavy equipment)\b/i]] },
  { label: "Safety Compliance", evidence: [[/\b(?:osha|lockout|tagout|loto|safety)\b/i, /\b(?:complian\w*|follow\w*|enforc\w*|programs?|procedures?|inspect\w*|standards?)/i]] },
];

const MIN_COMPETENCIES = 6;
const MAX_DERIVED_COMPETENCIES = 12;

function competencyEvidenceTexts(source: CanonicalSourceRecord): string[] {
  // The header line of sourceResumeText carries title/trade identity, so derive
  // only from structured, verified facts.
  return [
    ...source.roles.flatMap((role) => role.bullets),
    ...source.technicalSkills,
    ...source.tools,
    ...source.equipmentSystems,
    ...source.software,
    ...source.safety,
    ...source.narrativeFacts,
  ].filter(Boolean);
}

function competencyMatches(label: string, fact: string): boolean {
  const rule = COMPETENCY_RULES.find((item) => item.label === label);
  return Boolean(rule?.evidence.some((set) => set.every((pattern) => pattern.test(fact))));
}

function derivedCompetencySupported(skill: string, source: CanonicalSourceRecord): boolean {
  const key = normalized(skill);
  const rule = COMPETENCY_RULES.find((item) => normalized(item.label) === key);
  return Boolean(rule && competencyEvidenceTexts(source).some((fact) => competencyMatches(rule.label, fact)));
}

function stemWords(value: string): string[] {
  return significantWords(value).map((word) => word.slice(0, 6));
}

// "Preventive Maintenance" is already covered by "HVAC Preventive Maintenance".
function competencyCovered(label: string, existing: string[]): boolean {
  const words = stemWords(label);
  return existing.some((skill) => {
    const present = new Set(stemWords(skill));
    return normalized(skill) === normalized(label) || (words.length > 0 && words.every((word) => present.has(word)));
  });
}

/** Competency labels supported by verified work-history and skill facts. */
export function derivedCompetencies(source: CanonicalSourceRecord): string[] {
  const facts = competencyEvidenceTexts(source);
  return COMPETENCY_RULES
    .filter((rule) => facts.some((fact) => competencyMatches(rule.label, fact)))
    .map((rule) => rule.label);
}

function hasSourceFacts(identity: ResumeIdentity | CanonicalSourceRecord): identity is CanonicalSourceRecord {
  const candidate = identity as Partial<CanonicalSourceRecord>;
  return Array.isArray(candidate.roles) && Array.isArray(candidate.technicalSkills) && Array.isArray(candidate.narrativeFacts);
}

/**
 * Competencies hold capabilities only. Identity and composite title/trade values
 * are removed; when that leaves a thin section, verified source facts supply
 * evidence-backed competency labels. Nothing is added without source support.
 * Backfill is off for customer corrections, which may have removed a skill on purpose.
 */
export function groundedCompetencies(
  skills: string[],
  identity: ResumeIdentity | CanonicalSourceRecord,
  trade = "",
  backfill = true,
): string[] {
  const kept: string[] = [];
  for (const skill of skills) {
    for (const segment of competencySegments(skill, identity, trade)) {
      if (!kept.some((item) => normalized(item) === normalized(segment))) kept.push(segment);
    }
  }
  if (!backfill || !hasSourceFacts(identity)) return kept;
  const strong = kept.filter((skill) => skillSupported(skill, identity));
  if (strong.length >= MIN_COMPETENCIES) return kept;
  const additions: string[] = [];
  for (const label of derivedCompetencies(identity)) {
    if (additions.length >= MAX_DERIVED_COMPETENCIES) break;
    // Skip a label that is (even partly) the candidate's trade, e.g. "Plumbing / ..." for a plumber.
    const segments = competencySegments(label, identity, trade);
    if (segments.length !== 1 || segments[0] !== label || competencyCovered(label, [...kept, ...additions])) continue;
    additions.push(label);
  }
  return [...kept, ...additions];
}

/**
 * Header facts render in the header; competencies render only supported skills.
 * The verified target title (or its supported fallback) always sits under the name.
 */
export function mapResumeHeaderAndSkills<T extends GeneratedResume>(
  generated: T,
  identity: ResumeIdentity | CanonicalSourceRecord,
  trade = "",
  backfill = true,
): T {
  return {
    ...generated,
    basics: { ...generated.basics, targetTitle: identity.targetTitle || generated.basics.targetTitle },
    skills: groundedCompetencies(generated.skills, identity, trade, backfill).slice(0, 24),
  };
}

// "<Trade> Resume" is the wizard's placeholder name for an untitled draft, not a job title.
function supportedTitle(value: string): string {
  return /\bresume$/i.test(value) ? "" : value;
}

function roleKey(role: { employer?: string; jobTitle: string }): string {
  return `${normalized(role.employer ?? "")}::${normalized(role.jobTitle)}`;
}

function splitClaims(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(/\r?\n|[•●▪◦]|(?<=[.!?])\s+(?=[A-Z])/)
    .map((item) => text(item, 500).replace(/^[-–—*]\s*/, ""))
    .filter((item) => item.length >= 3);
}

function splitListClaims(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value.split(/\r?\n|[,;]|[•●▪◦]/)
    .map((item) => text(item.replace(/^[^:]{1,40}:\s*/, ""), 240))
    .filter(Boolean);
}

function roleBullets(role: Record<string, unknown>): string[] {
  const fields = [
    role.responsibilities,
    role.equipment,
    role.systems,
    role.workPerformed,
    role.leadership,
    role.workOrders,
    role.measurable,
  ];
  const bullets = fields.flatMap(splitClaims);
  if (!bullets.length) bullets.push(...splitClaims(role.responsibilitiesAndWins));
  return Array.from(new Set(bullets.map((item) => normalized(item)).filter(Boolean)))
    .map((key) => bullets.find((item) => normalized(item) === key)!)
    .slice(0, 10);
}

function numericClaims(value: unknown): string[] {
  const source = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return Array.from(new Set(source.match(/\b\d[\d,]*(?:\.\d+)?(?:\s*(?:%|percent|years?|tons?|units?|properties|work orders?))?\b/gi) ?? []));
}

function sourceProvenance(root: Record<string, unknown>): FactProvenance {
  const meta = record(root.meta);
  return meta.importedResume === true || text(meta.source) === "upload" ? "upload" : "guided_intake";
}

export function canonicalSourceRecord(intake: unknown, targetTitle = "", tradeTrack = ""): CanonicalSourceRecord {
  const root = record(intake);
  const contact = record(root.contact);
  const targetJob = record(root.targetJob);
  const fieldValue = record(root.fieldValue);
  const provenance = sourceProvenance(root);
  const roles = Array.isArray(root.experience)
    ? root.experience.map(record).flatMap((role, sourceIndex) => {
      // Template placeholders ("Job Title", "Company Name") are not facts.
      const jobTitle = withoutPlaceholder(text(role.jobTitle, 160));
      const bullets = roleBullets(role).filter((bullet) => !isPlaceholderLine(bullet));
      if (!jobTitle && !bullets.length) return [];
      return [{
        sourceIndex,
        employer: withoutPlaceholder(text(role.employer, 160)),
        jobTitle,
        location: text(role.location, 120),
        startDate: text(role.startDate, 50),
        endDate: text(role.current === true ? "Present" : role.endDate, 50),
        bullets,
        provenance,
      }];
    })
    : [];
  const projects: CanonicalSourceProject[] = Array.isArray(root.projects)
    ? root.projects.slice(0, 6).map(record).flatMap((project, sourceIndex) => {
      const name = withoutPlaceholder(text(project.name, 160));
      if (!name) return [];
      const bullets = splitClaims(project.details).filter((bullet) => !isPlaceholderLine(bullet)).slice(0, 8);
      return [{
        sourceIndex,
        name,
        context: text(project.context, 160),
        date: text(project.date, 50),
        bullets,
        tools: splitListClaims(project.tools).slice(0, 20),
        provenance,
      }];
    })
    : [];
  const career = record(root.career);
  const licenses = splitClaims(fieldValue.licenses);
  const certifications = Array.from(new Set([
    ...textList(fieldValue.certifications, 24),
    ...splitClaims(career.licensesAndCertifications),
  ]));
  const metricSource = {
    career: record(root.career),
    roles: Array.isArray(root.experience) ? root.experience : [],
    fieldValue,
    education: root.education,
    additionalDetails: root.additionalDetails,
    projects: root.projects,
    honors: root.honors,
  };
  const identity = {
    contact: {
      fullName: withoutPlaceholder(text(contact.fullName, 120)),
      email: withoutPlaceholder(text(contact.email, 254)).toLowerCase(),
      phone: withoutPlaceholder(text(contact.phone, 80)),
      location: withoutPlaceholder(text(contact.cityState, 160)),
    },
    // Explicit target title first; otherwise the most recent verified job title.
    targetTitle: text(targetJob.title, 120)
      || supportedTitle(text(targetTitle, 120))
      || roles.find((role) => role.jobTitle)?.jobTitle
      // A record title such as "Facilities Maintenance Resume" names the document, not a job.
      || text(targetTitle, 120).replace(/\s*\bresume$/i, ""),
  };
  const trade = text(root.trade, 120) || text(tradeTrack, 120);
  const skillList = (values: string[]) => values.flatMap((value) => competencySegments(value, { ...identity, roles }, trade));
  const source: Omit<CanonicalSourceRecord, "factProvenance"> = {
    ...identity,
    roles,
    certifications,
    licenses,
    tools: skillList(textList(fieldValue.tools)),
    equipmentSystems: skillList(textList(fieldValue.equipmentSystems)),
    technicalSkills: skillList(Array.from(new Set([
      ...textList(fieldValue.technicalSkills),
      ...splitListClaims(career.skillsAndTools),
    ]))),
    software: skillList(textList(fieldValue.software)),
    safety: textList(fieldValue.safety),
    narrativeFacts: Array.from(new Set([
      ...splitClaims(career.summaryNotes),
      ...splitClaims(career.yearsExperience),
      ...splitClaims(root.additionalDetails),
    ])),
    education: text(root.education, 2_500),
    projects,
    honors: splitClaims(root.honors),
    additionalFacts: splitClaims(root.additionalDetails),
    // Blank-template lines ("YOUR NAME", "Describe your responsibilities here") are not evidence.
    sourceResumeText: typeof root.sourceResumeText === "string" ? stripPlaceholderLines(root.sourceResumeText.slice(0, 100_000)) : "",
    metrics: numericClaims(metricSource),
    provenance,
  };
  const factProvenance: Record<string, FactProvenance> = {};
  const mark = (path: string, value: unknown) => {
    if (Array.isArray(value) ? value.length > 0 : Boolean(value)) factProvenance[path] = provenance;
  };
  for (const [key, value] of Object.entries(source.contact)) mark(`contact.${key}`, value);
  mark("targetTitle", source.targetTitle);
  source.roles.forEach((role, index) => {
    for (const [key, value] of Object.entries(role)) {
      if (key !== "provenance" && key !== "sourceIndex" && key !== "bullets") mark(`roles.${index}.${key}`, value);
    }
    role.bullets.forEach((value, bulletIndex) => mark(`roles.${index}.bullets.${bulletIndex}`, value));
  });
  for (const group of ["certifications", "licenses", "tools", "equipmentSystems", "technicalSkills", "software", "safety", "narrativeFacts", "metrics", "honors"] as const) {
    source[group].forEach((value, index) => mark(`${group}.${index}`, value));
  }
  source.projects.forEach((project, index) => {
    mark(`projects.${index}.name`, project.name);
    mark(`projects.${index}.context`, project.context);
    mark(`projects.${index}.date`, project.date);
    project.bullets.forEach((value, bulletIndex) => mark(`projects.${index}.bullets.${bulletIndex}`, value));
    project.tools.forEach((value, toolIndex) => mark(`projects.${index}.tools.${toolIndex}`, value));
  });
  mark("education", source.education);
  mark("sourceResumeText", source.sourceResumeText);
  return { ...source, factProvenance };
}

function meaningfulEvidence(value: string, minimumWords = 3): boolean {
  const words = normalized(value).split(" ").filter(Boolean);
  return value.trim().length >= 12 && words.length >= minimumWords;
}

function experienceLevelOnly(value: string): boolean {
  const key = normalized(value);
  return /^(?:no paid experience(?: yet)?|no experience|entry level|beginner|less than 1 year|under 1 year|0 years?|none|n a)$/.test(key);
}

/**
 * A credential or target title is not enough evidence for a paid-quality
 * resume. Entry-level candidates can still pass with real training/project
 * context plus at least two hands-on skills, tools, systems, or safety facts.
 */
export function assessIntakeSubstance(intake: unknown, targetTitle = ""): IntakeSubstanceAssessment {
  const source = canonicalSourceRecord(intake, targetTitle);
  const roleEvidence = source.roles.flatMap((role) => role.bullets.filter((bullet) => meaningfulEvidence(bullet)));
  const projectEvidence = source.projects.flatMap((project) => [
    ...project.bullets.filter((bullet) => meaningfulEvidence(bullet)),
    ...project.tools,
  ]);
  const practicalEvidence = Array.from(new Set([
    ...roleEvidence,
    ...projectEvidence,
    ...source.tools,
    ...source.equipmentSystems,
    ...source.technicalSkills,
    ...source.software,
    ...source.safety,
  ].map(normalized).filter(Boolean)));
  const hasDocumentedRole = source.roles.some((role) =>
    Boolean(role.jobTitle) && role.bullets.some((bullet) => meaningfulEvidence(bullet)));
  const hasTraining = meaningfulEvidence(source.education, 2);
  const hasNarrative = source.narrativeFacts.some((fact) =>
    !experienceLevelOnly(fact) && meaningfulEvidence(fact));
  // A described project (school, shop, capstone, home) is hands-on evidence for a first-job seeker.
  const hasProject = source.projects.some((project) => project.bullets.some((bullet) => meaningfulEvidence(bullet)));
  // Headings and template lines are not resume content; count only fact lines.
  const uploadWords = normalized(factLines(source.sourceResumeText).join(" ")).split(" ").filter(Boolean).length;
  const hasSourceResume = source.sourceResumeText.length >= 80 && uploadWords >= 12;

  const anchors = [
    ...(hasDocumentedRole ? ["documented work or apprenticeship"] : []),
    ...(hasTraining ? ["education or hands-on training"] : []),
    ...(hasNarrative ? ["project or experience details"] : []),
    ...(hasProject ? ["hands-on project"] : []),
    ...(hasSourceResume ? ["uploaded resume details"] : []),
  ];
  const hasEntryLevelFoundation = (hasTraining || hasNarrative || hasProject) && practicalEvidence.length >= 2;
  const ready = hasDocumentedRole || hasSourceResume || hasEntryLevelFoundation;
  const missing: string[] = [];

  if (!hasDocumentedRole && !hasSourceResume && !hasTraining && !hasNarrative && !hasProject) {
    missing.push("Add at least one job, apprenticeship, school or lab project, or hands-on training experience.");
  }
  if (!hasDocumentedRole && !hasSourceResume && practicalEvidence.length < 2) {
    missing.push("Add at least two real tools, systems, technical or safety skills, or tasks you can perform.");
  }
  if (source.roles.some((role) => role.jobTitle && !role.bullets.some((bullet) => meaningfulEvidence(bullet)))) {
    missing.push("Add at least one specific duty or accomplishment for each listed job.");
  }

  return {
    ready,
    anchors,
    practicalEvidenceCount: practicalEvidence.length,
    missing: Array.from(new Set(missing)),
  };
}

export function sourceFactCatalog(source: CanonicalSourceRecord, correctionRequest: string | null = null): SourceFact[] {
  const facts: SourceFact[] = [];
  const add = (id: string, value: string, roleIndex?: number, projectIndex?: number) => {
    if (value) facts.push({ id, value, ...(roleIndex === undefined ? {} : { roleIndex }), ...(projectIndex === undefined ? {} : { projectIndex }) });
  };
  for (const [key, value] of Object.entries(source.contact)) add(`contact.${key}`, value);
  add("targetTitle", source.targetTitle);
  source.roles.forEach((role, index) => {
    add(`roles.${index}.jobTitle`, role.jobTitle, index);
    add(`roles.${index}.employer`, role.employer, index);
    add(`roles.${index}.location`, role.location, index);
    add(`roles.${index}.startDate`, role.startDate, index);
    add(`roles.${index}.endDate`, role.endDate, index);
    role.bullets.forEach((value, bulletIndex) => add(`roles.${index}.bullets.${bulletIndex}`, value, index));
  });
  for (const group of ["certifications", "licenses", "tools", "equipmentSystems", "technicalSkills", "software", "safety", "narrativeFacts", "metrics", "honors"] as const) {
    source[group].forEach((value, index) => add(`${group}.${index}`, value));
  }
  source.projects.forEach((project, index) => {
    add(`projects.${index}.name`, project.name, undefined, index);
    add(`projects.${index}.context`, project.context, undefined, index);
    add(`projects.${index}.date`, project.date, undefined, index);
    project.bullets.forEach((value, bulletIndex) => add(`projects.${index}.bullets.${bulletIndex}`, value, undefined, index));
    project.tools.forEach((value, toolIndex) => add(`projects.${index}.tools.${toolIndex}`, value, undefined, index));
  });
  add("education", source.education);
  if (source.sourceResumeText) {
    splitClaims(source.sourceResumeText).slice(0, 160).forEach((value, index) => {
      add(`upload.raw.${index}`, value);
    });
  }
  add("customerCorrection", text(correctionRequest, 2_000));
  return facts;
}

function findGeneratedRole(source: CanonicalSourceRole, generated: GeneratedResume): ResumeExperience | undefined {
  const exact = generated.experience.find((role) => roleKey(role) === roleKey(source));
  if (exact) return exact;
  return generated.experience.find((role) => normalized(role.jobTitle) === normalized(source.jobTitle));
}

/**
 * Credential evidence. A listed credential may restate or shorten what the
 * customer gave ("EPA 608 Universal" → "EPA Section 608 Certification") but never
 * add to it: a level, class, type, endorsement or hour count the customer didn't
 * give ("EPA 608" → "EPA 608 Universal", "CDL" → "CDL Class A", "OSHA" →
 * "OSHA 30") is unsupported. Uploaded resume text counts only where it states the
 * credential as held, not "working toward" or "pursuing" it.
 */
const CREDENTIAL_FILLER = new Set([
  "certification", "certifications", "certificate", "certified", "cert", "card", "license", "licensed", "licence",
  "section", "hour", "hours", "hr", "technician", "tech", "program", "training", "trained", "completion", "completed",
  "course", "outreach", "credential", "holder", "valid", "current", "active", "and", "of", "the", "in", "for", "with",
]);
export const CREDENTIAL_WORDS: ReadonlySet<string> = new Set(["certification", "certifications", "certificate", "certified", "cert", "card", "license", "licensed", "licence", "endorsement", "endorsements"]);
const CREDENTIAL_MARKERS = new Set(["osha", "epa", "cdl", "nate", "nccer", "cwi", "cco", "camt", "hazmat", "twic", "608", "609", "journeyman"]);
const CREDENTIAL_DETAIL = new Set([
  "universal", "type", "i", "ii", "iii", "iv", "class", "a", "b", "c", "d", "core", "specialty", "journeyman", "master",
  "residential", "commercial", "industrial", "construction", "general", "industry", "tanker", "doubles", "triples",
  "passenger", "school", "bus", "level", "senior", "advanced",
]);

/** The words that tell one credential from another. */
export function credentialTokens(value: string): string[] {
  return normalized(value).split(" ").filter((token) => token && !CREDENTIAL_FILLER.has(token));
}

/** Pieces of the uploaded text that state a credential as held. */
function heldCredentialTexts(sourceResumeText: string): string[] {
  const held: string[] = [];
  for (const segment of sourceResumeText.split(/\n|;|•|\||\.\s/)) {
    let inProgress = false;
    for (const part of segment.split(",")) {
      if (CREDENTIAL_IN_PROGRESS_RE.test(part)) inProgress = true;
      if (!inProgress && part.trim()) held.push(part);
    }
  }
  return held;
}

type CredentialEvidence = { text: string; tokens: Set<string>; structured: boolean };

/** A credential the customer entered directly, as evidence. */
function structuredEvidence(text: string): CredentialEvidence {
  return { text, tokens: new Set(normalized(text).split(" ")), structured: true };
}

function credentialEvidence(source: CanonicalSourceRecord, includeInProgress = false): CredentialEvidence[] {
  // Education the customer entered ("HVAC Technical Certificate — Sample College") also states a credential.
  const structured = [...sourceCredentialList([...source.certifications, ...source.licenses, ...source.safety]), source.education]
    .filter(Boolean)
    .map(structuredEvidence);
  const uploadedParts = includeInProgress
    ? (source.sourceResumeText ?? "").split(/\n|;|•|\||\.\s/)
    : heldCredentialTexts(source.sourceResumeText ?? "");
  const uploaded = source.sourceResumeText ? uploadedParts
    .map((text) => ({ text, tokens: new Set(normalized(text).split(" ")), structured: false })) : [];
  // What the customer typed counts here only for a claim that itself says "studying for".
  return [...structured, ...uploaded, ...(includeInProgress ? source.narrativeFacts.map((text) => ({ ...structuredEvidence(text), structured: false })) : [])];
}

/** The customer's credentials, one per item, even when entered as one comma-separated line. */
export function sourceCredentialList(items: readonly string[]): string[] {
  const seen = new Set<string>();
  return items.flatMap((item) => item.split(/[,;]/)).map((item) => item.trim()).filter((item) => {
    const key = normalized(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** True when `listed` names everything in `credential`: same program, level, class and hours. */
function credentialCovers(listed: string, credential: string): boolean {
  const listedTokens = new Set(credentialTokens(listed));
  const needed = credentialTokens(credential);
  return normalized(listed).includes(normalized(credential))
    || (needed.length > 0 && needed.every((token) => listedTokens.has(token)));
}

/**
 * A job the draft lists that isn't one of the customer's entered jobs. It is kept
 * only when the uploaded resume itself shows it (employer, or title when there is
 * no employer, plus any dates); structured extraction sometimes misses a job.
 */
function extraRoleSupported(role: ResumeExperience, source: CanonicalSourceRecord): boolean {
  const text = normalized(source.sourceResumeText ?? "");
  if (!text) return false;
  const identity = normalized(role.employer || role.jobTitle || "");
  if (!identity || !text.includes(identity)) return false;
  if (role.employer && role.jobTitle && !text.includes(normalized(role.jobTitle))) return false;
  return [role.startDate, role.endDate].filter((date): date is string => Boolean(date) && !/present|current/i.test(date ?? ""))
    .every((date) => text.includes(normalized(date)));
}

function unmatchedGeneratedRoles(generated: GeneratedResume, source: CanonicalSourceRecord): ResumeExperience[] {
  const matched = new Set(source.roles.map((role) => findGeneratedRole(role, generated)).filter(Boolean));
  return generated.experience.filter((role) => !matched.has(role));
}

function certSupported(name: string, source: CanonicalSourceRecord): boolean {
  const claimed = credentialTokens(name);
  if (!claimed.length) return false;
  return credentialEvidence(source).some((item) => claimed.every((token) => item.tokens.has(token)));
}

/**
 * Skills and additional information may mention a credential ("OSHA 30 trained",
 * "CDL Class A", "Forklift certified"). The credential part must be supported the
 * same way: its program, level, class and hours, and any "certified" or
 * "licensed" wording, must come from one credential the customer gave.
 */
function credentialMentionSupported(claim: string, source: CanonicalSourceRecord): boolean {
  // "Pursuing EPA 608" is honest when the customer said so; it may cite their in-progress wording.
  const inProgress = CREDENTIAL_IN_PROGRESS_RE.test(claim);
  return credentialMentionSupportedBy(claim, credentialEvidence(source, inProgress), inProgress);
}

/**
 * Credential phrases in free text (a cover letter) that aren't backed by the given
 * evidence, for example the verified resume. A phrase is a program marker (EPA,
 * 608, CDL, OSHA, NATE…) with the level, class, type or hour count written next to
 * it ("EPA 608 Universal", "Class A CDL", "OSHA 30"). A job posting is never
 * evidence. "Working toward…" sentences may cite in-progress evidence.
 */
export function unsupportedCredentialPhrases(text: string, evidence: readonly string[]): string[] {
  const items = sourceCredentialList(evidence.filter(Boolean))
    .map((item) => ({ tokens: new Set(normalized(item).split(" ")), inProgress: CREDENTIAL_IN_PROGRESS_RE.test(item) }));
  const unsupported: string[] = [];
  for (const sentence of text.split(/(?<=[.!?])\s+|\n/)) {
    // Evidence that the customer is working toward a credential backs only a sentence that says the same.
    const usable = items.filter((item) => !item.inProgress || CREDENTIAL_IN_PROGRESS_RE.test(sentence));
    const tokens = normalized(sentence).split(" ").filter(Boolean);
    const detail = (index: number) => {
      const token = tokens[index];
      if (token === undefined) return false;
      if (/^\d+$/.test(token) || CREDENTIAL_MARKERS.has(token)) return true;
      if (/^(?:[a-d])$/.test(token)) return tokens[index - 1] === "class";
      if (/^(?:i|ii|iii|iv)$/.test(token)) return tokens[index - 1] === "type";
      return ["universal", "type", "class", "core", "specialty", "journeyman", "master", "construction", "general", "industry", "tanker", "hazmat", "endorsement", "residential", "commercial"].includes(token);
    };
    for (let index = 0; index < tokens.length; index += 1) {
      if (!CREDENTIAL_MARKERS.has(tokens[index]) || (index > 0 && detail(index - 1) && CREDENTIAL_MARKERS.has(tokens[index - 1]))) continue;
      let first = index;
      while (first > 0 && index - first < 2 && detail(first - 1)) first -= 1;
      let last = index;
      while (last + 1 < tokens.length && last - index < 4 && detail(last + 1)) last += 1;
      const phrase = tokens.slice(first, last + 1);
      if (!usable.some((item) => phrase.every((token) => item.tokens.has(token)))) unsupported.push(phrase.join(" "));
    }
  }
  return unsupported;
}

/**
 * The same credential rule for things the Customer stated directly (Interview
 * session answers), which count as structured evidence.
 */
export function credentialMentionSupportedByStatements(claim: string, statements: readonly string[]): boolean {
  return credentialMentionSupportedBy(claim, statements.filter(Boolean).map(structuredEvidence), CREDENTIAL_IN_PROGRESS_RE.test(claim));
}

function credentialMentionSupportedBy(claim: string, evidence: CredentialEvidence[], inProgress: boolean): boolean {
  const tokens = normalized(claim).split(" ").filter(Boolean);
  const saysCredential = tokens.some((token) => CREDENTIAL_WORDS.has(token));
  const markers = tokens.filter((token) => CREDENTIAL_MARKERS.has(token));
  if (!saysCredential && !markers.length) return true;
  const details = tokens.filter((token) => CREDENTIAL_DETAIL.has(token) || /^\d+$/.test(token));
  const need = markers.length
    ? [...markers, ...details]
    : tokens.filter((token) => !CREDENTIAL_FILLER.has(token) && !CREDENTIAL_WORDS.has(token));
  return evidence.some((item) => need.every((token) => item.tokens.has(token))
    && (inProgress || !saysCredential || item.structured || [...item.tokens].some((token) => CREDENTIAL_WORDS.has(token))));
}

/** Different names for one thing. Only exact equivalents belong here: a wrong pair would let an invented claim through. */
const TRADE_SYNONYMS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bmig\b/g, "gmaw"],
  [/\bflux core(?:d)?(?: arc)?\b/g, "fcaw"],
  [/\btig\b/g, "gtaw"],
  [/\bstick (?=weld)/g, "smaw "],
  [/\bquality control\b/g, "qc"],
  [/\b(?:rtus|roof ?top units?)\b/g, "rtu"],
  [/\b(?:ahus|air handl(?:ers?|ing units?))\b/g, "ahu"],
  [/\b(?:fcus|fan coil units?)\b/g, "fcu"],
  [/\b(?:vfds|variable frequency drives?)\b/g, "vfd"],
  [/\b(?:plcs|programmable logic controllers?)\b/g, "plc"],
  [/\b(?:bas|building automation systems?)\b/g, "bas"],
  [/\b(?:pms|preventive maintenance|preventative maintenance)\b/g, "pm"],
  [/\bcomputerized maintenance management systems?\b/g, "cmms"],
  [/\bpropress\b/g, "pro press"],
  [/\brecovery\b/g, "recover"],
  [/\brecharg(?=e|ing)/g, "charg"],
  [/\bbuilt\b/g, "build"],
  ...["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"].map((word, index) => [new RegExp(`\\b${word}\\b`, "g"), String(index + 1)] as const),
  [/\bground\b(?=(?: \w+){0,3} welds?\b)/g, "grind"],
];

/** Text with punctuation gone and each trade term written one way. */
function claimText(value: string): string {
  return TRADE_SYNONYMS.reduce((result, [pattern, name]) => result.replace(pattern, name), normalized(value));
}

/** One form for a word's endings, so "welding", "welded" and "welds" all match "weld". */
function wordStem(word: string): string {
  if (/\d/.test(word)) return word;
  const singular = word.replace(/ies$/, "y").replace(/([^s])s$/, "$1");
  const stem = singular.replace(/(?:ing|ed|ment|ly)$/, "");
  if (stem.length < 3) return word;
  return stem.replace(/([bdgmnprt])\1$/, "$1").replace(/(?:(?<=x|ch|sh)e|e)$/, "");
}

const OVERLAP_STOP_WORDS = new Set(["and", "the", "for", "with", "from", "into", "that", "this", "work", "worked", "performed"]);

function overlap(source: string, candidate: string): number {
  const words = (value: string) => new Set(claimText(value).split(" ").filter((word) => word.length > 3 && !OVERLAP_STOP_WORDS.has(word)).map(wordStem));
  const sourceWords = words(source);
  const candidateWords = words(candidate);
  if (!sourceWords.size) return 1;
  let shared = 0;
  for (const word of sourceWords) if (candidateWords.has(word)) shared += 1;
  return shared / sourceWords.size;
}

const splitUnits = (value: string) => value.replace(/(\d)(?=[a-z])/gi, "$1 ");

/** True when `listed` already says everything in `skill`: "GMAW (MIG)" covers "GMAW". */
function skillCovers(listed: string, skill: string): boolean {
  const words = (value: string) => claimText(value).split(" ").filter((word) => word && word !== "and").map(wordStem);
  const present = new Set(words(listed));
  return words(skill).every((word) => present.has(word));
}

const GENERIC_CLAIM_WORDS = new Set([
  "and", "the", "for", "with", "from", "into", "that", "this", "work", "worked", "performed",
  "perform", "responsible", "using", "use", "used", "support", "supported", "professional", "experienced",
  "skilled", "trades", "verified", "experience", "proficient", "maintain", "maintained", "manage", "managed", "complete", "completed", "ensure",
  "during", "including", "across", "through", "while", "within", "various", "entry", "level", "hands",
  "ensured", "provide", "provided", "execute", "executed", "assist", "assisted", "coordinate", "coordinated",
]);

function significantWords(value: string): string[] {
  return Array.from(new Set(claimText(value).split(" ")
    .filter((word) => word.length > 3 && !GENERIC_CLAIM_WORDS.has(word)).map(wordStem)));
}

/**
 * Short trade terms that are real claims but fall under the four-letter cutoff
 * of significantWords ("TIG" vs "SMAW", "PLC", "RTU"). Each one in a claim must
 * appear in the evidence itself.
 */
export const TRADE_ACRONYMS: ReadonlySet<string> = new Set([
  "tig", "mig", "plc", "plcs", "cnc", "vfd", "vfds", "bas", "bms", "rtu", "rtus", "ahu", "ahus", "fcu", "fcus",
  "mep", "nec", "cdl", "ups", "hmi", "dcs", "scada", "smaw", "gmaw", "gtaw", "fcaw", "saw",
]);

function acronymsSupported(candidate: string, sources: string[]): boolean {
  const claimed = claimText(candidate).split(" ").filter((word) => TRADE_ACRONYMS.has(word));
  if (!claimed.length) return true;
  const evidence = new Set(sources.flatMap((source) => claimText(source).split(" ")));
  return claimed.every((word) => evidence.has(word));
}

/** Share of a line's words that must come from the customer when nobody else checks the wording. */
const STRICT_SUPPORT = 2 / 3;
/**
 * The share that is still required when the independent reviewer compares the wording
 * with the customer's facts. Code keeps this floor so a wholly invented line is stopped
 * even if the reviewer misses it (ADR-0006).
 */
const REVIEWED_SUPPORT = 1 / 2;

export type WordingOptions = { wordingReviewed?: boolean };
const supportNeeded = ({ wordingReviewed }: WordingOptions) => wordingReviewed ? REVIEWED_SUPPORT : STRICT_SUPPORT;

function claimSupported(candidate: string, sources: string[], needed = STRICT_SUPPORT): boolean {
  if (!acronymsSupported(candidate, sources)) return false;
  const candidateWords = significantWords(candidate);
  if (!candidateWords.length) return true;
  // Short words count as evidence ("log it" supports "logging"), never as a claim.
  const sourceWords = new Set(sources.flatMap((source) => claimText(source).split(" ").map(wordStem)));
  const shared = candidateWords.filter((word) => sourceWords.has(word)).length;
  return shared / candidateWords.length >= needed;
}

function skillSupported(skill: string, source: CanonicalSourceRecord, { wordingReviewed }: WordingOptions = {}): boolean {
  if (!credentialMentionSupported(skill, source)) return false;
  const evidence = [
    ...source.tools, ...source.equipmentSystems, ...source.technicalSkills, ...source.software, ...source.safety,
    ...source.roles.flatMap((role) => role.bullets), source.sourceResumeText,
  ].filter(Boolean);
  if (!acronymsSupported(skill, evidence) && !derivedCompetencySupported(skill, source)) return false;
  // A short name such as "SAP" has no longer word to compare, so it must appear as written.
  if (!significantWords(skill).length) return skillCovers([...evidence, ...source.narrativeFacts].join(" "), skill);
  // One skill can sum up several notes. The reviewer then checks what the combination says.
  if (wordingReviewed && claimSupported(skill, [...evidence, ...source.narrativeFacts, ...source.projects.flatMap(projectSupportClaims)])) return true;
  return ([
    ...source.tools,
    ...source.equipmentSystems,
    ...source.technicalSkills,
    ...source.software,
    ...source.safety,
    ...source.roles.flatMap((role) => role.bullets),
    source.sourceResumeText,
  ].filter(Boolean).some((claim) => normalized(claim).includes(normalized(skill))
    || normalized(skill).includes(normalized(claim))
    || (overlap(skill, claim) >= 0.5 && claimSupported(skill, [claim])))
    || derivedCompetencySupported(skill, source));
}

function educationSupported(item: GeneratedResume["education"][number], source: CanonicalSourceRecord): boolean {
  const educationSources = [source.education, source.sourceResumeText].filter(Boolean);
  return educationSources.length > 0 && claimSupported(Object.values(item).filter(Boolean).join(" "), educationSources);
}

function findGeneratedProject(source: CanonicalSourceProject, generated: GeneratedResume): ResumeProject | undefined {
  return resumeProjects(generated).find((project) => normalized(project.name) === normalized(source.name));
}

/**
 * Evidence for one project's bullets: only what the customer said about that
 * project. A general skill is not proof it was used on this project, so it is
 * not evidence here (fail closed).
 */
function projectSupportClaims(project: CanonicalSourceProject): string[] {
  return [project.name, project.context, ...project.bullets, ...project.tools].filter(Boolean);
}

/** Honors, awards and the customer's other details may print as additional information. */
function additionalInformationSources(source: CanonicalSourceRecord): string[] {
  return [
    ...source.safety,
    ...source.certifications,
    ...source.licenses,
    ...source.honors,
    ...source.additionalFacts,
    ...source.narrativeFacts,
    source.education,
    source.sourceResumeText,
  ].filter(Boolean);
}

/**
 * The customer's projects, in their order and with their names, places and
 * dates. Model bullets stay when this project's own facts support them and
 * every number in them is the customer's; any of the customer's lines the
 * model dropped come back. Nothing is added that the customer did not give.
 */
export function projectsFromSource(generated: GeneratedResume, source: CanonicalSourceRecord, options: WordingOptions = {}): ResumeProject[] {
  const needed = supportNeeded(options);
  const allowedNumbers = source.metrics.map(normalized);
  return source.projects.map((sourceProject) => {
    const existing = findGeneratedProject(sourceProject, generated);
    const claims = projectSupportClaims(sourceProject);
    const kept = (existing?.bullets ?? []).filter((bullet) => claimSupported(bullet, claims, needed)
      && numericClaims(bullet).map(normalized).every((number) => allowedNumbers.includes(number)));
    for (const sourceBullet of sourceProject.bullets) {
      if (!kept.some((bullet) => overlap(sourceBullet, bullet) >= 0.25)) kept.push(sourceBullet);
    }
    return {
      name: sourceProject.name,
      ...(sourceProject.context ? { context: sourceProject.context } : {}),
      ...(sourceProject.date ? { date: sourceProject.date } : {}),
      bullets: kept.slice(0, 6),
    };
  });
}

function summarySources(source: CanonicalSourceRecord): string[] {
  return [
    source.targetTitle,
    ...source.roles.flatMap((role) => [role.jobTitle, ...role.bullets]),
    ...source.tools,
    ...source.equipmentSystems,
    ...source.technicalSkills,
    ...source.software,
    ...source.safety,
    ...source.certifications,
    ...source.licenses,
    ...source.narrativeFacts,
    ...source.honors,
    ...source.projects.flatMap(projectSupportClaims),
    source.education,
    source.sourceResumeText,
  ].filter(Boolean);
}

function summarySupported(summary: string, source: CanonicalSourceRecord, options: WordingOptions): boolean {
  // A stated goal ("Seeking an apprenticeship...") says what the customer wants, not what they have done.
  const claims = options.wordingReviewed ? summary.replace(/(?:^|(?<=[.!?]\s))Seeking\b[^.!?]*[.!?]?/g, "") : summary;
  return claimSupported(claims, summarySources(source), supportNeeded(options));
}

export function validateResumeAgainstSource(
  generated: GeneratedResume,
  source: CanonicalSourceRecord,
  unsupportedNumberCount = 0,
  allowDateChanges = false,
  options: WordingOptions = {},
): QualityIssue[] {
  const needed = supportNeeded(options);
  const issues: QualityIssue[] = [];
  for (const role of source.roles) {
    const match = findGeneratedRole(role, generated);
    if (!match) {
      issues.push({ code: "missing_job", sourceIndex: role.sourceIndex, message: `Missing source job: ${role.jobTitle || role.employer}.` });
      continue;
    }
    if (role.employer && normalized(match.employer ?? "") !== normalized(role.employer)) {
      issues.push({ code: "changed_job_identity", sourceIndex: role.sourceIndex, message: `Employer changed for ${role.jobTitle}.` });
    }
    if (!allowDateChanges && role.startDate && normalized(match.startDate ?? "") !== normalized(role.startDate)) {
      issues.push({ code: "changed_job_dates", sourceIndex: role.sourceIndex, message: `Start date changed for ${role.jobTitle}.` });
    }
    if (!allowDateChanges && role.endDate && normalized(match.endDate ?? "") !== normalized(role.endDate)) {
      issues.push({ code: "changed_job_dates", sourceIndex: role.sourceIndex, message: `End date changed for ${role.jobTitle}.` });
    }
    const generatedText = match.bullets.join(" ");
    if (role.bullets.length && role.bullets.filter((bullet) => overlap(bullet, generatedText) >= 0.25).length < role.bullets.length) {
      issues.push({ code: "missing_source_duties", sourceIndex: role.sourceIndex, message: `Supported duties were dropped from ${role.jobTitle}.` });
    }
    const supportClaims = [
      role.jobTitle,
      role.employer,
      ...role.bullets,
      ...source.tools,
      ...source.equipmentSystems,
      ...source.technicalSkills,
      ...source.software,
      ...source.safety,
      source.sourceResumeText,
    ].filter(Boolean);
    if (match.bullets.some((bullet) => !claimSupported(bullet, supportClaims, needed))) {
      issues.push({ code: "unsupported_duty", sourceIndex: role.sourceIndex, message: `An experience claim is not supported for ${role.jobTitle}.` });
    }
  }
  if (unmatchedGeneratedRoles(generated, source).some((role) => !extraRoleSupported(role, source))) {
    issues.push({ code: "unsupported_job", message: "The draft lists a job that is not in the customer's work history." });
  }
  for (const credential of sourceCredentialList([...source.certifications, ...source.licenses])) {
    if (!generated.certifications.some((item) => credentialCovers(item.name, credential))) {
      issues.push({ code: "missing_credential", message: `Missing verified credential: ${credential}.` });
    }
  }
  if (generated.certifications.some((item) => !certSupported(item.name, source))) {
    issues.push({ code: "unsupported_credential", message: "The draft contains an unverified credential." });
  }
  if (generated.skills.some((skill) => !skillSupported(skill, source, options))) {
    issues.push({ code: "unsupported_skill", message: "The draft contains an unsupported skill." });
  }
  if (generated.summary && !summarySupported(generated.summary, source, options)) {
    issues.push({ code: "unsupported_summary", message: "The draft summary contains an unsupported claim." });
  }
  if (generated.education.some((item) => !educationSupported(item, source))) {
    issues.push({ code: "unsupported_education", message: "The draft contains unsupported education." });
  }
  const additionalSources = additionalInformationSources(source);
  if (generated.additionalInformation.some((item) => !claimSupported(item, additionalSources, needed) || !credentialMentionSupported(item, source))) {
    issues.push({ code: "unsupported_additional_information", message: "The draft contains unsupported additional information." });
  }
  if (source.roles.length >= 2 && generated.experience.length < source.roles.length) {
    issues.push({ code: "thin_work_history", message: "Substantial source work history collapsed into an incomplete resume." });
  }
  for (const sourceProject of source.projects) {
    const match = findGeneratedProject(sourceProject, generated);
    if (!match) {
      issues.push({ code: "missing_project", sourceIndex: sourceProject.sourceIndex, message: "A project the customer described is missing from the draft." });
      continue;
    }
    const changedPlace = Boolean(match.context) && normalized(match.context ?? "") !== normalized(sourceProject.context);
    const changedDate = Boolean(match.date) && normalized(match.date ?? "") !== normalized(sourceProject.date);
    const claims = projectSupportClaims(sourceProject);
    if (changedPlace || changedDate || match.bullets.some((bullet) => !claimSupported(bullet, claims, needed))) {
      issues.push({ code: "unsupported_project", sourceIndex: sourceProject.sourceIndex, message: "A project claim is not supported by what the customer described." });
    }
  }
  if (resumeProjects(generated).some((project) => !source.projects.some((sourceProject) => normalized(sourceProject.name) === normalized(project.name)))) {
    issues.push({ code: "unsupported_project", message: "The draft lists a project the customer did not describe." });
  }
  if (unsupportedNumberCount) {
    issues.push({ code: "unsupported_number", message: "The draft contains a number that is not supported by the source." });
  }
  return issues;
}

function sourceCertification(name: string): ResumeCertification {
  return { name };
}

/** The customer's own note as a resume line: a capital letter and no "my own". */
function restoredLine(value: string): string {
  const line = value.replace(/\bmy (?:own )?/gi, "");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** One deterministic, bounded repair using only source facts. */
export function repairResumeFromSource(
  generated: GeneratedResume,
  source: CanonicalSourceRecord,
  preserveGeneratedDates = false,
  options: { trade?: string; backfillCompetencies?: boolean } & WordingOptions = {},
): GeneratedResume {
  const needed = supportNeeded(options);
  const experience = source.roles.map((sourceRole) => {
    const existing = findGeneratedRole(sourceRole, generated);
    const supportClaims = [
      sourceRole.jobTitle,
      sourceRole.employer,
      ...sourceRole.bullets,
      ...source.tools,
      ...source.equipmentSystems,
      ...source.technicalSkills,
      ...source.software,
      ...source.safety,
      source.sourceResumeText,
    ].filter(Boolean);
    const supportedGeneratedBullets = existing?.bullets.filter((bullet) => {
      const generatedNumbers = numericClaims(bullet).map(normalized);
      // "480v" in the customer's notes supports "480 V".
      const allowedNumbers = [...source.metrics, ...numericClaims(splitUnits([...sourceRole.bullets, ...source.metrics].join("\n")))].map(normalized);
      const factSupported = !supportClaims.length || claimSupported(bullet, supportClaims, needed);
      return factSupported && generatedNumbers.every((number) => allowedNumbers.includes(number));
    }) ?? [];
    const preserved = [...supportedGeneratedBullets];
    for (const sourceBullet of sourceRole.bullets) {
      if (!preserved.some((bullet) => overlap(sourceBullet, bullet) >= 0.25)) preserved.push(restoredLine(sourceBullet));
    }
    return {
      jobTitle: sourceRole.jobTitle || existing?.jobTitle || "Skilled Trades Professional",
      employer: sourceRole.employer || undefined,
      location: sourceRole.location || undefined,
      startDate: preserveGeneratedDates ? existing?.startDate : sourceRole.startDate || undefined,
      endDate: preserveGeneratedDates ? existing?.endDate : sourceRole.endDate || undefined,
      bullets: preserved.slice(0, 10),
    };
  });
  const supportedCertifications = generated.certifications.filter((item) => certSupported(item.name, source));
  for (const credential of sourceCredentialList([...source.certifications, ...source.licenses])) {
    if (supportedCertifications.some((item) => credentialCovers(item.name, credential))) continue;
    // A shortened restatement ("EPA 608" for "EPA 608 Universal") gives way to the customer's full name.
    const shortened = supportedCertifications.findIndex((item) => credentialCovers(credential, item.name));
    if (shortened >= 0) supportedCertifications[shortened] = { ...supportedCertifications[shortened], name: credential };
    else supportedCertifications.push(sourceCertification(credential));
  }
  const supportedSkills = generated.skills.filter((skill) => skillSupported(skill, source, options));
  for (const skill of [...source.technicalSkills, ...source.tools, ...source.equipmentSystems, ...source.software]) {
    if (!supportedSkills.some((item) => skillCovers(item, skill))) supportedSkills.push(restoredLine(skill));
  }
  const summaryFacts = [
    ...source.technicalSkills,
    ...source.tools,
    ...source.equipmentSystems,
    ...source.roles.map((role) => role.jobTitle),
  ].filter(Boolean).slice(0, 4);
  const safeSummary = summaryFacts.length
    ? `Skilled trades professional with verified experience in ${summaryFacts.join(", ")}.`
    : "Skilled trades professional with verified work experience.";
  return {
    ...generated,
    basics: {
      ...generated.basics,
      fullName: source.contact.fullName || generated.basics.fullName,
      targetTitle: source.targetTitle || generated.basics.targetTitle,
      location: source.contact.location || generated.basics.location,
      phone: source.contact.phone || generated.basics.phone,
      email: source.contact.email || generated.basics.email,
    },
    certifications: supportedCertifications,
    skills: groundedCompetencies(supportedSkills, source, options.trade, options.backfillCompetencies ?? true).slice(0, 24),
    // Entered jobs, plus any job the uploaded resume itself shows; never an invented one.
    experience: [
      ...experience,
      ...unmatchedGeneratedRoles(generated, source)
        .filter((role) => extraRoleSupported(role, source))
        .map((role) => ({ ...role, bullets: role.bullets.filter((bullet) => claimSupported(bullet, [source.sourceResumeText])) }))
        .filter((role) => role.bullets.length),
    ],
    summary: generated.summary && summarySupported(generated.summary, source, options) ? generated.summary : safeSummary,
    education: generated.education.filter((item) => educationSupported(item, source)),
    additionalInformation: generated.additionalInformation.filter((item) => credentialMentionSupported(item, source) && claimSupported(item, additionalInformationSources(source), needed)),
    // Older resumes (no projects anywhere) keep their exact shape.
    ...(source.projects.length || generated.projects !== undefined ? { projects: projectsFromSource(generated, source, options) } : {}),
  };
}

function generatedClaimPaths(generated: GeneratedResume): string[] {
  return [
    ...(generated.summary ? ["summary"] : []),
    ...generated.skills.map((_, index) => `skills.${index}`),
    ...generated.certifications.map((_, index) => `certifications.${index}`),
    ...generated.experience.flatMap((role, roleIndex) => role.bullets.map((_, bulletIndex) => `experience.${roleIndex}.bullets.${bulletIndex}`)),
    ...generated.education.map((_, index) => `education.${index}`),
    ...generated.additionalInformation.map((_, index) => `additionalInformation.${index}`),
    ...resumeProjects(generated).flatMap((project, projectIndex) => project.bullets.map((_, bulletIndex) => `projects.${projectIndex}.bullets.${bulletIndex}`)),
  ];
}

function generatedClaimText(generated: GeneratedResume, path: string): string {
  if (path === "summary") return generated.summary;
  let match = /^skills\.(\d+)$/.exec(path);
  if (match) return generated.skills[Number(match[1])] ?? "";
  match = /^certifications\.(\d+)$/.exec(path);
  if (match) return Object.values(generated.certifications[Number(match[1])] ?? {}).filter(Boolean).join(" ");
  match = /^experience\.(\d+)\.bullets\.(\d+)$/.exec(path);
  if (match) return generated.experience[Number(match[1])]?.bullets[Number(match[2])] ?? "";
  match = /^education\.(\d+)$/.exec(path);
  if (match) return Object.values(generated.education[Number(match[1])] ?? {}).filter(Boolean).join(" ");
  match = /^projects\.(\d+)\.bullets\.(\d+)$/.exec(path);
  if (match) return resumeProjects(generated)[Number(match[1])]?.bullets[Number(match[2])] ?? "";
  match = /^additionalInformation\.(\d+)$/.exec(path);
  return match ? generated.additionalInformation[Number(match[1])] ?? "" : "";
}

export function validateClaimSources(
  generated: GeneratedResume,
  source: CanonicalSourceRecord,
  claims: ModelClaimSource[],
  correctionRequest: string | null = null,
): boolean {
  const catalog = new Map(sourceFactCatalog(source, correctionRequest).map((fact) => [fact.id, fact]));
  const byPath = new Map(claims.map((claim) => [claim.claimPath, claim.sourceFactIds]));
  return generatedClaimPaths(generated).every((path) => {
    const ids = byPath.get(path);
    if (!ids?.length || ids.length > 8 || ids.some((id) => !catalog.has(id))) return false;
    if (path.startsWith("experience.")) {
      const roleIndex = Number(path.split(".")[1]);
      if (!ids.some((id) => catalog.get(id)?.roleIndex === roleIndex)) return false;
    }
    // A project bullet cites that project, never only another one or a job.
    if (path.startsWith("projects.")) {
      const projectIndex = Number(path.split(".")[1]);
      if (!ids.some((id) => catalog.get(id)?.projectIndex === projectIndex)) return false;
    }
    const citedValues = ids.map((id) => catalog.get(id)?.value ?? "");
    return claimSupported(generatedClaimText(generated, path), citedValues);
  });
}

function evidenceIdsForClaim(path: string, generated: GeneratedResume, catalog: SourceFact[]): string[] {
  const claim = generatedClaimText(generated, path);
  const roleMatch = /^experience\.(\d+)\./.exec(path);
  const projectMatch = /^projects\.(\d+)\./.exec(path);
  const eligible = roleMatch
    ? catalog.filter((fact) => fact.roleIndex === Number(roleMatch[1]) || fact.roleIndex === undefined)
    : projectMatch
      ? catalog.filter((fact) => fact.projectIndex === Number(projectMatch[1]))
      : catalog;
  const direct = eligible.filter((fact) => claimSupported(claim, [fact.value])
    || (path.startsWith("skills.") && competencyMatches(claim, fact.value)));
  if (direct.length) return direct.slice(0, 8).map((fact) => fact.id);
  const combined: SourceFact[] = [];
  for (const fact of eligible) {
    combined.push(fact);
    if (claimSupported(claim, combined.map((item) => item.value))) break;
  }
  return combined.slice(-8).map((fact) => fact.id);
}

export function groundingAuditFromSource(
  generated: GeneratedResume,
  source: CanonicalSourceRecord,
  claims: ModelClaimSource[],
  repaired: boolean,
  correctionRequest: string | null = null,
): ResumeGroundingAudit {
  const catalog = sourceFactCatalog(source, correctionRequest);
  if (!repaired && validateClaimSources(generated, source, claims, correctionRequest)) {
    return { version: 1, repaired: false, claims };
  }
  const safeClaims = generatedClaimPaths(generated).map((claimPath) => {
    return { claimPath, sourceFactIds: evidenceIdsForClaim(claimPath, generated, catalog) };
  });
  return { version: 1, repaired: true, claims: safeClaims };
}

function actionVerbScore(bullets: string[]): number {
  const verbs = /^(diagnos|repair|install|maintain|manage|lead|direct|coordinate|inspect|service|troubleshoot|perform|complete|operate|fabricate|weld|build|replace|restore|execute|support)/i;
  if (!bullets.length) return 0;
  return Math.round(10 * bullets.filter((bullet) => verbs.test(bullet.trim())).length / bullets.length);
}

export function scoreResume(
  generated: GeneratedResume | null,
  source: CanonicalSourceRecord,
  unsupportedNumberCount = 0,
): ResumeQualityScore {
  if (!generated) {
    const readiness = Math.min(100, 15
      + (source.contact.fullName ? 10 : 0)
      + (source.targetTitle ? 10 : 0)
      + Math.min(30, (source.roles.length + source.projects.length) * 10)
      + (source.certifications.length ? 10 : 0)
      + (source.technicalSkills.length + source.tools.length + source.equipmentSystems.length ? 15 : 0));
    return {
      total: readiness,
      label: readiness >= 80 ? "Ready to review" : readiness >= 55 ? "Getting stronger" : "Needs work",
      dimensions: { completeness: readiness, workHistory: readiness, bulletStrength: 0, tradeRelevance: readiness, atsReadability: 100, chronologyIntegrity: readiness, contactInformation: readiness, credentials: readiness, truthfulness: 100 },
      issues: source.roles.length || source.projects.length ? [] : ["Add at least one job, training role or project with what you did."],
    };
  }
  // The draft already passed its own checks, so the score uses the floor and never tells a customer that reviewed wording is unsupported.
  const issues = validateResumeAgainstSource(generated, source, unsupportedNumberCount, false, { wordingReviewed: true });
  const bullets = [...generated.experience, ...resumeProjects(generated)].flatMap((role) => role.bullets);
  const missingJobs = issues.filter((issue) => issue.code === "missing_job" || issue.code === "thin_work_history").length;
  const dateIssues = issues.filter((issue) => issue.code === "changed_job_dates").length;
  const credentialIssues = issues.filter((issue) => issue.code === "missing_credential").length;
  const dutyIssues = issues.filter((issue) => issue.code === "missing_source_duties").length;
  const truthIssues = unsupportedNumberCount + issues.filter((issue) => issue.code === "changed_job_identity").length;
  const dimensions = {
    completeness: Math.max(0, 100 - missingJobs * 40 - credentialIssues * 15),
    workHistory: Math.max(0, 100 - missingJobs * 50 - dutyIssues * 20),
    bulletStrength: Math.min(100, actionVerbScore(bullets) * 10),
    tradeRelevance: Math.min(100, 55 + Math.min(45, (source.tools.length + source.equipmentSystems.length + source.technicalSkills.length) * 3)),
    atsReadability: 100,
    chronologyIntegrity: Math.max(0, 100 - dateIssues * 35),
    contactInformation: [generated.basics.fullName, generated.basics.email, generated.basics.phone, generated.basics.location].filter(Boolean).length * 25,
    credentials: Math.max(0, 100 - credentialIssues * 30),
    truthfulness: truthIssues ? 0 : 100,
  };
  let total = Math.round(Object.values(dimensions).reduce((sum, value) => sum + value, 0) / Object.keys(dimensions).length);
  if (missingJobs || truthIssues) total = Math.min(total, 59);
  return {
    total,
    label: total >= 80 ? "Ready to review" : total >= 55 ? "Getting stronger" : "Needs work",
    dimensions,
    issues: Array.from(new Set([
      ...issues.map((issue) => issue.message),
      ...roleDateOverlapAdvisories(generated.experience),
    ])).slice(0, 8),
  };
}

function roleLabel(role: ResumeExperience): string {
  return role.employer?.trim() || role.jobTitle.trim() || "One job";
}

/**
 * Overlapping job dates are shown to the customer to confirm, never changed and never
 * scored down: holding two jobs at once is common in the trades.
 */
export function roleDateOverlapAdvisories(experience: ResumeExperience[]): string[] {
  return overlappingRoleDates(experience).map(({ first, second }) =>
    `The dates for ${roleLabel(experience[first])} and ${roleLabel(experience[second])} overlap. `
    + "If you worked both jobs at the same time, no change is needed. Otherwise, correct the dates in your intake.");
}

export function editorialSelection(
  stored: StoredGeneratedResume,
  jobIndex: number,
  bulletIndex: number,
): EditorialSelection["choice"] {
  return stored.editorial?.selections?.find((item) => item.jobIndex === jobIndex && item.bulletIndex === bulletIndex)?.choice
    ?? "suggestion";
}

export function editorialSuggestion(
  stored: StoredGeneratedResume,
  jobIndex: number,
  bulletIndex: number,
  fallback: string,
): string {
  return stored.editorial?.selections?.find((item) => item.jobIndex === jobIndex && item.bulletIndex === bulletIndex)?.suggestion
    ?? fallback;
}

export function withEditorialSelection(
  stored: StoredGeneratedResume,
  selection: EditorialSelection,
): StoredGeneratedResume {
  const current = stored.editorial?.selections ?? [];
  return {
    ...stored,
    editorial: {
      selections: [
        ...current.filter((item) => item.jobIndex !== selection.jobIndex || item.bulletIndex !== selection.bulletIndex),
        { ...selection, provenance: "user_edit" },
      ],
    },
  };
}
