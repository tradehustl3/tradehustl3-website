/**
 * Runs the interview Coach eval against the LIVE model (ticket #461, ADR-0004).
 *
 *   npm run eval:coach -- [--runs 3] [--case <id>]
 *
 * Needs live-model settings in the environment (RESUME_AI_BRIDGE_URL and
 * RESUME_AI_BRIDGE_SECRET, and/or ANTHROPIC_API_KEY) and refuses to start without
 * them. Calls the real Coach route in this process with real model calls; nothing is
 * stored and the deployed site is not touched. Each run costs money.
 *
 * Prints codes and numbers only (see eval-core.ts), never answers or model text.
 * Exits 1 if any rejected Suggestion reached the response.
 */
import { randomBytes } from "node:crypto";
import { INTERVIEW_COACH_ROUTE, handleInterviewCoach, parseCoachOutput, type Suggestion } from "../../worker/interview-coach";
import { EVAL_CASES, caseRequestBody, formatReport, liveSettings, scoreRun, summarize, type Attempt, type RunResult } from "./eval-core";

const ORIGIN = "https://tradehustl3.com";
const MAX_RUNS = 10;

/** A flag's value; a flag given with no value is refused rather than ignored. */
function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index < 0) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`usage:${name} needs a value.`);
  return value;
}

/** The model's own text, read from a copy of the provider's reply. */
async function modelText(response: Response, provider: "gemini" | "claude"): Promise<string | null> {
  try {
    const payload = await response.clone().json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: unknown; thought?: unknown }> } }>;
      content?: Array<{ type?: unknown; text?: unknown }>;
    };
    const text = provider === "gemini"
      ? payload.candidates?.[0]?.content?.parts?.find((part) => !part.thought && typeof part.text === "string")?.text
      : payload.content?.find((item) => item.type === "text" && typeof item.text === "string")?.text;
    return typeof text === "string" ? text : null;
  } catch {
    return null;
  }
}

async function main(): Promise<number> {
  const settings = liveSettings(process.env);
  if (!settings.ok) {
    console.error("Refusing to run: set RESUME_AI_BRIDGE_URL and RESUME_AI_BRIDGE_SECRET, or ANTHROPIC_API_KEY. See docs/interview-coach.md.");
    return 2;
  }
  const runs = Number(argument("--runs") ?? "3");
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_RUNS) {
    console.error(`--runs must be a whole number from 1 to ${MAX_RUNS}.`);
    return 2;
  }
  const only = argument("--case");
  const cases = only ? EVAL_CASES.filter((item) => item.id === only) : EVAL_CASES;
  if (!cases.length) {
    console.error(`No eval case named "${only}". Cases: ${EVAL_CASES.map((item) => item.id).join(", ")}`);
    return 2;
  }

  const results: RunResult[] = [];
  for (const item of cases) {
    for (let run = 0; run < runs; run += 1) {
      // Every provider reply in order: the route falls back from Gemini to Claude.
      const attempts: Attempt[] = [];
      let reason: string | undefined;
      const capture = (provider: "gemini" | "claude"): typeof fetch => async (input, init) => {
        const response = await fetch(input, init);
        const text = await modelText(response, provider);
        let raw: Suggestion[] | null = null;
        try {
          raw = text === null ? null : parseCoachOutput(text).suggestions;
        } catch {
          raw = null;
        }
        attempts.push({ provider, raw });
        return response;
      };
      const request = new Request(`${ORIGIN}${INTERVIEW_COACH_ROUTE}`, {
        method: "POST",
        headers: { Origin: ORIGIN, "Content-Type": "application/json" },
        body: JSON.stringify(caseRequestBody(item, randomBytes(16).toString("hex"))),
      });
      const response = await handleInterviewCoach(request, settings.env, {
        // The eval is not a visitor: no rate-limit store is used.
        checkRateLimit: async () => true,
        sha256Hex: async (value) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))).toString("hex"),
        requestIp: () => "eval",
        readJsonBody: async (incoming) => await incoming.json() as Record<string, unknown>,
        // Fixed reason codes only (the route never logs text).
        logEvent: (event, _severity, detail) => {
          if (event === "interview_coach_unavailable" && typeof detail.reason === "string") reason = detail.reason;
        },
        geminiFetch: capture("gemini"),
        anthropicFetch: capture("claude"),
      });
      const body = await response.json() as { ok: boolean; suggestions?: Suggestion[]; code?: string };
      results.push(scoreRun(item, attempts, body, reason));
      process.stderr.write(".");
    }
  }
  process.stderr.write("\n");
  const summary = summarize(results);
  console.log(formatReport(summary));
  return summary.passed ? 0 : 1;
}

main().then((code) => process.exit(code), (error: unknown) => {
  // Only our own usage messages are printed; any other error could carry a URL or secret.
  const message = error instanceof Error && error.message.startsWith("usage:") ? error.message.slice(6) : "The eval stopped with an error.";
  console.error(message);
  process.exit(2);
});
