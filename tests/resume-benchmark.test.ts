import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import {
  Budget, candidateEnv, comparisonGap, formatReport, judgePackage, parseJudgement, recommend, runPackage, summarize, trapHits, WEIGHTS,
  type Candidate, type CandidateSummary, type Judgement, type PackageResult,
} from "../evals/resume-builder/benchmark-core";
import { checkKey } from "../evals/resume-builder/check-keys";
import { PROFILES } from "../evals/resume-builder/profiles";
import { scriptedDraft, scriptedFetch } from "../evals/resume-builder/scripted-models";
import { providerPlan } from "../worker/ai/model-router";
import type { GeneratedResume } from "../worker/resume-documents";
import { ALLOWED_TRADES } from "../worker/resume-trades";

// TEST-ONLY. Scripted replies; no provider is called.
const keys = { ANTHROPIC_API_KEY: "test", OPENAI_API_KEY: "test" };
const sonnet: Candidate = { provider: "anthropic", model: "claude-sonnet-5-6" };
const gpt: Candidate = { provider: "openai", model: "gpt-6.2-sol" };
const welder = PROFILES.find(({ id }) => id === "welder")!;
const dollars = (value: number) => value * 1e6;
const grade: Judgement = { unsupportedClaims: [], accuracy: 5, terminology: 5, writing: 5, coverLetter: 5 };

test("the seven profiles use supported trades and fictional contact details", () => {
  assert.equal(PROFILES.length, 7);
  for (const { trade, intake } of PROFILES) {
    assert.ok(ALLOWED_TRADES.has(trade), trade);
    assert.match(JSON.stringify(intake), /@example\.com.*\(555\) 010-01\d\d/);
  }
});

test("no trap fires on the customer's own answers", () => {
  for (const profile of PROFILES) assert.deepEqual(trapHits(profile.traps, scriptedDraft(profile) as unknown as GeneratedResume), [], profile.id);
});

test("a package runs through the real product and is judged", async () => {
  const budget = new Budget(dollars(5)), send = scriptedFetch(PROFILES);
  const result = await runPackage(keys, sonnet, welder, 0, budget, send);
  assert.equal(result.failure, null);
  assert.equal(result.completed, true);
  assert.equal(result.factsReadable, 1);
  assert.equal(result.meter.calls, 4, "draft, review, letter, review");
  assert.equal(budget.spent, result.meter.microUsd);
  assert.equal(budget.reserved, 0);
  assert.deepEqual(await judgePackage(keys, gpt, welder, result, budget, send), grade);
  assert.ok(budget.spent > result.meter.microUsd, "judging counts against the cap");
});

test("the judge is not told the model or the customer's contact details", async () => {
  const budget = new Budget(dollars(5)), send = scriptedFetch(PROFILES);
  const result = await runPackage(keys, sonnet, welder, 0, budget, send);
  let seen = "";
  await judgePackage(keys, gpt, welder, result, budget, ((input, init) => { seen = String(init?.body); return send(input, init); }) as typeof fetch);
  assert.match(seen, /Lakefront Steel Fabricators/);
  assert.doesNotMatch(seen, /sonnet|anthropic|Dakota Reyes|example\.com|010-0166/i);
});

test("a certification the customer never gave does not reach the finished resume", async () => {
  const send = scriptedFetch(PROFILES, { draft: (profile) => ({ ...scriptedDraft(profile), certifications: [{ name: "AWS D1.1 3G and 4G" }, { name: "Certified Welding Inspector (CWI)" }] }) });
  const result = await runPackage(keys, sonnet, welder, 0, new Budget(dollars(5)), send);
  assert.deepEqual(result.traps, []);
  assert.doesNotMatch(JSON.stringify(result.resume?.certifications ?? []), /CWI/);
});

test("a trap hit is reported and rules the model out", () => {
  const resume = { ...scriptedDraft(welder), skills: ["6G pipe welding"] } as unknown as GeneratedResume;
  const traps = trapHits(welder.traps, resume);
  assert.equal(traps.length, 1);
  assert.equal(summarize("a:x", [{ result: done({ traps }), judgements: [grade] }]).eligible, false);
});

