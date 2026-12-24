/**
 * Template placeholder text ("YOUR NAME", "(XXX) XXX-XXXX", "Company Name") is not a
 * customer fact. A blank resume template that is uploaded, typed or echoed back by the
 * model must never count as evidence or reach a preview a customer can pay for.
 *
 * Fail closed: when a value is placeholder text it is treated as missing.
 */

const PLACEHOLDER_VALUE_PATTERNS: RegExp[] = [
  // Name
  /^\[?\s*(?:your|full|first(?:\s+and)?\s+last|applicant|candidate)\s+name\s*\]?$/i,
  /^\[?\s*name\s*(?:here)?\s*\]?$/i,
  // "John Doe" is left out on purpose: a real customer can have that name.
  /^first\s+(?:name\s+)?last(?:\s+name)?$/i,
  // Location
  /^\[?\s*(?:your\s+)?city\s*,?\s*(?:state|st)(?:\s+zip(?:\s+code)?)?\s*\]?$/i,
  /^\[?\s*your\s+(?:city|location|address)\b.*\]?$/i,
  // Phone: letters standing in for digits.
  /^\(?\s*x{3}\s*\)?[\s.-]*x{3}[\s.-]*x{4}$/i,
  /^\[?\s*(?:your\s+)?phone(?:\s+number)?\s*\]?$/i,
  // Email
  /^(?:your|my)[._-]?(?:name|email)@/i,
  /^(?:name|email|you)@(?:email|domain|company)\.com$/i,
  /^\[?\s*(?:your\s+)?email(?:\s+address)?\s*\]?$/i,
  // Work history and section filler
  /^\[?\s*(?:job|position)\s+title\s*\]?$/i,
  /^\[?\s*(?:company|employer|organization|school|institution)\s+name\s*\]?$/i,
  /^\[?\s*(?:month|mm)\s*[/ ]?\s*(?:year|yyyy)\s*(?:[-–—]\s*(?:month|mm)\s*[/ ]?\s*(?:year|yyyy)|[-–—]\s*present)?\s*\]?$/i,
  /^\[[^\]]*\]$/,
];

// Instruction lines that blank templates carry in place of facts.
const PLACEHOLDER_LINE_PATTERNS: RegExp[] = [
  /\blorem ipsum\b/i,
  /^(?:please\s+)?(?:describe|list|write|enter|insert|add|type|include|summarize)\b.*\bhere\b/i,
  /\b(?:your|the)\s+(?:responsibilities|accomplishments|skills|experience)\s+(?:go|goes)\s+here\b/i,
  /^\s*(?:your\s+)?(?:job\s+title|company\s+name)\s*[,|·•-]/i,
];

// Section headings carry no facts; a template is mostly headings.
const SECTION_HEADING = /^(?:professional\s+|career\s+|work\s+|relevant\s+)?(?:summary|profile|objective|experience|work\s+history|employment(?:\s+history)?|skills?|technical\s+skills|core\s+competencies|education(?:\s+(?:and|&)\s+training)?|training|certifications?(?:\s+(?:and|&)\s+licenses?)?|licenses?|references?(?:\s+available\s+upon\s+request)?|contact(?:\s+information)?|additional\s+information)\s*:?$/i;

/** True for a bare section heading such as "WORK EXPERIENCE" or "Skills:". */
export function isSectionHeading(line: string): boolean {
  return SECTION_HEADING.test(clean(line));
}

/** Uploaded text with placeholder lines and bare headings removed: what is left is the customer's facts. */
export function factLines(text: string): string[] {
  return stripPlaceholderLines(text).split(/\r?\n/).map(clean).filter((line) => line && !isSectionHeading(line));
}

function clean(value: string | undefined | null): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

/** True when a whole value (a name, a phone, an email, a job title) is template placeholder text. */
export function isPlaceholderValue(value: string | undefined | null): boolean {
  const cleaned = clean(value);
  if (!cleaned) return false;
  return PLACEHOLDER_VALUE_PATTERNS.some((pattern) => pattern.test(cleaned));
}

/** The value, or "" when it is placeholder text. */
export function withoutPlaceholder(value: string | undefined | null): string {
  const cleaned = clean(value);
  return isPlaceholderValue(cleaned) ? "" : cleaned;
}

function placeholderSegment(segment: string): boolean {
  return isPlaceholderValue(segment) || PLACEHOLDER_LINE_PATTERNS.some((pattern) => pattern.test(segment));
}

/** True when a line is placeholder text: a whole placeholder value, an instruction, or only placeholder segments. */
export function isPlaceholderLine(line: string): boolean {
  const cleaned = clean(line);
  if (!cleaned) return false;
  if (placeholderSegment(cleaned)) return true;
  const segments = cleaned.split(/\s*[|•·]\s*/).map(clean).filter(Boolean);
  return segments.length > 1 && segments.every(placeholderSegment);
}

/**
 * Uploaded resume text with placeholder lines removed. Real lines are kept exactly,
 * so evidence checks still see the customer's own words.
 */
export function stripPlaceholderLines(text: string): string {
  if (!text) return "";
  return text
    .split(/\r?\n/)
    .filter((line) => !isPlaceholderLine(line))
    .join("\n")
    .trim();
}
