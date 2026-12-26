import { DATE_RANGE_SOURCE, normalizeDateSeparators } from "./resume-dates";
import { STATE_CODES } from "./resume-location";
export type ResumeSourceSection =
  | "header"
  | "summary"
  | "credentials"
  | "skills"
  | "experience"
  | "education"
  | "training"
  | "additional"
  | "unclassified";

export type ClassifiedResumeLine = {
  lineNumber: number;
  value: string;
  section: ResumeSourceSection;
  kind: "heading" | "role_header" | "education" | "credential" | "skill" | "summary" | "unclassified";
  activeSection: ResumeSourceSection;
};

export type ResumeSectionClassification = {
  lines: ClassifiedResumeLine[];
  sections: Record<ResumeSourceSection, ClassifiedResumeLine[]>;
  credentialEntities: string[];
  skillEntities: string[];
};

const DATE_RANGE_RE = new RegExp(DATE_RANGE_SOURCE, "i");

const HEADING_RULES: Array<[RegExp, ResumeSourceSection]> = [
  [/^(?:professional\s+summary|summary|profile|professional\s+profile|career\s+summary|objective)$/i, "summary"],
  [/^(?:certifications?(?:\s*(?:&|and)\s*licenses?)?|licenses?|credentials)$/i, "credentials"],
  [/^(?:core\s+skills|technical\s+skills(?:\s*(?:&|and)\s*tools?)?|skills(?:\s*(?:&|and)\s*tools?)?|tools|software(?:\s*\/\s*cmms|\s*(?:&|and)\s*cmms)?|cmms)$/i, "skills"],
  [/^(?:professional\s+experience|work\s+experience|employment\s+history|work\s+history|experience)$/i, "experience"],
  [/^(?:education(?:\s*(?:&|and)\s*(?:technical\s+)?training)?|technical\s+education|education\s*&\s*training)$/i, "education"],
  [/^(?:safety\s+training|training|professional\s+training)$/i, "training"],
  [/^(?:additional\s+information|additional\s+details)$/i, "additional"],
];