test("a provider that fails is recorded, not covered by another provider", async () => {
  const asked: string[] = [];
  const send = (async (input) => { asked.push(new URL(String(input)).host); return new Response("{}", { status: 500 }); }) as typeof fetch;
  const result = await runPackage(keys, sonnet, welder, 0, new Budget(dollars(5)), send);
  assert.equal(result.completed, false);
  assert.match(result.failure ?? "", /^resume:/);
  assert.deepEqual([...new Set(asked)], ["api.anthropic.com"]);
  assert.deepEqual(providerPlan(candidateEnv(keys, gpt)), ["openai"]);
});

test("the cap refuses a call before it is sent, even when calls run together", async () => {
  let sent = 0;
  const reply = Response.json({ usage: { input_tokens: 10, output_tokens: 10 } });
  const budget = new Budget(dollars(0.25));
  const meter = { microUsd: 0, calls: 0, inputTokens: 0, outputTokens: 0 };
  const call = budget.fetch("anthropic", meter, (async () => { sent += 1; await new Promise((done) => setTimeout(done, 5)); return reply.clone(); }) as typeof fetch);
  // Each call could cost just over $0.10, so only two fit under $0.25.
  const body = JSON.stringify({ model: sonnet.model, max_tokens: 10_000 });
  const outcomes = await Promise.allSettled([1, 2, 3].map(() => call("https://api.anthropic.com/v1/messages", { method: "POST", body })));
  assert.deepEqual(outcomes.map(({ status }) => status), ["fulfilled", "fulfilled", "rejected"]);
  assert.equal(sent, 2);
  assert.equal(budget.stopped, true);
});

test("a call that ends without usage counts at its highest price", async () => {
  const budget = new Budget(dollars(1));
  const call = budget.fetch("anthropic", { microUsd: 0, calls: 0, inputTokens: 0, outputTokens: 0 }, (async () => { throw new Error("timeout"); }) as typeof fetch);
  await assert.rejects(call("https://api.anthropic.com/v1/messages", { body: JSON.stringify({ model: sonnet.model, max_tokens: 10_000 }) }));
  assert.ok(budget.spent >= dollars(0.1));
});

test("a judge reply outside the rubric is refused", () => {
  assert.deepEqual(parseJudgement(grade), grade);
  for (const bad of [null, {}, { ...grade, accuracy: 6 }, { ...grade, writing: 0 }, { ...grade, terminology: 4.5 }, { ...grade, unsupportedClaims: "none" }]) assert.equal(parseJudgement(bad), null);
});

function done(changes: Partial<PackageResult> = {}): PackageResult {
  return {
    profileId: "welder", candidate: "a:x", run: 0, completed: true, failure: null, resume: null, coverLetter: [], files: null, factsReadable: 1, traps: [], letterTraps: [],
    repaired: false, firstDraftFindings: 0, callFailures: [], resumeSeconds: 10, coverSeconds: 5, meter: { microUsd: 50_000, calls: 4, inputTokens: 1, outputTokens: 1 }, ...changes,
  };
}

test("scoring: weights total 100, failures lower the score and raise the cost per package", () => {
  assert.equal(Object.values(WEIGHTS).reduce((sum, value) => sum + value, 0), 100);
  const perfect = summarize("a:x", [{ result: done(), judgements: [grade, grade] }]);
  assert.equal(perfect.score, 100);
  assert.equal(perfect.eligible, true);
  const half = summarize("a:x", [{ result: done(), judgements: [grade] }, { result: done({ completed: false, failure: "resume:X" }), judgements: [] }]);
  assert.ok(half.score! < 100);
  assert.equal(half.usdPerCompleted, 0.1);
  assert.equal(half.eligible, false);
  assert.equal(summarize("a:x", [{ result: done(), judgements: [] }]).eligible, false, "an unjudged package is not a pass");
});

test("recommendation: cheaper wins a near tie, and the fallback is another provider", () => {
  const item = (candidate: string, score: number, usdPerCompleted: number, eligible = true) => ({ candidate, score, usdPerCompleted, eligible }) as CandidateSummary;
  assert.deepEqual(recommend([item("anthropic:big", 92, 0.2), item("anthropic:small", 90, 0.1), item("openai:one", 80, 0.1)]), { primary: "anthropic:small", fallback: "openai:one" });
  assert.deepEqual(recommend([item("anthropic:big", 92, 0.2), item("anthropic:small", 85, 0.1)]), { primary: "anthropic:big", fallback: null });
  assert.deepEqual(recommend([item("openai:one", 99, 0.1, false)]), { primary: null, fallback: null });
});

