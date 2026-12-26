import type { GeneratedResume, ResumeCertification, ResumeEducation } from "./resume-documents";
import {
  assessIntakeSubstance,
  canonicalSourceRecord,
  credentialTokens,
  groundedCompetencies,
  scoreResume,
  validateResumeAgainstSource,
  normalized as normalizedName,
  projectsFromSource,
} from "./resume-quality";
import {
  dedupeFinishedSkills,
  isCredentialEntity,
  isListedCredential,
  isRoleIdentityLike,
  normalizeResumeValue,
  semanticDedupe,
} from "./resume-section-classifier";
import { isPlaceholderLine, withoutPlaceholder } from "./resume-placeholders";
import { resumeProjects } from "./resume-projects";

export type CriticalResumeGateResult = {
  ready: boolean;
  score: number;
  issues: string[];
  resume: GeneratedResume;
};

export type PostStructureIssueCode =
  | "credential_prose"
  | "credential_in_additional"
  | "duplicate_skill"
  | "duplicate_role_bullet"
  | "role_header_in_bullet"
  | "duplicate_summary_sentence"
  | "raw_intake_language";

export type PostStructureIssue = {
  code: PostStructureIssueCode;
  message: string;
  roleIndex?: number;
};

function clean(value: string | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function normalize(value: string): string {
  return normalizeResumeValue(clean(value));
}

function sourceEducationItem(value: string): ResumeEducation | null {
  const raw = clean(value);
  if (!raw) return null;

  // Preserve the customer's own wording. A separator is only used to split
  // credential from institution; no school, degree, year, or location is invented.
  const parts = raw.split(/\s+(?:—|–|\|| at )\s+/i).map(clean).filter(Boolean);
  if (parts.length >= 2) {
    return { credential: parts[0], institution: parts.slice(1).join(" — ") };
  }
  return { credential: raw, institution: "" };
}

function wordSet(value: string): Set<string> {
  return new Set(normalize(value).split(" ").filter(Boolean));
}

function sameEducationFacts(sourceEducation: string, candidate: string): boolean {
  const sourceKey = normalize(sourceEducation);
  const candidateKey = normalize(candidate);
  if (!sourceKey) return true;
  if (!candidateKey) return false;
  if (candidateKey.includes(sourceKey) || sourceKey.includes(candidateKey)) return true;

  const sourceWords = wordSet(sourceKey);
  const candidateWords = wordSet(candidateKey);
  if (!sourceWords.size || !candidateWords.size) return false;
  return [...sourceWords].every((word) => candidateWords.has(word))
    && [...candidateWords].every((word) => sourceWords.has(word));
}

function hasSourceEducation(generated: GeneratedResume, sourceEducation: string): boolean {
  return generated.education.some((item) => sameEducationFacts(
    sourceEducation,
    [item.credential, item.institution, item.location, item.year].filter(Boolean).join(" "),
  ));
}

/** True when everything `name` claims is in `listed`, in any order: "Class A CDL" for "CDL Class A license". */
function restatesCredential(name: string, listed: string): boolean {
  const words = (value: string) => credentialTokens(value.replace(/\bten\b/gi, "10").replace(/\bthirty\b/gi, "30"));
  const claimed = words(name);
  const given = new Set(words(listed));
  return claimed.length > 0 && claimed.every((word) => given.has(word));
}

function sameCredential(left: string, right: string): boolean {
  const a = normalize(left);
  const b = normalize(right);
  return Boolean(a && b && (a.includes(b) || b.includes(a) || restatesCredential(left, right) || restatesCredential(right, left)));
}

function expectedCredentialNames(intake: unknown, title: string): string[] {
  const source = canonicalSourceRecord(intake, title);
  const values = [
    ...[...source.certifications, ...source.licenses].filter((item) => isCredentialEntity(item) || isListedCredential(item)),
    // Safety answers mix training topics with credentials, so only a recognizable one counts.
    ...source.safety.filter(isCredentialEntity),
  ];
  const result: string[] = [];
  for (const value of values) {
    if (!result.some((current) => sameCredential(current, value))) result.push(value);
  }
  return result;
}

function splitSummarySentences(value: string): string[] {
  return clean(value)
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map(clean)
    .filter(Boolean);
}

function dedupeCertifications(values: ResumeCertification[]): ResumeCertification[] {
  const kept: ResumeCertification[] = [];
  for (const item of values) {
    const name = clean(item.name);
    if (!name || kept.some((current) => sameCredential(current.name, name))) continue;
    kept.push({ ...item, name });
  }
  return kept;
}

function roleIdentities(role: GeneratedResume["experience"][number]): string[] {
  return [
    role.jobTitle,
    role.employer ?? "",
    role.location ?? "",
    role.startDate ?? "",
    role.endDate ?? "",
  ].filter(Boolean);
}

// Customers are expected to answer the intake in everyday language. That language
// is evidence, not finished resume copy. The model may preserve the fact, but the
// final resume must not leak obvious first-person/chat phrasing back to the customer.
function hasRawIntakeLanguage(value: string): boolean {
  const candidate = clean(value);
  if (!candidate) return false;
  return /\b(?:i|i'm|i’ve|i've|ive|my|me|we|we're|our|yea|yeah|yep|nah)\b/i.test(candidate)
    || /\bi\s+was\s+responsibilit(?:y|ies)\s+for\b/i.test(candidate)
    || /\b(?:gotta|gonna|wanna)\b/i.test(candidate);
}

export function validatePostStructure(generated: GeneratedResume): PostStructureIssue[] {
  const issues: PostStructureIssue[] = [];

  if (generated.certifications.some((item) => !isCredentialEntity(item.name) && !isListedCredential(item.name))) {
    issues.push({ code: "credential_prose", message: "Certification section contains narrative text instead of a credential entity." });
  }
  if (generated.additionalInformation.some((item) => isCredentialEntity(item))) {
    issues.push({ code: "credential_in_additional", message: "A verified credential is stranded in Additional Information." });
  }

  if (dedupeFinishedSkills(generated.skills).length !== generated.skills.length) {
    issues.push({ code: "duplicate_skill", message: "Core Skills contains duplicate or equivalent skills." });
  }

  const summarySentences = splitSummarySentences(generated.summary);
  if (semanticDedupe(summarySentences, 0.86).length !== summarySentences.length) {
    issues.push({ code: "duplicate_summary_sentence", message: "Professional Summary repeats the same supported point." });
  }
  if (hasRawIntakeLanguage(generated.summary)) {
    issues.push({ code: "raw_intake_language", message: "Professional Summary contains raw conversational customer wording." });
  }

  generated.experience.forEach((role, roleIndex) => {
    const identities = roleIdentities(role);
    if (role.bullets.some((bullet) => isRoleIdentityLike(bullet, identities))) {
      issues.push({ code: "role_header_in_bullet", roleIndex, message: `Work experience role ${roleIndex + 1} repeats its header as a bullet.` });
    }
    if (semanticDedupe(role.bullets, 0.84).length !== role.bullets.length) {
      issues.push({ code: "duplicate_role_bullet", roleIndex, message: `Work experience role ${roleIndex + 1} contains duplicate responsibilities.` });
    }
    if (role.bullets.some(hasRawIntakeLanguage)) {
      issues.push({ code: "raw_intake_language", roleIndex, message: `Work experience role ${roleIndex + 1} contains raw conversational customer wording.` });
    }
  });

  if (generated.additionalInformation.some(hasRawIntakeLanguage)) {
    issues.push({ code: "raw_intake_language", message: "Additional Information contains raw conversational customer wording." });
  }

  return issues;
}

/**
 * Deterministic post-structure repair. This never invents content. It only
 * removes contamination/duplicates and moves source-verified credentials into
 * the credential section before the final source-grounding gate runs.
 */
export function hardenResumeStructure(
  generated: GeneratedResume,
  intake: unknown,
  title: string,
): GeneratedResume {
  const source = canonicalSourceRecord(intake, title);
  const expectedCredentials = expectedCredentialNames(intake, title);
  const certifications = dedupeCertifications(generated.certifications
    .filter((item) => isCredentialEntity(item.name)
      || (isListedCredential(item.name) && expectedCredentials.some((expected) => restatesCredential(item.name, expected)))));

  for (const expected of expectedCredentials) {
    if (!certifications.some((item) => sameCredential(item.name, expected))) {
      certifications.push({ name: expected });
    }
  }

  const experience = generated.experience.map((role) => {
    const identities = roleIdentities(role);
    return {
      ...role,
      bullets: semanticDedupe(
        role.bullets.map(clean).filter((bullet) => bullet && !isRoleIdentityLike(bullet, identities)),
        0.84,
      ),
    };
  });

  const projects = generated.projects?.map((project) => ({
    ...project,
    bullets: semanticDedupe(project.bullets.map(clean).filter(Boolean), 0.84),
  }));

  const summary = semanticDedupe(splitSummarySentences(generated.summary), 0.86).join(" ");
  // Filter only: this pass also runs after customer corrections, so it never adds skills.
  const skills = groundedCompetencies(dedupeFinishedSkills(generated.skills), source, "", false).slice(0, 24);
  const additionalInformation = semanticDedupe(
    generated.additionalInformation.map(clean).filter((item) => item && !isCredentialEntity(item)),
    0.88,
  );

  return {
    ...generated,
    summary,
    skills,
    certifications,
    experience,
    additionalInformation,
    ...(projects ? { projects } : {}),
  };
}

// The fallback summary used when nothing else is supported. On its own it is not a resume.
const BARE_SUMMARY = /^skilled trades professional with verified work experience\.?$/i;

/**
 * The finished resume must be worth showing and selling: a real name, and either real work
 * history or training plus at least two real skills. This checks the hardened output, so it
 * holds even when every unsupported line was removed after the intake check passed.
 */
export function thinResumeIssues(generated: GeneratedResume): string[] {
  const issues: string[] = [];
  if (!withoutPlaceholder(generated.basics.fullName)) {
    issues.push("Add your full name so it can go at the top of the resume.");
  }
  const hasWork = generated.experience.some((role) => withoutPlaceholder(role.jobTitle) && role.bullets.some((bullet) => !isPlaceholderLine(bullet)));
  const skills = generated.skills.filter((skill) => !isPlaceholderLine(skill)).length;
  const hasProject = resumeProjects(generated).some((project) => project.bullets.some((bullet) => !isPlaceholderLine(bullet)));
  const hasFoundation = hasProject || generated.education.length + generated.certifications.length + generated.additionalInformation.length > 0;
  if (!hasWork && !(hasFoundation && skills >= 2)) {
    issues.push("Add at least one job, apprenticeship or hands-on training, with real duties, tools or skills, so there is enough to build the resume.");
  }
  if (!clean(generated.summary) || BARE_SUMMARY.test(clean(generated.summary))) {
    if (!hasWork) issues.push("Add real work, training or skill details so the summary can describe you.");
  }
  return issues;
}

function missingCriticalFacts(generated: GeneratedResume, intake: unknown, title: string): string[] {
  const source = canonicalSourceRecord(intake, title);
  const issues: string[] = [];

  if (source.education && !hasSourceEducation(generated, source.education)) {
    issues.push("Verified education or training from the intake is missing from the resume.");
  }

  const contactPairs: Array<[string, string | undefined]> = [
    [source.contact.fullName, generated.basics.fullName],
    [source.contact.email, generated.basics.email],
    [source.contact.phone, generated.basics.phone],
    [source.contact.location, generated.basics.location],
  ];
  if (contactPairs.some(([expected, actual]) => expected && !clean(actual))) {
    issues.push("Verified contact information from the intake is missing from the resume.");
  }

  if (source.roles.length && generated.experience.length < source.roles.length) {
    issues.push("Verified work history from the intake is missing from the resume.");
  }

  if (source.projects.some((project) => !resumeProjects(generated).some((item) => normalizedName(item.name) === normalizedName(project.name)))) {
    issues.push("A project from the intake is missing from the resume.");
  }

  return issues;
}

export function hardenResumeCriticalFacts(
  generated: GeneratedResume,
  intake: unknown,
  title: string,
): GeneratedResume {
  const source = canonicalSourceRecord(intake, title);
  let hardened = hardenResumeStructure(generated, intake, title);
  hardened = {
    ...hardened,
    basics: {
      ...hardened.basics,
      // A placeholder the model echoed back ("YOUR NAME") is never a name.
      fullName: source.contact.fullName || withoutPlaceholder(hardened.basics.fullName),
      targetTitle: source.targetTitle || withoutPlaceholder(hardened.basics.targetTitle).replace(/\s*\bresume$/i, ""),
      email: source.contact.email || undefined,
      phone: source.contact.phone || undefined,
      location: source.contact.location || undefined,
    },
  };

  // Placeholder lines never print, wherever the model put them.
  hardened = {
    ...hardened,
    summary: isPlaceholderLine(hardened.summary) ? "" : hardened.summary,
    skills: hardened.skills.filter((skill) => !isPlaceholderLine(skill)),
    additionalInformation: hardened.additionalInformation.filter((item) => !isPlaceholderLine(item)),
    experience: hardened.experience.flatMap((role) => {
      const jobTitle = withoutPlaceholder(role.jobTitle);
      const bullets = role.bullets.filter((bullet) => !isPlaceholderLine(bullet));
      return jobTitle && bullets.length ? [{ ...role, jobTitle, employer: withoutPlaceholder(role.employer) || undefined, bullets }] : [];
    }),
  };

  if (source.education) {
    const education = sourceEducationItem(source.education);
    if (education && !hasSourceEducation(hardened, source.education)) {
      hardened = { ...hardened, education: [education] };
    }
  }

  // The draft already passed its own checks, so this uses the floor (ADR-0006).
  // Projects are the customer's own: names, places, dates and lines come from the
  // intake, and a project the model left out or invented is put right here.
  if (source.projects.length || hardened.projects !== undefined) {
    hardened = { ...hardened, projects: projectsFromSource(hardened, source, { wordingReviewed: true }).map((project) => ({
      ...project,
      bullets: project.bullets.filter((bullet) => !isPlaceholderLine(bullet)),
    })) };
  }

  return hardened;
}

export function evaluateCriticalResumeGate(
  generated: GeneratedResume,
  intake: unknown,
  title: string,
): CriticalResumeGateResult {
  const source = canonicalSourceRecord(intake, title);
  const intakeSubstance = assessIntakeSubstance(intake, title);
  const hardened = hardenResumeCriticalFacts(generated, intake, title);
  const deterministicIssues = validateResumeAgainstSource(hardened, source)
    .map((issue) => issue.message);
  const criticalIssues = [...missingCriticalFacts(hardened, intake, title), ...thinResumeIssues(hardened)];
  const postStructureIssues = validatePostStructure(hardened).map((issue) => issue.message);
  const score = scoreResume(hardened, source);
  const issues = Array.from(new Set([
    ...intakeSubstance.missing,
    ...deterministicIssues,
    ...criticalIssues,
    ...postStructureIssues,
    ...score.issues,
  ]));

  return {
    ready: intakeSubstance.ready
      && criticalIssues.length === 0
      && postStructureIssues.length === 0,
    score: score.total,
    issues,
    resume: hardened,
  };
}