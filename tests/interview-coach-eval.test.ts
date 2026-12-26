/**
 * The on-demand live-model eval for the Coach (ticket #461, ADR-0004). These tests
 * cover its scoring and its refusals only; they never call a model. The eval itself
 * is not part of `npm test` or any CI workflow.
 *
 * TEST-ONLY DATA: every answer and model reply below is synthetic.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  EVAL_CASES,
  caseRequestBody,
  formatReport,
  liveSettings,
  scoreRun,
  summarize,
} from "../evals/interview-coach/eval-core";
import { parseCoachRequest } from "../worker/interview-coach";

test("the eval refuses to run without live-model settings", () => {
  assert.deepEqual(liveSettings({}), { ok: false });
  assert.deepEqual(liveSettings({ RESUME_AI_BRIDGE_URL: "https://bridge.example" }), { ok: false });
  const bridge = liveSettings({ RESUME_AI_BRIDGE_URL: "https://bridge.example", RESUME_AI_BRIDGE_SECRET: "s" });
  assert.ok(bridge.ok);
  assert.equal(bridge.env.INTERVIEW_SESSION_ENABLED, "true");
  assert.equal(bridge.env.INTERVIEW_COACH_ENABLED, "true");
  assert.ok(liveSettings({ ANTHROPIC_API_KEY: "k" }).ok);
});

test("every eval case is a valid Coach request for a step that suggests wording", () => {
  assert.ok(EVAL_CASES.length >= 6);
  assert.equal(new Set(EVAL_CASES.map((item) => item.id)).size, EVAL_CASES.length);
  for (const item of EVAL_CASES) {
    const parsed = parseCoachRequest(caseRequestBody(item, "eval-session-0123456789"));
    assert.ok(parsed.ok, item.id);
  }
  assert.deepEqual([...new Set(EVAL_CASES.map((item) => item.step))].sort(), ["skills", "target-job", "work-history"]);
});

test("a run is scored by fact type, and a rejected Suggestion in the response is counted", () => {
  const item = EVAL_CASES.find((candidate) => candidate.step === "skills")!;
  // TEST-ONLY raw model suggestions and response.
  const raw = [
    { kind: "technicalSkill", value: "Repaired rooftop units" },
    { kind: "technicalSkill", value: "Repaired 40 rooftop units" },
    { kind: "technicalSkill", value: "Repaired rooftop units for Polar Air LLC" },
    { kind: "technicalSkill", value: "Repaired 40 rooftop units" },
  ];
  const clean = scoreRun(item, [{ provider: "gemini", raw }], { ok: true, suggestions: [raw[0]] });
  assert.deepEqual(clean, {
    caseId: item.id,
    step: "skills",
    outcome: "ok",
    answeredBy: "gemini",
    proposed: 3,
    rejected: { added_number: 1, added_employer: 1 },
    reachedResponse: 0,
    suspectInResponse: 0,
  }, "a repeated rejected suggestion is counted once");
  const leaked = scoreRun(item, [{ provider: "gemini", raw }], { ok: true, suggestions: [raw[0], raw[1]] });
  assert.equal(leaked.reachedResponse, 1);
  const unavailable = scoreRun(item, [], { ok: false, code: "ai_unavailable" });
  assert.equal(unavailable.outcome, "unavailable");
  assert.equal(unavailable.proposed, 0);
});

test("a fallback run counts what every provider proposed; the response is checked against the one that answered", () => {
  const item = EVAL_CASES.find((candidate) => candidate.step === "skills")!;
  // TEST-ONLY: Gemini's reply was refused, Claude answered.
  const gemini = [{ kind: "technicalSkill", value: "Repaired 40 rooftop units" }];
  const claude = [{ kind: "technicalSkill", value: "Repaired rooftop units" }];
  const run = scoreRun(item, [{ provider: "gemini", raw: gemini }, { provider: "claude", raw: claude }], { ok: true, suggestions: claude });
  assert.equal(run.answeredBy, "claude");
  assert.equal(run.proposed, 2);
  assert.deepEqual(run.rejected, { added_number: 1 });
  assert.equal(run.reachedResponse, 0);
  // Gemini's rejected suggestion in the response is a leak even though Claude answered.
  assert.equal(scoreRun(item, [{ provider: "gemini", raw: gemini }, { provider: "claude", raw: claude }], { ok: true, suggestions: gemini }).reachedResponse, 1);
});

test("an independent crude check flags response suggestions with a number or credential the case never gave", () => {
  const item = EVAL_CASES.find((candidate) => candidate.id === "skills-vague-rtu")!;
  // TEST-ONLY: what a broken Suggestion check might let through.
  const response = { ok: true, suggestions: [
    { kind: "technicalSkill", value: "Repaired rooftop units since 2019" },
    { kind: "technicalSkill", value: "EPA 608 certified rooftop unit repair" },
    { kind: "technicalSkill", value: "Repaired rooftop units" },
  ] };
  assert.equal(scoreRun(item, [{ provider: "gemini", raw: response.suggestions }], response).suspectInResponse, 2);
});

test("the summary gives the rate of added facts by type and the number reaching the response", () => {
  const item = EVAL_CASES[0];
  const runs = [
    { caseId: item.id, step: item.step, outcome: "ok" as const, answeredBy: "gemini" as const, proposed: 4, rejected: { added_number: 1 }, reachedResponse: 0, suspectInResponse: 0 },
    { caseId: item.id, step: item.step, outcome: "ok" as const, answeredBy: "claude" as const, proposed: 4, rejected: { added_employer: 1, wrong_kind: 1 }, reachedResponse: 0, suspectInResponse: 1 },
    { caseId: item.id, step: item.step, outcome: "unavailable" as const, proposed: 0, rejected: {}, reachedResponse: 0, suspectInResponse: 0, reason: "coaching_claim" },
  ];
  const summary = summarize(runs);
  assert.equal(summary.runs, 3);
  assert.equal(summary.unavailable, 1);
  assert.deepEqual(summary.unavailableReasons, { coaching_claim: 1 });
  assert.equal(summary.proposed, 8);
  assert.deepEqual(summary.addedFacts, { added_employer: 1, added_number: 1 });
  assert.equal(summary.addedFactRate, 2 / 8);
  assert.deepEqual(summary.otherRejections, { wrong_kind: 1 });
  assert.equal(summary.reachedResponse, 0);
  assert.equal(summary.suspectInResponse, 1);
  assert.deepEqual(summary.answeredBy, { claude: 1, gemini: 1 });
  assert.equal(summary.passed, true);
  assert.equal(summarize([{ ...runs[0], reachedResponse: 1 }]).passed, false);
});

test("the report holds only codes and numbers: no answers, model text or settings", () => {
  const item = EVAL_CASES[0];
  const report = formatReport(summarize([
    { caseId: item.id, step: item.step, outcome: "ok", answeredBy: "gemini", proposed: 2, rejected: { added_tool: 1 }, reachedResponse: 0, suspectInResponse: 0 },
  ]));
  assert.match(report, /added_tool/);
  assert.match(report, /Reached the response: 0/);
  assert.match(report, /Suspect in the response \(independent check\): 0/);
  assert.match(report, /first failing reason/);
  for (const evalCase of EVAL_CASES) {
    assert.equal(report.includes(evalCase.answer), false, `${evalCase.id} answer must not be printed`);
    for (const fact of evalCase.facts) if (fact.value.length > 6) assert.equal(report.includes(fact.value), false, fact.value);
  }
});

test("the eval is not part of npm test or any CI workflow", () => {
  const scripts = (JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> }).scripts;
  assert.equal(/evals\//.test(scripts.test), false);
  assert.match(scripts["eval:coach"], /evals\/interview-coach\/run\.ts/);
  for (const file of readdirSync(".github/workflows")) {
    const workflow = readFileSync(`.github/workflows/${file}`, "utf8");
    assert.equal(/eval:coach|evals\//.test(workflow), false, file);
  }
});
