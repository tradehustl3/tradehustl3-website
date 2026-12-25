import assert from "node:assert/strict";
import test from "node:test";
import { parseFindings, reviewDocument, ReviewFailure, writeWithReview, type ReviewFinding, type Revision } from "../worker/ai/document-review";

const fact: ReviewFinding = { check: "unsupported_claim", path: "summary", problem: "TEST-ONLY problem" };
const wording: ReviewFinding = { check: "grammar", path: "summary", problem: "TEST-ONLY typo" };

async function run(reviews: Array<ReviewFinding[] | null>, secondWriteFails = false) {
  const revisions: Array<Revision | null> = [];
  let reviewed = 0;
  const result = writeWithReview({
    write: async (revision) => {
      revisions.push(revision);
      if (revisions.length === 2 && secondWriteFails) throw new Error("writer down");
      return `draft-${revisions.length}`;
    },
    document: (draft) => draft,
    review: async () => reviews[reviewed++],
  });
  const outcome = await result.catch((error: unknown) => error);
  return { outcome, writes: revisions.length, reviewed, revisions };
}

test("a clean draft is delivered after one review", async () => {
  const { outcome, writes, reviewed } = await run([[]]);
  assert.deepEqual([outcome, writes, reviewed], ["draft-1", 1, 1]);
});

test("a rejected draft gets one correction that names the findings", async () => {
  const { outcome, revisions } = await run([[fact], []]);
  assert.equal(outcome, "draft-2");
  assert.deepEqual(revisions[1], { findings: [fact], draft: "draft-1" });
});

test("a draft that still has a factual problem is never delivered, and nothing loops", async () => {
  const { outcome, writes, reviewed } = await run([[fact], [fact]]);
  assert.ok(outcome instanceof ReviewFailure);
  assert.equal(outcome.reason, "review_rejected");
  assert.deepEqual(outcome.counts, { unsupported_claim: 1 });
  assert.deepEqual([writes, reviewed], [2, 2]);
});

test("a correction that adds a false claim is dropped for the factually clean first draft", async () => {
  assert.equal((await run([[wording], [fact]])).outcome, "draft-1");
  assert.equal((await run([[wording]], true)).outcome, "draft-1");
});

test("a failed correction never releases a draft with a factual problem", async () => {
  assert.ok((await run([[fact]], true)).outcome instanceof Error);
  assert.ok((await run([[fact], null])).outcome instanceof ReviewFailure);
});

test("no review means no delivery", async () => {
  const { outcome } = await run([null]);
  assert.ok(outcome instanceof ReviewFailure && outcome.reason === "review_unavailable");
});

test("a reply outside the contract is not a pass", () => {
  assert.equal(parseFindings({}), null);
  assert.equal(parseFindings({ findings: [{ check: "looks_fine", path: "", problem: "" }] }), null);
  assert.deepEqual(parseFindings({ findings: [] }), []);
});

test("the named reviewer runs first and an outage moves to the next provider", async () => {
  const called: string[] = [];
  const findings = await reviewDocument(
    { RESUME_AI_PROVIDER: "anthropic", RESUME_AI_REVIEW_PROVIDER: "openai", ANTHROPIC_API_KEY: "test", OPENAI_API_KEY: "test" },
    {
      openaiFetch: (async () => { called.push("openai"); return new Response("", { status: 503 }); }) as typeof fetch,
      anthropicFetch: (async () => { called.push("anthropic"); return Response.json({ stop_reason: "end_turn", content: [{ type: "text", text: '{"findings":[]}' }], usage: { input_tokens: 1, output_tokens: 1 } }); }) as typeof fetch,
    },
    { kind: "resume", document: {}, evidence: {}, jobPosting: "", traceId: "t", attempt: 0 },
  );
  assert.deepEqual(findings, []);
  assert.deepEqual(called, ["openai", "anthropic"]);
});