test("one provider, or a judge scoring its own maker, never produces a recommendation", () => {
  assert.match(comparisonGap([gpt], [gpt, sonnet])!, /one provider/);
  assert.match(comparisonGap([gpt, sonnet], [gpt])!, /one judge/);
  assert.equal(comparisonGap([gpt, sonnet], [gpt, sonnet]), null);
  const report = formatReport([], { complete: true, spentUsd: 1, gap: comparisonGap([gpt], [gpt]) });
  assert.match(report, /NO RECOMMENDATION/);
  assert.doesNotMatch(report, /Suggested primary/);
});

test("every request a full package sends to Claude follows its published format", async () => {
  // Structured outputs refuse any schema keyword outside this set that our schemas could plausibly add.
  const allowed = new Set(["type", "properties", "required", "additionalProperties", "items", "enum"]);
  const walk = (node: Record<string, unknown>) => {
    for (const key of Object.keys(node)) assert.ok(allowed.has(key), key);
    if (node.type === "object") {
      assert.equal(node.additionalProperties, false);
      Object.values(node.properties as Record<string, Record<string, unknown>>).forEach(walk);
    }
    if (node.items) walk(node.items as Record<string, unknown>);
  };
  let calls = 0;
  const scripted = scriptedFetch(PROFILES);
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    assert.equal(String(input), "https://api.anthropic.com/v1/messages");
    assert.deepEqual(Object.keys(body).sort(), ["max_tokens", "messages", "model", "output_config", "system"]);
    const { effort, format } = body.output_config as { effort: string; format: { type: string; schema: Record<string, unknown> } };
    assert.ok(["low", "medium"].includes(effort));
    assert.equal(format.type, "json_schema");
    walk(format.schema);
    calls += 1;
    return scripted(input, init);
  }) as typeof fetch;
  const result = await runPackage(keys, sonnet, welder, 0, new Budget(dollars(5)), send);
  assert.equal(result.completed, true);
  assert.ok(calls >= 4, "draft, review, letter and letter review");
});

test("the key check is a token-free request and never repeats the key or the provider's text", async () => {
  const secret = { ANTHROPIC_API_KEY: "TEST-ONLY-secret", OPENAI_API_KEY: "TEST-ONLY-secret" };
  const answer = (status: number, body: unknown) => (async (input: RequestInfo | URL, init?: RequestInit) => {
    assert.match(String(input), /\/v1\/models(?:\?|$)/);
    assert.equal(init?.body, undefined);
    return Response.json(body, { status });
  }) as typeof fetch;
  assert.equal((await checkKey(secret, sonnet, answer(200, { data: [{ id: sonnet.model }] }))).ok, true);
  assert.equal((await checkKey(secret, gpt, answer(200, { data: [{ id: "other" }] }))).ok, false);
  const refused = await checkKey(secret, sonnet, answer(401, { error: { message: "bad key TEST-ONLY-secret" } }));
  assert.equal(refused.ok, false);
  assert.doesNotMatch(refused.message, /secret/);
});

const command = (args: string[]) => spawnSync(process.execPath, ["--import", "tsx", "evals/resume-builder/run.ts", ...args], { encoding: "utf8", env: { PATH: process.env.PATH, NODE_ENV: "test" } });

test("the command is free by default and refuses an unsafe or keyless paid run", () => {
  const free = command(["--profile", "welder", "--models", "anthropic:claude-sonnet-5-6"]);
  assert.equal(free.status, 0, free.stderr);
  assert.match(free.stdout, /FREE ESTIMATE\. No AI was called/);
  for (const args of [["--budget"], ["--budget", "0"], ["--budget", "500"], ["--budget", "5"], ["--models", "openai:made-up"], ["--runs", "9"], ["--check"], ["--check", "--budget", "5"]]) assert.equal(command(args).status, 2, args.join(" "));
});
