import assert from "node:assert/strict";
import test from "node:test";
import { callModel, ModelCallError, providerPlan, type AiProvider, type AiRouterEnv, type ModelRequest } from "../worker/ai/model-router";
import { costMicroUsd } from "../worker/ai/model-prices";
import { strictJsonSchema } from "../worker/ai/model-schema";
import { RESUME_SCHEMA } from "../worker/ai/resume-schemas";
import { sqliteD1 } from "./helpers/sqlite-d1";

// TEST-ONLY keys and replies.
const env: AiRouterEnv = {
  RESUME_AI_BRIDGE_URL: "https://bridge.example/", RESUME_AI_BRIDGE_SECRET: "test-secret",
  ANTHROPIC_API_KEY: "test-anthropic", OPENAI_API_KEY: "test-openai",
};
const request: ModelRequest = {
  task: "resume_generate", system: "SYSTEM", user: "PRIVATE CUSTOMER TEXT", schemaName: "trade_resume",
  schema: { type: "OBJECT", required: ["a"], properties: { a: { type: "STRING" }, b: { type: "ARRAY", items: { type: "STRING" } } } },
  promptVersion: "resume-1", traceId: "trace-1",
};
const ok: Record<AiProvider, unknown> = {
  gemini: { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "thinking", thought: true }, { text: '{"a":' }, { text: '"x"}' }] } }], usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 10, thoughtsTokenCount: 5 } },
  anthropic: { stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: '{"a":"x"}' }], usage: { input_tokens: 60, cache_read_input_tokens: 40, output_tokens: 15 } },
  openai: { status: "completed", output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: '{"a":"x"}' }] }], usage: { input_tokens: 100, output_tokens: 15, input_tokens_details: { cached_tokens: 40 } } },
};
const reply = (body: unknown, status = 200) => (async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })) as typeof fetch;
const deps = (fetchImpl: typeof fetch) => ({ geminiFetch: fetchImpl, anthropicFetch: fetchImpl, openaiFetch: fetchImpl });

for (const provider of ["gemini", "anthropic", "openai"] as const) {
  test(`${provider}: returns only the answer text with total input and billed output tokens`, async () => {
    const result = await callModel(env, deps(reply(ok[provider])), provider, request);
    assert.equal(result.text, '{"a":"x"}');
    assert.equal(result.inputTokens, 100);
    assert.equal(result.outputTokens, 15);
    assert.equal(result.provider, provider);
  });

  const failures: Array<[string, typeof fetch]> = [
    ["transport", (async () => { throw new Error("private outage"); }) as typeof fetch],
    ["http", reply("private body", 529)],
    ["provider_json", reply("not json")],
    ["provider_envelope", reply({ unexpected: true })],
  ];
  for (const [stage, fetchImpl] of failures) {
    test(`${provider}: ${stage} failure is typed and carries no provider text`, async () => {
      await assert.rejects(callModel(env, deps(fetchImpl), provider, request), (error: unknown) => {
        assert.ok(error instanceof ModelCallError);
        assert.equal(error.stage, stage);
        assert.doesNotMatch(error.message, /private/);
        return true;
      });
    });
  }

  test(`${provider}: a missing key fails before any request`, async () => {
    let calls = 0;
    const counting = (async () => { calls += 1; return new Response("{}"); }) as typeof fetch;
    await assert.rejects(callModel({}, deps(counting), provider, request), (error: unknown) => error instanceof ModelCallError && error.stage === "configuration");
    assert.equal(calls, 0);
  });
}

const stops: Array<[AiProvider, unknown, string]> = [
  ["gemini", { candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "{" }] } }] }, "truncated"],
  ["gemini", { candidates: [{ finishReason: "SAFETY" }] }, "provider_stop"],
  ["anthropic", { stop_reason: "max_tokens", content: [] }, "truncated"],
  ["anthropic", { stop_reason: "refusal", content: [] }, "provider_stop"],
  ["anthropic", { stop_reason: "schema_enforcement_failed", content: [{ type: "text", text: "{" }] }, "provider_stop"],
  ["openai", { status: "incomplete", incomplete_details: { reason: "max_output_tokens" }, output: [] }, "truncated"],
  ["openai", { status: "incomplete", incomplete_details: { reason: "content_filter" }, output: [] }, "provider_stop"],
  ["openai", { status: "completed", output: [{ type: "message", content: [{ type: "refusal", refusal: "no" }] }] }, "provider_stop"],
];
for (const [index, [provider, body, stage]] of stops.entries()) {
  test(`${provider}: stop case ${index} is ${stage}, never accepted as an answer`, async () => {
    await assert.rejects(callModel(env, deps(reply(body)), provider, request), (error: unknown) => error instanceof ModelCallError && error.stage === stage);
  });
}

