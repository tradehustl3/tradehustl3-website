import assert from "node:assert/strict";
import test from "node:test";
import { Budget, runPackage, type Candidate } from "../evals/resume-builder/benchmark-core";
import { PROFILES } from "../evals/resume-builder/profiles";
import { scriptedDraft, scriptedFetch } from "../evals/resume-builder/scripted-models";

// TEST-ONLY. Fictional customer, scripted replies, no provider is called.
const keys = { ANTHROPIC_API_KEY: "test", OPENAI_API_KEY: "test" };
const welder = PROFILES.find(({ id }) => id === "welder")!;
const candidates: Candidate[] = [{ provider: "anthropic", model: "claude-sonnet-5-6" }, { provider: "openai", model: "gpt-6.2-sol" }];

/** The first `bad` drafts carry a year the customer never gave. */
function draftsWithInventedNumber(bad: number) {
  const seen = { drafts: 0 };
  const send = scriptedFetch(PROFILES, {
    draft: (profile) => {
      seen.drafts += 1;
      const draft = scriptedDraft(profile);
      const [education] = draft.education as Array<Record<string, string>>;
      return seen.drafts > bad ? draft : { ...draft, education: [{ ...education, year: "1987" }] };
    },
  });
  return { send, seen };
}

for (const candidate of candidates) {
  test(`${candidate.provider}: a draft with an invented number gets one stricter attempt`, async () => {
    const { send, seen } = draftsWithInventedNumber(1);
    const result = await runPackage(keys, candidate, welder, 0, new Budget(5e6), send);
    assert.equal(result.failure, null);
    assert.equal(seen.drafts, 2);
    assert.doesNotMatch(JSON.stringify(result.resume), /1987/);
  });

  test(`${candidate.provider}: a number invented twice is still refused, with no third attempt`, async () => {
    const { send, seen } = draftsWithInventedNumber(9);
    const result = await runPackage(keys, candidate, welder, 0, new Budget(5e6), send);
    assert.equal(result.completed, false);
    assert.equal(result.failure, "resume:UNSUPPORTED_NUMERIC_CLAIM");
    assert.equal(seen.drafts, 2);
  });
}