const TITLE_SIGNAL_RE = /\b(?:technician|supervisor|manager|mechanic|engineer|specialist|foreperson|foreman|lead|director|electrician|plumber|carpenter|welder|installer|operator|maintenance|hvac|refrigeration)\b/i;
const INSTITUTION_RE = /\b(?:university|college|technical\s+school|trade\s+school|high\s+school|institute|academy)\b/i;
const EDUCATION_CREDENTIAL_RE = /\b(?:diploma|associate(?:'s)?(?:\s+degree)?|bachelor(?:'s)?(?:\s+degree)?|master(?:'s)?(?:\s+degree)?|degree|certificate|certification|program)\b/i;
const CREDENTIAL_SIGNAL_RE = /\b(?:epa\s*(?:section\s*)?608(?:\s+universal)?|osha\s*(?:10|30)|nccer|journeyman|master\s+(?:electrician|plumber)|certification|certificate|license)\b/i;
const CREDENTIAL_NARRATIVE_RE = /\b(?:professional|experience|experienced|years?|performed|managed|maintained|responsible|skilled|proficient|specializing|expertise|with\s+experience)\b/i;
const PROMPT_LIKE_RE = /\b(?:ignore|disregard)\b.{0,120}\b(?:instructions?|prompt|invent|fabricate|pretend)\b|\b(?:invent|fabricate)\b.{0,80}\b(?:license|certification|credential|employer|job|date)\b/i;
const CREDENTIAL_SEPARATOR_RE = /\s*(?:\||•|▪|◦|●|;)\s*|\s+\/\s+/;

function cleanLine(value: string): string {
  return value.replace(/[\t ]+/g, " ").replace(/^\s*[•▪◦●*-]\s*/, "").trim();
}

export function normalizeResumeValue(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/&/g, " and ")
    .replace(/\bpreventative\b/g, "preventive")
    .replace(/\ba\s*\/\s*c\b/g, "air conditioning")
    .replace(/[^a-z0-9+#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function headingSection(value: string): ResumeSourceSection | null {
  const cleaned = cleanLine(value).replace(/:$/, "").trim();
  for (const [pattern, section] of HEADING_RULES) {
    if (pattern.test(cleaned)) return section;
  }
  return null;
}

function wordCount(value: string): number {
  return normalizeResumeValue(value).split(" ").filter(Boolean).length;
}

function splitCredentialLine(value: string): string[] {
  return cleanLine(value)
    .split(CREDENTIAL_SEPARATOR_RE)
    .map((part) => cleanLine(part))
    .filter(Boolean);
}

/** Wording for a credential the customer doesn't hold yet. */
export const CREDENTIAL_IN_PROGRESS_RE = /\b(?:working toward|working towards|working on|pursuing|studying for|preparing for|enrolled in|in progress|plan(?:ning)? to|will (?:earn|take|complete|sit)|expected|pending|seeking|scheduled|currently taking|in pursuit of|eligible for|not yet|in training for)\b/i;
const NO_CREDENTIAL_RE = /^(?:no|none|not|nothing|n\s*\/?\s*a|nil|nope)\b/i;

/**
 * A line the customer put in their own credentials list that names a credential they
 * hold. No list of known programs applies: trades have far more than one could name
 * (AWS D1.1, CDL Class A, backflow tester, CMRT).
 */
export function isListedCredential(value: string): boolean {
  const cleaned = cleanLine(value);
  return hasCredentialShape(cleaned) && !NO_CREDENTIAL_RE.test(cleaned) && !CREDENTIAL_IN_PROGRESS_RE.test(cleaned)
    && !/\b(?:i|my|me)\b/i.test(cleaned);
}

/** A credential recognizable in any text, from a short list of known programs and words. */
export function isCredentialEntity(value: string): boolean {
  const cleaned = cleanLine(value);
  return hasCredentialShape(cleaned) && (/^hvac excellence$/i.test(cleaned) || CREDENTIAL_SIGNAL_RE.test(cleaned));
}

function hasCredentialShape(cleaned: string): boolean {
  if (!cleaned || headingSection(cleaned) || PROMPT_LIKE_RE.test(cleaned)) return false;
  if (splitCredentialLine(cleaned).length > 1) return false;
  if (wordCount(cleaned) > 12) return false;
  if (/[.!?]$/.test(cleaned) && wordCount(cleaned) > 7) return false;
  if (CREDENTIAL_NARRATIVE_RE.test(cleaned)) return false;
  return true;
}

function credentialEntitiesInLine(value: string): string[] {
  return splitCredentialLine(value).filter((part) => isCredentialEntity(part));
}

// Industry credentials that stay credentials even when listed under Education.
const INDUSTRY_CREDENTIAL_RE = /\b(?:epa\s*(?:section\s*)?608|osha\s*(?:10|30)|nccer|journeyman|master\s+(?:electrician|plumber)|licen[cs]e[ds]?)\b/i;

export function credentialCanonicalName(value: string): string {
  const cleaned = cleanLine(value);
  if (/\bepa\s*(?:section\s*)?608\b/i.test(cleaned)) {
    return /\buniversal\b/i.test(cleaned) ? "EPA 608 Universal Certification" : "EPA 608 Certification";
  }
  const osha = cleaned.match(/\bosha\s*(10|30)\b/i);
  if (osha) return `OSHA ${osha[1]}`;
  if (/\bhvac\s+technical\s+certificat(?:e|ion)\b/i.test(cleaned)) return "HVAC Technical Certificate";
  return cleaned.replace(/[.;:,]+$/, "").trim();
}

/** One identity per credential: "EPA 608 Universal" and "EPA 608 Universal Certification" share a key. */
export function credentialKey(value: string): string {
  return normalizeResumeValue(credentialCanonicalName(value))
    .replace(/\b(?:certification|certificate|certified|card)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function dedupeCredentials(values: string[]): string[] {
  const seen = new Map<string, string>();
  for (const value of values.map((item) => credentialCanonicalName(item)).filter(Boolean)) {
    const key = credentialKey(value);
    if (key && !seen.has(key)) seen.set(key, value);
  }
  return Array.from(seen.values());
}

function isEducationLine(value: string, activeSection: ResumeSourceSection): boolean {
  const cleaned = cleanLine(value);
  if (!cleaned || DATE_RANGE_RE.test(normalizeDateSeparators(cleaned))) return false;
  if (activeSection === "education") return INSTITUTION_RE.test(cleaned) || EDUCATION_CREDENTIAL_RE.test(cleaned) || /^[A-Za-z .'-]+,\s*[A-Z]{2}$/.test(cleaned);
  return INSTITUTION_RE.test(cleaned) && EDUCATION_CREDENTIAL_RE.test(cleaned);
}

function splitSkillLine(value: string): string[] {
  const cleaned = cleanLine(value).replace(/^[^:]{1,36}:\s*/, "");
  return cleaned
    .split(/\s*[|•▪◦●;]\s*|\s{2,}|,(?=\s*[A-Za-z])/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2 && item.length <= 80);
}

const CONTACT_FRAGMENT_RE = new RegExp(
  `[^\\s@]+@[^\\s@]+\\.[^\\s@]+|(?:\\+?1[\\s.-]?)?\\(?\\d{3}\\)?[\\s.-]?\\d{3}[\\s.-]?\\d{4}\\b|\\b[A-Z][A-Za-z.'-]*(?: [A-Z][A-Za-z.'-]*)*,\\s*(?:${STATE_CODES})\\b(?!\\s*[A-Za-z])|https?:\\/\\/|www\\.`,
);

// A header/contact row such as "Title | Trade | City, ST | phone | email" is
// pipe-separated like a skill row but carries identity, not skills.
function hasContactFragment(value: string): boolean {
  return CONTACT_FRAGMENT_RE.test(value);
}

function looksLikeSkillLine(value: string, activeSection: ResumeSourceSection): boolean {
  const cleaned = cleanLine(value);
  if (!cleaned || credentialEntitiesInLine(cleaned).length > 0 || DATE_RANGE_RE.test(normalizeDateSeparators(cleaned))) return false;
  if (hasContactFragment(cleaned)) return false;
  const parts = splitSkillLine(cleaned);
  if (activeSection === "skills") return parts.length >= 1 && !/[.!?]$/.test(cleaned);
  return parts.length >= 3 && !/[.!?]$/.test(cleaned) && wordCount(cleaned) <= 24;
}

function skillKey(value: string): string {
  let key = normalizeResumeValue(value)
    .replace(/^core\s+/, "")
    .replace(/^technical\s+/, "");
  if (/^(?:pm|preventive maintenance|preventive maintenance programs?)$/.test(key)) key = "preventive maintenance";
  if (/^(?:hvac diagnostics?|hvac troubleshooting)$/.test(key)) key = "hvac diagnostics";
  if (/^(?:heat pumps?|heat pump systems?)$/.test(key)) key = "heat pumps";
  if (/^(?:air conditioners?|air conditioning systems?|ac systems?)$/.test(key)) key = "air conditioning";
  if (/^(?:work orders?|work order management)$/.test(key)) key = "work order management";
  return key;
}

/** One phrase whose commas belong to it: "Bearing, chain, and gearbox replacement", "MIG: flat, vertical", "Units (gas, electric)", "480 V, three-phase". */
const SKILL_PHRASE_RE = /,\s*(?:and|or)\s|:\s|\([^)]*,[^)]*\)|\d\s*(?:v|volts?|a|amps?|hp|kw|psi|tons?),\s/i;

/** Skills written for the finished resume. A phrase stays whole; a plain comma list is still split. */
export function dedupeFinishedSkills(values: string[]): string[] {
  return dedupeSkillTerms(values, (value) => SKILL_PHRASE_RE.test(value) && !/[|•▪◦●;]/.test(value) ? [cleanLine(value)] : splitSkillLine(value));
}

export function dedupeSkillTerms(values: string[], split = splitSkillLine): string[] {
  const byKey = new Map<string, string>();
  for (const raw of values) {
    for (const part of split(raw)) {
      if (hasContactFragment(part) || /^[+()\d\s.-]{7,}$/.test(part)) continue;
      const key = skillKey(part);
      if (!key || key.length < 2) continue;
      if (!byKey.has(key)) byKey.set(key, cleanLine(part));
    }
  }
  return Array.from(byKey.values());
}

function roleHeaderIndexes(lines: string[]): Set<number> {
  const indexes = new Set<number>();
  for (let index = 0; index < lines.length; index += 1) {
    if (!DATE_RANGE_RE.test(normalizeDateSeparators(cleanLine(lines[index])))) continue;
    indexes.add(index);
    let captured = 0;
    for (let cursor = index - 1; cursor >= 0 && captured < 3; cursor -= 1) {
      const previous = cleanLine(lines[cursor]);
      if (!previous) continue;
      if (headingSection(previous) || DATE_RANGE_RE.test(normalizeDateSeparators(previous)) || /[.!?]$/.test(previous)) break;
      indexes.add(cursor);
      captured += 1;
      if (TITLE_SIGNAL_RE.test(previous)) continue;
      if (/[|—–]/.test(previous)) break;
    }
  }
  return indexes;
}

function emptySections(): Record<ResumeSourceSection, ClassifiedResumeLine[]> {
  return {
    header: [],
    summary: [],
    credentials: [],
    skills: [],
    experience: [],
    education: [],
    training: [],
    additional: [],
    unclassified: [],
  };
}

export function classifyResumeSections(source: string): ResumeSectionClassification {
  const rawLines = source.replace(/\r\n?/g, "\n").split("\n");
  const headerIndexes = roleHeaderIndexes(rawLines);
  const classified: ClassifiedResumeLine[] = [];
  const sections = emptySections();
  const credentials: string[] = [];
  const skillValues: string[] = [];
  let activeSection: ResumeSourceSection = "header";

  for (let index = 0; index < rawLines.length; index += 1) {
    const value = cleanLine(rawLines[index]);
    if (!value) continue;

    const heading = headingSection(value);
    if (heading) {
      activeSection = heading;
      const item: ClassifiedResumeLine = {
        lineNumber: index + 1,
        value,
        section: heading,
        kind: "heading",
        activeSection: heading,
      };
      classified.push(item);
      sections[heading].push(item);
      continue;
    }

    const credentialParts = credentialEntitiesInLine(value);
    let kind: ClassifiedResumeLine["kind"] = "unclassified";
    let section: ResumeSourceSection = "unclassified";

    // Exact precedence: role header > education > credential > skill > summary > unclassified.
    if (headerIndexes.has(index)) {
      kind = "role_header";
      section = "experience";
    } else if (isEducationLine(value, activeSection)) {
      kind = "education";
      section = "education";
    } else if (credentialParts.length > 0) {
      kind = "credential";
      section = "credentials";
    } else if (looksLikeSkillLine(value, activeSection)) {
      kind = "skill";
      section = "skills";
    } else if (activeSection === "summary" || (activeSection === "header" && /[.!?]$/.test(value))) {
      kind = "summary";
      section = "summary";
    } else if (activeSection !== "header") {
      section = activeSection;
      kind = activeSection === "experience" ? "unclassified" : activeSection === "additional" ? "unclassified" : "summary";
    }

    const item: ClassifiedResumeLine = {
      lineNumber: index + 1,
      value,
      section,
      kind,
      activeSection,
    };
    classified.push(item);
    sections[section].push(item);

    // Split combined credential rows before canonicalization. This prevents a
    // row such as "EPA 608 | OSHA 10 | HVAC Technical Certificate" from being
    // collapsed into the first credential only.
    // An education line (degree, diploma, school certificate program) is education,
    // not a certification, unless it names a recognized industry credential.
    for (const credential of credentialParts) {
      if (kind === "education" && !INDUSTRY_CREDENTIAL_RE.test(credential)) continue;
      credentials.push(credentialCanonicalName(credential));
    }
    if (kind === "skill") skillValues.push(...splitSkillLine(value));
  }

  return {
    lines: classified,
    sections,
    credentialEntities: dedupeCredentials(credentials),
    skillEntities: dedupeSkillTerms(skillValues),
  };
}

export function isRoleIdentityLike(value: string, identities: string[]): boolean {
  const candidate = normalizeResumeValue(value);
  if (!candidate) return false;
  return identities.some((identity) => {
    const key = normalizeResumeValue(identity);
    return Boolean(key && (candidate === key || candidate === `${key} present`));
  });
}

export function semanticDedupe(values: string[], threshold = 0.82): string[] {
  const kept: string[] = [];
  const tokens = (value: string) => new Set(normalizeResumeValue(value).split(" ").filter((word) => word.length > 2));
  const similarity = (left: string, right: string) => {
    const a = tokens(left);
    const b = tokens(right);
    if (!a.size || !b.size) return normalizeResumeValue(left) === normalizeResumeValue(right) ? 1 : 0;
    let shared = 0;
    for (const token of a) if (b.has(token)) shared += 1;
    return shared / Math.max(a.size, b.size);
  };
  for (const value of values.map(cleanLine).filter(Boolean)) {
    if (kept.some((current) => similarity(current, value) >= threshold)) continue;
    kept.push(value);
  }
  return kept;
}
