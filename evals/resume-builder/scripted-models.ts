/**
 * Scripted stand-ins for every provider. Used by the free price estimate and by
 * tests, so the whole pipeline runs without a paid call. The draft repeats the
 * customer's own answers; it says nothing about real model quality.
 */
import type { AiProvider } from "../../worker/ai/model-router";
import type { BenchmarkProfile } from "./profiles";

/** Rough visible plus thinking tokens per reply. Assumptions, used for estimates only. */
const OUTPUT_TOKENS = { draft: 4_000, review: 1_500, letter: 1_200, judge: 1_500 };
type Kind = keyof typeof OUTPUT_TOKENS;

function lines(value: unknown): string[] {
  return String(value ?? "").split("\n").map((line) => line.trim()).filter(Boolean).map((line) => line[0].toUpperCase() + line.slice(1));
}

export function scriptedDraft({ intake, title }: BenchmarkProfile): Record<string, unknown> {
  const contact = intake.contact as Record<string, string>;
  const career = intake.career as Record<string, string>;
  const [credential, institution, ...rest] = String(intake.education).split(/,\s*/);
  return {
    basics: { fullName: contact.fullName, targetTitle: title, location: contact.cityState, phone: contact.phone, email: contact.email },
    summary: `Hands-on trade worker with experience as ${(intake.experience as Array<Record<string, string>>)[0].jobTitle}.`,
    skills: career.skillsAndTools.split(/,\s*(?![^(]*\))/),
    certifications: lines(career.licensesAndCertifications).map((name) => ({ name })),
    experience: (intake.experience as Array<Record<string, unknown>>).map((role) => ({
      jobTitle: role.jobTitle, employer: role.employer, location: role.location, startDate: role.startDate,
      endDate: role.current ? "Present" : role.endDate, bullets: lines(String(role.responsibilities).replace(/ my own /g, " ")),
    })),
    education: [{ credential, institution: /^\d/.test(institution) ? "" : institution, location: "", year: rest.at(-1)?.match(/^\d{4}$/)?.[0] ?? "" }],
    additionalInformation: [],
    claimSources: [],
  };
}

function kindOf(body: string): Kind {
  if (body.includes("You grade a finished resume")) return "judge";
  if (body.includes("independent quality reviewer")) return "review";
  return body.includes("VERIFIED_RESUME") ? "letter" : "draft";
}

export type Replies = Partial<Record<Kind, (profile: BenchmarkProfile) => unknown>>;

export function scriptedFetch(profiles: readonly BenchmarkProfile[], overrides: Replies = {}): typeof fetch {
  const replies: Required<Replies> = {
    draft: scriptedDraft,
    review: () => ({ findings: [] }),
    letter: (profile) => ({ paragraphs: [`I am applying for the ${profile.title} position.`, "My resume lists the work I have done and the tools I use.", "I would welcome the chance to talk about the job."] }),
    judge: () => ({ unsupportedClaims: [], accuracy: 5, terminology: 5, writing: 5, coverLetter: 5 }),
    ...overrides,
  };
  return (async (input, init) => {
    const body = String(init?.body);
    const kind = kindOf(body);
    const profile = profiles.find(({ intake }) => {
      const [role] = intake.experience as Array<{ employer: string }>;
      return body.includes(role.employer);
    });
    if (!profile) throw new Error("No scripted profile matches this request.");
    const text = JSON.stringify(replies[kind](profile));
    const inputTokens = Math.ceil(body.length / 4), outputTokens = OUTPUT_TOKENS[kind];
    const url = String(input);
    const provider: AiProvider = url.includes("anthropic.com") ? "anthropic" : url.includes("openai.com") ? "openai" : "gemini";
    return Response.json(provider === "anthropic"
      ? { stop_reason: "end_turn", content: [{ type: "text", text }], usage: { input_tokens: inputTokens, output_tokens: outputTokens } }
      : provider === "openai"
        ? { status: "completed", output: [{ type: "message", content: [{ type: "output_text", text }] }], usage: { input_tokens: inputTokens, output_tokens: outputTokens } }
        : { candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: inputTokens, candidatesTokenCount: outputTokens } });
  }) as typeof fetch;
}
