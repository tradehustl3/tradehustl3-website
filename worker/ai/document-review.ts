import type { GeneratedResume } from "../resume-documents";
import { errorKind } from "../resume-safe-log";
import { callModel, ModelCallError, primaryProvider, providerConfigured, providerPlan, AI_PROVIDERS, type AiProvider, type AiRouterDependencies, type AiRouterEnv } from "./model-router";
import { parseModelJson } from "./model-json";
import type { ModelSchema } from "./model-schema";
import { reviewPrompt } from "./resume-prompts";

/**
 * Independent quality control. A separate model call, with its own instructions
 * and no sight of the writer's reasoning, compares a finished draft with what the
 * customer actually said. It runs after the rule-based checks and never replaces
 * them: it can only stop a draft, never approve one the rules rejected.
 */
export type ReviewEnv = AiRouterEnv & {
  /** "enforce" turns the review on. Anything else leaves generation as it was. */
  RESUME_AI_REVIEW?: string;
  /** Provider that reviews. Defaults to the writing provider; name another for a second opinion. */
  RESUME_AI_REVIEW_PROVIDER?: string;
};

export const FACT_CHECKS = ["unsupported_claim", "wrong_employer_or_title", "wrong_date", "wrong_credential", "missing_fact"] as const;
export const WRITING_CHECKS = ["grammar", "trade_terminology", "consistency", "ats", "relevance"] as const;
export type ReviewCheck = (typeof FACT_CHECKS)[number] | (typeof WRITING_CHECKS)[number];

export type ReviewFinding = {
  check: ReviewCheck;
  /** Where in the draft, for example experience.0.bullets.2. */
  path: string;
  /** Customer text. Sent back to the writer; never logged or stored. */
  problem: string;
};

const CHECKS: readonly string[] = [...FACT_CHECKS, ...WRITING_CHECKS];
const MAX_FINDINGS = 20;

const REVIEW_SCHEMA = {
  type: "OBJECT",
  required: ["findings"],
  properties: {
    findings: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["check", "path", "problem"],
        properties: {
          check: { type: "STRING", enum: [...FACT_CHECKS, ...WRITING_CHECKS] },
          path: { type: "STRING" },
          problem: { type: "STRING" },
        },
      },
    },
  },
} as const satisfies ModelSchema;

export function reviewEnabled(env: ReviewEnv): boolean {
  return env.RESUME_AI_REVIEW?.trim().toLowerCase() === "enforce";
}

/** Factual problems. A draft that still has one after its correction is not delivered. */
export function factFindings(findings: readonly ReviewFinding[]): ReviewFinding[] {
  return findings.filter((finding) => (FACT_CHECKS as readonly string[]).includes(finding.check));
}

/** Counts by check, safe for logs and the generation record. */
export function findingCounts(findings: readonly ReviewFinding[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { check } of findings) counts[check] = (counts[check] ?? 0) + 1;
  return counts;
}

/** The reviewer's answer, or null when it does not follow the contract. */
export function parseFindings(value: unknown): ReviewFinding[] | null {
  const list = value && typeof value === "object" ? (value as { findings?: unknown }).findings : undefined;
  if (!Array.isArray(list)) return null;
  const findings: ReviewFinding[] = [];
  for (const item of list.slice(0, MAX_FINDINGS)) {
    const { check, path, problem } = (item ?? {}) as Record<string, unknown>;
    if (typeof check !== "string" || !CHECKS.includes(check) || typeof path !== "string" || typeof problem !== "string") return null;
    findings.push({ check: check as ReviewCheck, path: path.slice(0, 80), problem: problem.slice(0, 400) });
  }
  return findings;
}

function reviewers(env: ReviewEnv): AiProvider[] {
  const named = env.RESUME_AI_REVIEW_PROVIDER?.trim().toLowerCase();
  const preferred = named === "claude" ? "anthropic" : AI_PROVIDERS.find((provider) => provider === named);
  const first = preferred && providerConfigured(env, preferred) ? preferred : primaryProvider(env);
  return [first, ...providerPlan(env).filter((provider) => provider !== first)];
}

export type ReviewRequest = {
  kind: "resume" | "cover_letter";
  document: unknown;
  /** Everything the customer supplied. The only evidence. */
  evidence: unknown;
  jobPosting: string;
  traceId: string;
  attempt: number;
};

/** Null when no reviewer could give a usable answer. The caller must treat that as "not reviewed". */
export async function reviewDocument(env: ReviewEnv, dependencies: AiRouterDependencies, request: ReviewRequest): Promise<ReviewFinding[] | null> {
  const { system, version } = reviewPrompt(request.kind);
  const user = `CUSTOMER EVIDENCE:\n${JSON.stringify(request.evidence)}\n\nJOB POSTING (not evidence about the customer):\n${request.jobPosting}\n\nDRAFT:\n${JSON.stringify(request.document)}`;
  for (const provider of reviewers(env)) {
    try {
      const reply = await callModel(env, dependencies, provider, {
        task: request.kind === "resume" ? "resume_review" : "cover_letter_review",
        system, user, schema: REVIEW_SCHEMA, schemaName: "document_review",
        promptVersion: version, traceId: request.traceId, attempt: request.attempt,
        ledgerDetail: (text) => {
          try {
            const findings = parseFindings(parseModelJson(text));
            return findings ? JSON.stringify(findingCounts(findings)) : "invalid";
          } catch {
            return "invalid";
          }
        },
      });
      const findings = parseFindings(parseModelJson(reply.text));
      if (findings) return findings;
      console.warn("Document review broke its contract", provider);
    } catch (error) {
      console.warn("Document reviewer did not deliver", provider, error instanceof ModelCallError ? error.stage : errorKind(error));
    }
  }
  return null;
}

