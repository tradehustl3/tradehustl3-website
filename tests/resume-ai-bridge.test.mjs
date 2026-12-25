import assert from "node:assert/strict";
import test from "node:test";
import { handleResumeAiBridge, resetAccessTokenCacheForTests } from "../services/resume-ai-bridge/app.mjs";

const secret = "0123456789abcdef0123456789abcdef";
const env = {
  RESUME_AI_BRIDGE_SECRET: secret,
  GOOGLE_CLOUD_PROJECT_ID: "trade-hustl3-resume-ai",
  GOOGLE_CLOUD_LOCATION: "global",
  GEMINI_MODEL: "gemini-3.8-flash",
};
const generationRequest = {
  model: "gemini-3.8-flash",
  systemInstruction: { parts: [{ text: "Use verified facts only." }] },
  contents: [{ role: "user", parts: [{ text: "Create a resume." }] }],
  generationConfig: {
    maxOutputTokens: 99_999,
    candidateCount: 9,
    responseSchema: { type: "OBJECT", properties: { summary: { type: "STRING" } } },
    thinkingConfig: { thinkingLevel: "HIGH", includeThoughts: true },
  },
};

function request(authorization = `Bearer ${secret}`, body = generationRequest) {
  return new Request("https://bridge.example.run.app/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authorization },
    body: JSON.stringify(body),
  });
}

test("the bridge rejects unauthorized requests before requesting Google credentials", async () => {
  resetAccessTokenCacheForTests();
  let fetchCalls = 0;
  const response = await handleResumeAiBridge(request("Bearer wrong"), env, {
    fetch: async () => { fetchCalls += 1; throw new Error("must not run"); },
  });
  assert.equal(response.status, 401);
  assert.equal(fetchCalls, 0);
});

test("the bridge uses attached identity and re-enforces Gemini cost controls", async () => {
  resetAccessTokenCacheForTests();
  const calls = [];
  const fetchImpl = async (input, init = {}) => {
    calls.push({ url: String(input), init });
    if (String(input).startsWith("http://metadata.google.internal/")) {
      return new Response(JSON.stringify({ access_token: "short-lived-token", expires_in: 3600 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text: "{\"summary\":\"Ready\"}" }] } }],
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 12 },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const response = await handleResumeAiBridge(request(), env, { fetch: fetchImpl });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(new Headers(calls[0].init.headers).get("metadata-flavor"), "Google");
  assert.match(calls[1].url, /projects\/trade-hustl3-resume-ai\/locations\/global\/publishers\/google\/models\/gemini-3\.8-flash:generateContent$/);
  assert.equal(new Headers(calls[1].init.headers).get("authorization"), "Bearer short-lived-token");
  const forwarded = JSON.parse(String(calls[1].init.body));
  assert.equal(forwarded.generationConfig.maxOutputTokens, 8_000);
  assert.equal(forwarded.generationConfig.candidateCount, 1);
  assert.equal(forwarded.generationConfig.responseMimeType, "application/json");
  assert.deepEqual(forwarded.generationConfig.thinkingConfig, { thinkingLevel: "LOW", includeThoughts: false });
});

test("the bridge prevents callers from selecting a different model", async () => {
  resetAccessTokenCacheForTests();
  let fetchCalls = 0;
  const response = await handleResumeAiBridge(request(`Bearer ${secret}`, {
    ...generationRequest,
    model: "unapproved-model",
  }), env, { fetch: async () => { fetchCalls += 1; } });
  assert.equal(response.status, 400);
  assert.equal(fetchCalls, 0);
});

for (const [requested, expected] of [[8_000, 8_000], [3_200, 3_200], [99_999, 8_000], [undefined, 4_000], [null, 4_000], [-1, 4_000], [1.5, 4_000], ["8000", 4_000]]) {
  test(`bridge bounds output budget ${requested} to ${expected}`, async () => {
    resetAccessTokenCacheForTests();
    let forwarded;
    await handleResumeAiBridge(request(`Bearer ${secret}`, {
      ...generationRequest, generationConfig: { ...generationRequest.generationConfig, maxOutputTokens: requested },
    }), env, { fetch: async (url, init) => {
      if (String(url).startsWith("http://metadata.google.internal/")) return Response.json({ access_token: "token" });
      forwarded = JSON.parse(init.body);
      return Response.json({ candidates: [] });
    } });
    assert.equal(forwarded.generationConfig.maxOutputTokens, expected);
  });
}

test("telemetry records numeric usage without logging prompt, response text or credentials", async (t) => {
  resetAccessTokenCacheForTests();
  const log = t.mock.method(console, "log", () => {});
  const upstream = {
    candidates: [{ content: { parts: [{ text: "private-result" }] } }],
    usageMetadata: { promptTokenCount: 100, thoughtsTokenCount: 0, candidatesTokenCount: 12, totalTokenCount: -1, cachedContentTokenCount: "secret" },
  };
  const response = await handleResumeAiBridge(request(), env, { fetch: async (url) =>
    String(url).startsWith("http:") ? Response.json({ access_token: "secret" }) : Response.json(upstream),
  });
  assert.deepEqual(await response.json(), upstream);
  assert.equal(log.mock.callCount(), 1);
  const [line] = log.mock.calls[0].arguments;
  assert.doesNotMatch(line, /secret|private-result|Create a resume/);
  const event = JSON.parse(line);
  assert.equal(event.input_tokens, 100);
  assert.equal(event.output_tokens, 12);
  assert.equal(event.thinking_tokens, 0);
  assert.equal(event.total_tokens, undefined);
  assert.equal(event.cached_input_tokens, undefined);
});

test("the bridge forwards the caller's seed and temperature, and ignores values out of range", async () => {
  const forwardedConfig = async (generationConfig) => {
    resetAccessTokenCacheForTests();
    let forwarded;
    await handleResumeAiBridge(request(`Bearer ${secret}`, {
      ...generationRequest, generationConfig: { ...generationRequest.generationConfig, ...generationConfig },
    }), env, { fetch: async (input, init = {}) => {
      if (String(input).startsWith("http://metadata.google.internal/")) return Response.json({ access_token: "t", expires_in: 3600 });
      forwarded = JSON.parse(String(init.body)).generationConfig;
      return Response.json({ candidates: [] });
    } });
    return { seed: forwarded.seed, temperature: forwarded.temperature };
  };
  assert.deepEqual(await forwardedConfig({ seed: 29, temperature: 0 }), { seed: 29, temperature: 0 });
  assert.deepEqual(await forwardedConfig({ seed: -1, temperature: 9 }), { seed: 17, temperature: 0.2 });
  assert.deepEqual(await forwardedConfig({ seed: "29", temperature: "0" }), { seed: 17, temperature: 0.2 });
});