test("Claude and OpenAI requests leave room for thinking and enforce the schema", async () => {
  const bodies: Record<string, Record<string, unknown>> = {};
  const capture = (name: AiProvider) => (async (_url, init) => {
    bodies[name] = JSON.parse(String(init?.body));
    return Response.json(ok[name]);
  }) as typeof fetch;
  await callModel(env, { anthropicFetch: capture("anthropic") }, "anthropic", request);
  await callModel(env, { openaiFetch: capture("openai") }, "openai", request);
  // 5,000 cut the Dec 19 draft off because thinking counts against this limit.
  assert.ok(Number(bodies.anthropic.max_tokens) >= 16_000);
  assert.ok(Number(bodies.openai.max_output_tokens) >= 16_000);
  assert.equal(bodies.openai.store, false);
  const config = bodies.anthropic.output_config as { effort: string; format: { type: string } };
  assert.equal(config.effort, "medium");
  assert.equal(config.format.type, "json_schema");
  assert.equal("temperature" in bodies.anthropic, false, "current Claude models reject sampling settings");
});

test("OpenAI gets its recommended 25,000-token room for a resume; other limits stay put", async () => {
  const limit = async (task: ModelRequest["task"], provider: "anthropic" | "openai") => {
    let body: Record<string, unknown> = {};
    const capture = (async (_url, init) => { body = JSON.parse(String(init?.body)); return Response.json(ok[provider]); }) as typeof fetch;
    await callModel(env, { openaiFetch: capture, anthropicFetch: capture }, provider, { ...request, task });
    return body.max_output_tokens ?? body.max_tokens;
  };
  assert.equal(await limit("resume_generate", "openai"), 25_000);
  assert.equal(await limit("resume_generate", "anthropic"), 16_000);
  assert.equal(await limit("cover_letter", "openai"), 6_000);
});

test("strict schemas close every object and require every key", () => {
  const walk = (node: Record<string, unknown>) => {
    if (node.type === "object") {
      const properties = node.properties as Record<string, Record<string, unknown>>;
      assert.equal(node.additionalProperties, false);
      assert.deepEqual(node.required, Object.keys(properties));
      Object.values(properties).forEach(walk);
    } else if (node.type === "array") walk(node.items as Record<string, unknown>);
  };
  walk(strictJsonSchema(RESUME_SCHEMA));
});

test("OpenAI never receives customer data unless it is named in the settings", () => {
  assert.deepEqual(providerPlan(env), ["gemini", "anthropic"]);
  assert.deepEqual(providerPlan({ ...env, RESUME_AI_PROVIDER: "gemini" }), ["gemini", "anthropic"]);
  assert.deepEqual(providerPlan({ ...env, RESUME_AI_PROVIDER: "claude" }), ["anthropic"]);
  assert.deepEqual(providerPlan({ ...env, RESUME_AI_PROVIDER: "anthropic", RESUME_AI_FALLBACKS: "openai, gemini" }), ["anthropic", "openai", "gemini"]);
});

test("the fallback plan skips unknown, repeated and unconfigured providers", () => {
  assert.deepEqual(providerPlan({ ...env, OPENAI_API_KEY: "", RESUME_AI_PROVIDER: "anthropic", RESUME_AI_FALLBACKS: "openai,hercules,gemini,gemini,claude" }), ["anthropic", "gemini"]);
  assert.deepEqual(providerPlan({ ...env, RESUME_AI_PROVIDER: "gemini", RESUME_AI_FALLBACKS: "" }), ["gemini"]);
});

test("every call is recorded with cost and latency, and without customer text", async () => {
  const { DB, sqlite } = sqliteD1();
  const live = { ...env, DB, CLAUDE_MODEL: "claude-sonnet-5" };
  await callModel(live, deps(reply(ok.anthropic)), "anthropic", request);
  await assert.rejects(callModel(live, deps(reply("x", 503)), "gemini", { ...request, attempt: 1 }));
  const rows = sqlite.prepare("SELECT * FROM ai_model_calls ORDER BY attempt").all() as Array<Record<string, unknown>>;
  assert.equal(rows.length, 2);
  assert.equal(rows[0].outcome, "ok");
  assert.equal(rows[0].cost_micro_usd, 100 * 2 + 15 * 10);
  assert.equal(rows[1].outcome, "http");
  assert.equal(rows[1].http_status, 503);
  assert.equal(rows[1].cost_micro_usd, null);
  assert.doesNotMatch(JSON.stringify(rows), /PRIVATE|test-secret|test-anthropic/);
});

test("a missing ledger table never fails the customer's request", async () => {
  const { DB, sqlite } = sqliteD1();
  sqlite.exec("DROP TABLE ai_model_calls");
  const result = await callModel({ ...env, DB }, deps(reply(ok.gemini)), "gemini", request);
  assert.equal(result.text, '{"a":"x"}');
});

test("costs follow the dated price list and unknown models report no cost", () => {
  const usage = { inputTokens: 1_000_000, cachedInputTokens: 0, outputTokens: 1_000_000 };
  assert.equal(costMicroUsd("gemini", "gemini-3.8-flash", usage, new Date("2026-12-31T00:00:00Z")), 4_500_000);
  assert.equal(costMicroUsd("gemini", "gemini-3.8-flash", usage, new Date("2027-01-01T00:00:00Z")), 9_000_000);
  assert.equal(costMicroUsd("openai", "not-a-listed-model", usage), null);
});