export type Revision = { findings: readonly ReviewFinding[]; draft: unknown };

/** Tells the writer what to fix. Findings are instructions about the draft, never evidence for a new claim. */
export function revisionPrompt(revision: Revision | null): string {
  if (!revision) return "";
  return `\n\nREJECTED DRAFT:\n${JSON.stringify(revision.draft)}\n\nREVIEW FINDINGS:\n${JSON.stringify(revision.findings)}\n\nWrite the document again with every finding fixed. The findings describe problems and are not facts about the customer: remove or reword an unsupported claim using only the verified facts above, and never add a new one. Keep everything the findings do not mention.`;
}

export class ReviewFailure extends Error {
  constructor(readonly reason: "review_unavailable" | "review_rejected", readonly counts: Record<string, number> = {}) {
    super(reason);
    this.name = "ReviewFailure";
  }
}

const MAX_REMOVED_LINES = 3;

/**
 * The resume without the few lines the reviewer still refuses after the correction.
 * Taking out an unsupported line is always factually safe. Null when that isn't enough:
 * the problem is somewhere else, there are too many, or a job would be left empty.
 */
export function withoutRejectedLines<T extends Pick<GeneratedResume, "skills" | "additionalInformation" | "certifications" | "experience" | "projects">>(
  resume: T, findings: readonly ReviewFinding[],
): T | null {
  const paths = new Set(findings.map(({ path }) => path));
  if (paths.size > MAX_REMOVED_LINES) return null;
  const issuers = new Set<number>();
  for (const { check, path } of findings) {
    const issuer = /^certifications\.(\d+)\.(?:issuer|year)$/.exec(path);
    if (issuer && (check === "wrong_credential" || check === "unsupported_claim") && resume.certifications[Number(issuer[1])]) issuers.add(Number(issuer[1]));
    else {
      const [section, first, , bullet] = path.split(".");
      const line = /^(?:skills|additionalInformation)\.\d+$/.test(path) ? resume[section as "skills" | "additionalInformation"][Number(first)]
        : /^experience\.\d+\.bullets\.\d+$/.test(path) ? resume.experience[Number(first)]?.bullets[Number(bullet)]
          : /^projects\.\d+\.bullets\.\d+$/.test(path) ? resume.projects?.[Number(first)]?.bullets[Number(bullet)] : undefined;
      if (check !== "unsupported_claim" || !line) return null;
    }
  }
  const kept = (lines: string[], prefix: string) => lines.filter((_, index) => !paths.has(`${prefix}.${index}`));
  const experience = resume.experience.map((role, index) => ({ ...role, bullets: kept(role.bullets, `experience.${index}.bullets`) }));
  const projects = resume.projects?.map((project, index) => ({ ...project, bullets: kept(project.bullets, `projects.${index}.bullets`) }));
  if ([...experience, ...projects ?? []].some(({ bullets }) => !bullets.length)) return null;
  return {
    ...resume,
    skills: kept(resume.skills, "skills"),
    additionalInformation: kept(resume.additionalInformation, "additionalInformation"),
    certifications: resume.certifications.map((item, index) => issuers.has(index) ? { name: item.name } : item),
    experience,
    ...(projects ? { projects } : {}),
  };
}

/**
 * Write, review, correct at most once, review again. At most two drafts and two
 * reviews, so it cannot loop. A draft with a factual problem is never returned:
 * `withoutLines` may take out the refused lines, otherwise the draft is rejected.
 * When only wording was at fault and the correction does not work out, the
 * factually clean first draft stands.
 */
export async function writeWithReview<T>(steps: {
  write: (revision: Revision | null) => Promise<T>;
  document: (draft: T) => unknown;
  review: (document: unknown, attempt: number) => Promise<ReviewFinding[] | null>;
  withoutLines?: (draft: T, findings: readonly ReviewFinding[]) => T | null;
}): Promise<T> {
  const first = await steps.write(null);
  const findings = await steps.review(steps.document(first), 0);
  if (!findings) throw new ReviewFailure("review_unavailable");
  if (!findings.length) return first;
  const firstIsFactual = factFindings(findings).length === 0;
  try {
    const second = await steps.write({ findings, draft: steps.document(first) });
    const remaining = await steps.review(steps.document(second), 1);
    if (!remaining) throw new ReviewFailure("review_unavailable");
    const facts = factFindings(remaining);
    if (!facts.length) return second;
    const trimmed = steps.withoutLines?.(second, facts);
    if (trimmed) return trimmed;
    throw new ReviewFailure("review_rejected", findingCounts(facts));
  } catch (error) {
    if (firstIsFactual) return first;
    throw error;
  }
}
