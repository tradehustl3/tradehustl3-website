/**
 * Seam S1 (spec #454, ticket #459): the Coach endpoint, tested as an HTTP request
 * with the model replaced at the network boundary, as the help chat tests do.
 *
 * TEST-ONLY DATA: every model reply, answer, IP and session id below is synthetic
 * and labelled so. Nothing here is shown to customers; the live route always calls
 * the live model.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  INTERVIEW_COACH_ROUTE,
  handleInterviewCoach,
  parseCoachRequest,
  suggestionVerdicts,
  type InterviewCoachDependencies,
  type InterviewCoachEnv,
} from "../worker/interview-coach";

const ORIGIN = "https://tradehustl3.com";
const ON: InterviewCoachEnv = {
  INTERVIEW_SESSION_ENABLED: "true",
  INTERVIEW_COACH_ENABLED: "true",
  RESUME_AI_BRIDGE_URL: "https://bridge.example",
  RESUME_AI_BRIDGE_SECRET: "s",
  ANTHROPIC_API_KEY: "k",
};
const SESSION = "test-session-0123456789";

/** TEST-ONLY model output in the Coach's JSON shape. */
function coachJson(coaching: string, suggestions: Array<{ kind: string; value: string }> = []): string {
  return JSON.stringify({ coaching, suggestions });
}

function geminiReply(text: string, status = 200): typeof fetch {
  return (async () => new Response(JSON.stringify(status === 200
    ? { candidates: [{ content: { parts: [{ text }] } }] }
    : { error: { message: "boom" } }), { status })) as unknown as typeof fetch;
}

function claudeReply(text: string, status = 200): typeof fetch {
  return (async () => new Response(JSON.stringify(status === 200
    ? { content: [{ type: "text", text }] }
    : { error: { message: "boom" } }), { status })) as unknown as typeof fetch;
}

type Harness = {
  deps: InterviewCoachDependencies;
  logs: Array<{ event: string; detail: Record<string, unknown> }>;
  buckets: string[];
  modelCalls: string[];
  bodies: string[];
};

function harness(overrides: Partial<InterviewCoachDependencies> = {}, limits: Record<string, boolean> = {}): Harness {
  const logs: Harness["logs"] = [];
  const buckets: string[] = [];
  const modelCalls: string[] = [];
  const bodies: string[] = [];
  const track = (name: string, inner: typeof fetch): typeof fetch => (async (input: RequestInfo | URL, init?: RequestInit) => {
    modelCalls.push(name);
    bodies.push(String(init?.body ?? ""));
    return inner(input, init);
  }) as typeof fetch;
  const deps: InterviewCoachDependencies = {
    checkRateLimit: async (bucket) => {
      buckets.push(bucket);
      const key = Object.keys(limits).find((prefix) => bucket.startsWith(prefix));
      return key ? limits[key] : true;
    },
    sha256Hex: async (value) => `hash(${value.length})`,
    requestIp: () => "203.0.113.9",
    readJsonBody: async (request) => request.json() as Promise<Record<string, unknown>>,
    logEvent: (event, _severity, detail) => logs.push({ event, detail }),
    ...overrides,
  };
  deps.geminiFetch = track("gemini", overrides.geminiFetch ?? geminiReply(coachJson("TEST-ONLY coaching from Gemini.")));
  deps.anthropicFetch = track("claude", overrides.anthropicFetch ?? claudeReply(coachJson("TEST-ONLY coaching from Claude.")));
  return { deps, logs, buckets, modelCalls, bodies };
}

/** TEST-ONLY: a Guest at the skills step who said they fixed stuff on rooftop units. */
function body(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    consent: { adult: true, aiNotice: true },
    sessionId: SESSION,
    step: "skills",
    facts: [
      { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
      { kind: "experienceLevel", value: "1–2 years", provenance: "customer_stated" },
      { kind: "equipment", value: "RTUs", provenance: "customer_stated" },
    ],
    answer: "I fixed stuff on rooftop units",
    ...extra,
  };
}

function post(payload: Record<string, unknown>, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${INTERVIEW_COACH_ROUTE}`, {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json", ...headers },
    body: JSON.stringify(payload),
  });
}

async function call(payload: Record<string, unknown>, env: InterviewCoachEnv = ON, h = harness()) {
  const response = await handleInterviewCoach(post(payload), env, h.deps);
  return { status: response.status, json: await response.json() as Record<string, unknown>, h };
}

test("the route lives under the Resume Builder API", () => {
  assert.equal(INTERVIEW_COACH_ROUTE, "/api/resume-builder/interview/coach");
});

test("with the Interview session flag off the route is unavailable and nothing is called", async () => {
  for (const env of [{ ...ON, INTERVIEW_SESSION_ENABLED: undefined }, { ...ON, INTERVIEW_SESSION_ENABLED: "false" }]) {
    const { status, h } = await call(body(), env);
    assert.equal(status, 404);
    assert.deepEqual(h.modelCalls, []);
    assert.deepEqual(h.buckets, []);
  }
});

test("GET tells the screen whether the Coach is on, so it can show the notice first", async () => {
  const h = harness();
  const on = await handleInterviewCoach(new Request(`${ORIGIN}${INTERVIEW_COACH_ROUTE}`), ON, h.deps);
  assert.deepEqual(await on.json(), { ok: true, enabled: true });
  const off = await handleInterviewCoach(new Request(`${ORIGIN}${INTERVIEW_COACH_ROUTE}`), { ...ON, INTERVIEW_COACH_ENABLED: "false" }, h.deps);
  assert.deepEqual(await off.json(), { ok: true, enabled: false });
  assert.deepEqual(h.modelCalls, []);
});

test("no model call, and no limit used, without the 18+ and AI-notice tap (ADR-0005)", async () => {
  for (const consent of [undefined, {}, { adult: true }, { aiNotice: true }, { adult: "yes", aiNotice: true }]) {
    const { status, json, h } = await call(body({ consent }));
    assert.equal(status, 403, JSON.stringify(consent));
    assert.equal(json.code, "consent_required");
    assert.deepEqual(h.modelCalls, []);
    assert.deepEqual(h.buckets, []);
  }
});

test("contact details are refused and never reach the model", async () => {
  for (const extra of [
    { phone: "555-0100" },
    { contact: { fullName: "Test Person" } },
    { email: "test@example.invalid" },
    { facts: [{ kind: "fullName", value: "Test Person", provenance: "customer_stated" }] },
  ]) {
    const { status, json, h } = await call(body(extra));
    assert.equal(status, 400, JSON.stringify(extra));
    assert.equal(json.code, "contact_not_accepted");
    assert.deepEqual(h.modelCalls, []);
  }
});

test("other refusals: cross-site, wrong step, a trade outside the first slice, a bad session id", async () => {
  const h = harness();
  const cross = await handleInterviewCoach(post(body(), { Origin: "https://evil.example" }), ON, h.deps);
  assert.equal(cross.status, 403);
  for (const [extra, code] of [
    [{ step: "contact" }, "bad_step"],
    // Work history has a Coach since #463 (duty coaching); contact never does.
    [{ step: "review" }, "bad_step"],
    [{ facts: [{ kind: "trade", value: "Electrical", provenance: "customer_stated" }] }, "trade_not_supported"],
    [{ facts: [] }, "trade_not_supported"],
    [{ sessionId: "short" }, "bad_session"],
    [{ sessionId: undefined }, "bad_session"],
    [{ answer: 42 }, "bad_request"],
  ] as const) {
    const { status, json } = await call(body(extra), ON, h);
    assert.equal(status, 400, JSON.stringify(extra));
    assert.equal(json.code, code, JSON.stringify(extra));
  }
  assert.deepEqual(h.modelCalls, []);
});

test("a Coach switched off returns 'coach unavailable' and never pre-written coaching", async () => {
  const { status, json, h } = await call(body(), { ...ON, INTERVIEW_COACH_ENABLED: "false" });
  assert.equal(status, 200);
  assert.deepEqual(json, { ok: false, coachUnavailable: true, code: "coach_disabled", message: "Coach unavailable, retry." });
  assert.deepEqual(h.modelCalls, []);
});

test("a good reply returns live coaching plus only the Suggestions that add no fact", async () => {
  const h = harness({
    geminiFetch: geminiReply(coachJson("TEST-ONLY: name the units and what you did to them.", [
      { kind: "technicalSkill", value: "Repaired rooftop units" },
      { kind: "tool", value: "Recovery machine" },
      { kind: "technicalSkill", value: "Repaired 40 rooftop units" },
      { kind: "technicalSkill", value: "Repaired rooftop units for Polar Air LLC" },
    ])),
  });
  const { status, json } = await call(body(), ON, h);
  assert.equal(status, 200);
  assert.deepEqual(json, {
    ok: true,
    coaching: "TEST-ONLY: name the units and what you did to them.",
    suggestions: [{ kind: "technicalSkill", value: "Repaired rooftop units" }],
  });
  assert.deepEqual(h.modelCalls, ["gemini"], "Gemini through the bridge first, like resume generation");
  // Dropped Suggestions are logged as counts only.
  assert.deepEqual(h.logs, [{ event: "interview_coach_suggestions_dropped", detail: { count: 3, step: "skills" } }]);
});

test("personal details and To-confirm items never reach the model", async () => {
  const h = harness();
  await call(body({
    answer: "I fixed stuff, call me 404-555-0142 or test@example.invalid, ssn 123-45-6789",
    facts: [
      { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
      { kind: "certification", value: "EPA 608 I think", provenance: "to_confirm" },
    ],
  }), ON, h);
  const sent = h.bodies.join("\n");
  for (const gone of ["404-555-0142", "test@example.invalid", "123-45-6789", "EPA 608 I think"]) {
    assert.equal(sent.includes(gone), false, gone);
  }
  assert.ok(sent.includes("I fixed stuff"));
});

test("a To-confirm item is not evidence: a Suggestion resting on it is dropped", async () => {
  const h = harness({ geminiFetch: geminiReply(coachJson("TEST-ONLY tip.", [{ kind: "technicalSkill", value: "EPA 608 refrigerant work" }])) });
  const { json } = await call(body({
    facts: [
      { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
      { kind: "certification", value: "EPA 608", provenance: "to_confirm" },
    ],
    answer: "refrigerant work",
  }), ON, h);
  assert.deepEqual(json.suggestions, []);
});

test("only the kinds a step may suggest are kept; certifications and licenses are never suggested", async () => {
  const h = harness({
    geminiFetch: geminiReply(coachJson("TEST-ONLY tip.", [
      { kind: "certification", value: "RTUs" },
      { kind: "license", value: "RTUs" },
      { kind: "employer", value: "RTUs" },
      { kind: "equipment", value: "RTUs" },
    ])),
  });
  const { json } = await call(body(), ON, h);
  assert.deepEqual(json.suggestions, [{ kind: "equipment", value: "RTUs" }]);
  const trade = harness({ geminiFetch: geminiReply(coachJson("TEST-ONLY tip.", [{ kind: "equipment", value: "RTUs" }])) });
  const atTrade = await call(body({ step: "trade" }), ON, trade);
  assert.deepEqual(atTrade.json.suggestions, [], "the trade step takes coaching only");
});

test("target job wording is a Choice: plain trade titles pass, titles that claim more are dropped", async () => {
  const h = harness({
    geminiFetch: geminiReply(coachJson("TEST-ONLY tip.", [
      { kind: "targetTitle", value: "HVAC Service Technician" },
      { kind: "targetTitle", value: "HVAC Helper" },
      { kind: "targetTitle", value: "Lead HVAC Technician" },
      { kind: "targetTitle", value: "EPA Certified HVAC Technician" },
      { kind: "targetTitle", value: "Senior Refrigeration Mechanic" },
      { kind: "targetTitle", value: "HVAC Technician at Polar Air" },
    ])),
  });
  const { json } = await call(body({ step: "target-job", answer: "I want to work on AC" }), ON, h);
  assert.deepEqual(json.suggestions, [
    { kind: "targetTitle", value: "HVAC Service Technician" },
    { kind: "targetTitle", value: "HVAC Helper" },
  ]);
});

test("if Gemini fails, Claude is the backup; if both fail the Customer gets 'coach unavailable'", async () => {
  const backup = harness({ geminiFetch: geminiReply("", 500) });
  const ok = await call(body(), ON, backup);
  assert.equal(ok.json.coaching, "TEST-ONLY coaching from Claude.");
  assert.deepEqual(backup.modelCalls, ["gemini", "claude"]);

  const down = harness({ geminiFetch: geminiReply("", 500), anthropicFetch: claudeReply("", 500) });
  const failed = await call(body(), ON, down);
  assert.equal(failed.status, 200);
  assert.deepEqual(failed.json, { ok: false, coachUnavailable: true, code: "ai_unavailable", message: "Coach unavailable, retry." });
  assert.deepEqual(down.logs, [{ event: "interview_coach_unavailable", detail: { reason: "claude_failed", step: "skills" } }]);
});

test("a model that times out counts as a failure", async () => {
  const hang = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError", signal: init?.signal });
  }) as unknown as typeof fetch;
  const { json } = await call(body(), ON, harness({ geminiFetch: hang, anthropicFetch: hang }));
  assert.equal(json.code, "ai_unavailable");
});

test("output that is not the Coach's JSON shape counts as a model failure", async () => {
  for (const text of [
    "Sure! Here is some coaching.",
    JSON.stringify({ coaching: "" }),
    JSON.stringify({ coaching: "x".repeat(2_000) }),
    JSON.stringify({ coaching: "TEST-ONLY tip.", suggestions: "none" }),
    coachJson("TEST-ONLY: see https://example.invalid/tips for more."),
    coachJson("TEST-ONLY: email test@example.invalid with questions."),
  ]) {
    const h = harness({ geminiFetch: geminiReply(text), anthropicFetch: claudeReply(text) });
    const { json } = await call(body(), ON, h);
    assert.equal(json.code, "ai_unavailable", text.slice(0, 60));
  }
  const fenced = harness({ geminiFetch: geminiReply("```json\n" + coachJson("TEST-ONLY fenced.") + "\n```") });
  assert.equal((await call(body(), ON, fenced)).json.coaching, "TEST-ONLY fenced.");
});

test("limits: hashed IP, then session, then the site-wide daily cap, each giving 'coach unavailable'", async () => {
  const fine = harness();
  await call(body(), ON, fine);
  assert.deepEqual(fine.buckets.map((b) => b.split(":")[0]), [
    "interview_coach_10m",
    "interview_coach_day",
    "interview_coach_session",
    "interview_coach_global_day",
  ]);
  assert.equal(fine.buckets.some((b) => b.includes("203.0.113.9") || b.includes(SESSION)), false);
  for (const [prefix, code] of [
    ["interview_coach_10m", "rate_limited"],
    ["interview_coach_session", "rate_limited"],
    ["interview_coach_global_day", "daily_cap"],
  ] as const) {
    const h = harness({}, { [prefix]: false });
    const { status, json } = await call(body(), ON, h);
    assert.equal(status, 429, prefix);
    assert.deepEqual(json, { ok: false, coachUnavailable: true, code, message: "Coach unavailable, retry." });
    assert.deepEqual(h.modelCalls, []);
  }
});

test("the daily cap has its own setting", async () => {
  let cap = 0;
  const h = harness({ checkRateLimit: async (bucket, limit) => { if (bucket === "interview_coach_global_day") cap = limit; return true; } });
  await call(body(), { ...ON, INTERVIEW_COACH_DAILY_LIMIT: "75" }, h);
  assert.equal(cap, 75);
});

test("the Coach has its own model settings", async () => {
  const h = harness();
  await call(body(), { ...ON, INTERVIEW_COACH_GEMINI_MODEL: "gemini-test-only", GEMINI_MODEL: "gemini-resume" }, h);
  assert.equal(JSON.parse(h.bodies[0]).model, "gemini-test-only");
  const c = harness({ geminiFetch: geminiReply("", 500) });
  await call(body(), { ...ON, INTERVIEW_COACH_CLAUDE_MODEL: "claude-test-only", CLAUDE_MODEL: "claude-resume" }, c);
  assert.equal(JSON.parse(c.bodies[1]).model, "claude-test-only");
});

test("logs carry fixed reason codes only: no answers, facts, IP or session id", async () => {
  const h = harness({ geminiFetch: geminiReply("", 500), anthropicFetch: claudeReply("", 500) });
  await call(body({ answer: "TEST-ONLY secret answer words" }), ON, h);
  const logged = JSON.stringify(h.logs);
  for (const never of ["secret answer", "RTUs", "203.0.113.9", SESSION]) assert.equal(logged.includes(never), false, never);
});

test("the Coach never touches AI corrections or the database", () => {
  // Code only: the module's comments may explain why it never uses a correction.
  const code = readFileSync(new URL("../worker/interview-coach.ts", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  assert.equal(/resume-builder-base|correction|\bD1\b|\.prepare\(|\bDB\b/i.test(code), false);
});

// Regression tests from the #459 code review. TEST-ONLY data throughout.

function withFacts(facts: Array<{ kind: string; value: string }>, extra: Record<string, unknown> = {}) {
  return body({
    facts: [
      { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
      ...facts.map((f) => ({ ...f, provenance: "customer_stated" })),
    ],
    ...extra,
  });
}

test("the experience level is never evidence: no years, numbers or 'paid' claims ride on it", async () => {
  for (const [level, value] of [
    ["1–2 years", "2 years repairing rooftop units"],
    ["1–2 years", "Repaired rooftop units for 1 year"],
    ["11+ years", "11 years repairing rooftop units"],
    ["No paid experience yet", "Paid experience on rooftop units"],
  ]) {
    const h = harness({ geminiFetch: geminiReply(coachJson("TEST-ONLY tip.", [{ kind: "technicalSkill", value }])) });
    const { json } = await call(withFacts([{ kind: "experienceLevel", value: level }]), ON, h);
    assert.deepEqual(json.suggestions, [], `${level}: ${value}`);
  }
});

test("a target job is not evidence for a duty at the skills step", async () => {
  const h = harness({ geminiFetch: geminiReply(coachJson("TEST-ONLY tip.", [{ kind: "technicalSkill", value: "Service walk-in coolers" }])) });
  const { json } = await call(withFacts([{ kind: "targetTitle", value: "Refrigeration Service Mechanic for walk-in coolers" }], { answer: "" }), ON, h);
  assert.deepEqual(json.suggestions, []);
});

test("a target title cannot borrow the experience level either", async () => {
  const h = harness({ geminiFetch: geminiReply(coachJson("TEST-ONLY tip.", [{ kind: "targetTitle", value: "HVAC Technician 11 years" }])) });
  const { json } = await call(withFacts([{ kind: "experienceLevel", value: "11+ years" }], { step: "target-job" }), ON, h);
  assert.deepEqual(json.suggestions, []);
});

test("if the limit check itself fails, the Customer gets 'coach unavailable', not an error", async () => {
  const h = harness({ checkRateLimit: async () => { throw new Error("D1_ERROR: no such table"); } });
  const { status, json } = await call(body(), ON, h);
  assert.equal(status, 200);
  assert.deepEqual(json, { ok: false, coachUnavailable: true, code: "limits_unavailable", message: "Coach unavailable, retry." });
  assert.deepEqual(h.modelCalls, []);
  assert.deepEqual(h.logs, [{ event: "interview_coach_unavailable", detail: { reason: "limits_unavailable", step: "skills" } }]);
});

test("coaching and the follow-up may not claim credentials or numbers about the Customer", async () => {
  for (const reply of [
    { coaching: "TEST-ONLY: since you hold your EPA 608, list it first." },
    { coaching: "TEST-ONLY: you have 5 years on rooftop units, so say so." },
    { coaching: "TEST-ONLY tip.", followUp: "TEST-ONLY: how many of your 40 units were RTUs?" },
    { coaching: "TEST-ONLY tip.", followUp: "TEST-ONLY: is your OSHA 30 current?" },
  ]) {
    const h = harness({ geminiFetch: geminiReply(JSON.stringify({ ...reply, suggestions: [] })), anthropicFetch: claudeReply(JSON.stringify({ ...reply, suggestions: [] })) });
    const { json } = await call(body(), ON, h);
    assert.equal(json.code, "ai_unavailable", JSON.stringify(reply));
  }
});

test("a strong-answer example and a follow-up question are returned separately; the example may name credentials", async () => {
  const reply = {
    coaching: "TEST-ONLY: name the units and what you did to them.",
    example: "TEST-ONLY example: EPA 608 Universal. Recovered refrigerant and replaced capacitors on 30 RTUs.",
    followUp: "TEST-ONLY: what did you do most on those units?",
    suggestions: [],
  };
  const h = harness({ geminiFetch: geminiReply(JSON.stringify(reply)) });
  const { json } = await call(body(), ON, h);
  assert.deepEqual(json, { ok: true, ...reply });
});

test("unknown request fields are refused, and contact-looking ones in any case are refused as contact", async () => {
  for (const [extra, code] of [
    [{ Phone: "555-0100" }, "contact_not_accepted"],
    [{ EMAIL: "x" }, "contact_not_accepted"],
    [{ contactInfo: { phone: "555-0100" } }, "contact_not_accepted"],
    [{ homeAddress: "x" }, "contact_not_accepted"],
    [{ favouriteColour: "blue" }, "bad_request"],
  ] as const) {
    const { status, json, h } = await call(body(extra));
    assert.equal(status, 400, JSON.stringify(extra));
    assert.equal(json.code, code, JSON.stringify(extra));
    assert.deepEqual(h.modelCalls, []);
  }
});

test("the prompt follows ADR-0005 (18+) and lists only the kinds the code keeps", async () => {
  const { coachSystemPrompt } = await import("../worker/interview-coach-prompt");
  assert.equal(/16|under 18/.test(coachSystemPrompt("skills")), false);
  assert.ok(coachSystemPrompt("skills").includes('"tool", "equipment", "technicalSkill", "software", "safety"'));
  assert.ok(coachSystemPrompt("target-job").includes('"targetTitle"'));
});

// ---- Work history: duty coaching (ticket #463) ----------------------------

/** TEST-ONLY: a Customer at the work-history step describing one job's duties. */
function dutyBody(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return body({
    step: "work-history",
    facts: [
      { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
      { kind: "experienceLevel", value: "1–2 years", provenance: "customer_stated" },
      { kind: "duty", value: "Refrigerant recovery", provenance: "customer_stated" },
    ],
    answer: "I fixed stuff on rooftop units",
    ...extra,
  });
}

function dutyReply(suggestions: Array<{ kind: string; value: string }>, followUp: string | null = "TEST-ONLY: what was wrong with them?"): typeof fetch {
  return geminiReply(JSON.stringify({ coaching: "TEST-ONLY: say what you fixed.", ...(followUp ? { followUp } : {}), suggestions }));
}

test("work history: a vague duty gets one follow-up and at most three rewordings, each passing the Suggestion check", async () => {
  const { checkSuggestion } = await import("../worker/interview-suggestion-check");
  const h = harness({
    geminiFetch: dutyReply([
      { kind: "duty", value: "Fixed rooftop units" },
      { kind: "duty", value: "Repaired rooftop units for 3 years" },
      { kind: "duty", value: "Repaired rooftop units at Polar Air LLC" },
      { kind: "duty", value: "Fixed stuff on rooftop units" },
      { kind: "duty", value: "Refrigerant recovery on rooftop units" },
      { kind: "duty", value: "Repaired rooftop units" },
    ]),
  });
  const { status, json } = await call(dutyBody(), ON, h);
  assert.equal(status, 200);
  assert.equal(json.followUp, "TEST-ONLY: what was wrong with them?");
  const kept = json.suggestions as Array<{ kind: string; value: string }>;
  assert.equal(kept.length, 3);
  const evidence = ["Refrigerant recovery", "I fixed stuff on rooftop units"];
  for (const suggestion of kept) {
    assert.equal(suggestion.kind, "duty");
    assert.ok(checkSuggestion(evidence, suggestion.value).ok, suggestion.value);
  }
  assert.equal(kept.some((s) => /3|Polar/.test(s.value)), false);
});

test("work history: a reply without exactly one follow-up question counts as a model failure", async () => {
  const both = harness({
    geminiFetch: dutyReply([{ kind: "duty", value: "Fixed rooftop units" }], null),
    anthropicFetch: claudeReply(JSON.stringify({ coaching: "TEST-ONLY coaching.", suggestions: [] })),
  });
  const { json } = await call(dutyBody(), ON, both);
  assert.equal(json.ok, false);
  assert.equal(json.message, "Coach unavailable, retry.");
});

test("work history: only duty rewordings are kept; tools, titles and certifications are dropped", async () => {
  const h = harness({
    geminiFetch: dutyReply([
      { kind: "tool", value: "Rooftop units" },
      { kind: "targetTitle", value: "Rooftop Technician" },
      { kind: "certification", value: "EPA 608" },
      { kind: "duty", value: "Fixed rooftop units" },
    ]),
  });
  const { json } = await call(dutyBody(), ON, h);
  assert.deepEqual(json.suggestions, [{ kind: "duty", value: "Fixed rooftop units" }]);
});

test("work history: a To-confirm duty is not evidence", async () => {
  const h = harness({ geminiFetch: dutyReply([{ kind: "duty", value: "Refrigerant recovery on rooftop units" }]) });
  const { json } = await call(dutyBody({
    facts: [
      { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
      { kind: "duty", value: "Refrigerant recovery", provenance: "to_confirm" },
    ],
    answer: "rooftop units",
  }), ON, h);
  assert.deepEqual(json.suggestions, []);
});

test("work history: employers, job titles and dates are never accepted, so they never reach the model", async () => {
  for (const kind of ["employer", "jobTitle", "startDate", "endDate", "education"]) {
    const { status, h } = await call(dutyBody({
      facts: [
        { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
        { kind, value: "TEST-ONLY value", provenance: "customer_stated" },
      ],
    }));
    assert.equal(status, 400, kind);
    assert.deepEqual(h.modelCalls, [], kind);
  }
});

test("a duty is evidence only at the work-history step", async () => {
  const h = harness({ geminiFetch: geminiReply(coachJson("TEST-ONLY.", [{ kind: "technicalSkill", value: "Refrigerant recovery" }])) });
  const { json } = await call(body({
    facts: [
      { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
      { kind: "duty", value: "Refrigerant recovery", provenance: "customer_stated" },
    ],
    answer: "",
  }), ON, h);
  assert.deepEqual(json.suggestions, []);
});

test("the work-history prompt asks for duty rewordings only", async () => {
  const { coachSystemPrompt } = await import("../worker/interview-coach-prompt");
  const prompt = coachSystemPrompt("work-history");
  assert.ok(prompt.includes('"duty"'));
  assert.ok(/up to 3/.test(prompt));
});

test("work history: a rewording may not add a tool or equipment from the skills step to this job", async () => {
  const h = harness({ geminiFetch: dutyReply([
    { kind: "duty", value: "Fixed rooftop units with recovery machine" },
    { kind: "duty", value: "Fixed rooftop units" },
  ]) });
  const { json } = await call(dutyBody({
    facts: [
      { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
      { kind: "tool", value: "Recovery machine", provenance: "customer_stated" },
    ],
  }), ON, h);
  assert.deepEqual(json.suggestions, [{ kind: "duty", value: "Fixed rooftop units" }]);
});

test("every Suggestion gets a verdict with a fixed reason code, for the on-demand eval (ticket #461)", () => {
  const parsed = parseCoachRequest(body());
  assert.ok(parsed.ok);
  // TEST-ONLY model suggestions.
  const verdicts = suggestionVerdicts(parsed.value, [
    { kind: "technicalSkill", value: "Repaired rooftop units" },
    { kind: "certification", value: "EPA 608 Universal" },
    { kind: "technicalSkill", value: "Repaired rooftop units" },
    { kind: "technicalSkill", value: "Repaired 40 rooftop units" },
    { kind: "technicalSkill", value: "Repaired rooftop units for Polar Air LLC" },
  ]);
  assert.deepEqual(verdicts, [
    { kind: "technicalSkill", accepted: true },
    { kind: "certification", accepted: false, reason: "wrong_kind" },
    { kind: "technicalSkill", accepted: false, reason: "duplicate" },
    { kind: "technicalSkill", accepted: false, reason: "added_number" },
    { kind: "technicalSkill", accepted: false, reason: "added_employer" },
  ]);
});

// ---- One follow-up question per job (ticket #476, owner decision 2026-12-21) ----

test("work history: once the job's question was asked, a reply needs no follow-up and any follow-up is dropped", async () => {
  const without = harness({ geminiFetch: dutyReply([{ kind: "duty", value: "Fixed rooftop units" }], null) });
  const first = await call(dutyBody({ followUpAsked: true }), ON, without);
  assert.equal(first.status, 200);
  assert.equal(first.json.ok, true, "no follow-up is required once asked");
  assert.equal("followUp" in first.json, false);
  assert.deepEqual(first.json.suggestions, [{ kind: "duty", value: "Fixed rooftop units" }]);

  const withOne = harness({ geminiFetch: dutyReply([{ kind: "duty", value: "Fixed rooftop units" }]) });
  const second = await call(dutyBody({ followUpAsked: true }), ON, withOne);
  assert.equal(second.json.ok, true);
  assert.equal("followUp" in second.json, false, "a second question for the same job is never shown");
});

// Characterization test: this already passed on main before #476/#477; it pins existing behaviour the change relies on.
test("work history: the first reply for a job still must ask its one question", async () => {
  const h = harness({ geminiFetch: dutyReply([{ kind: "duty", value: "Fixed rooftop units" }], null) });
  const { json } = await call(dutyBody({ followUpAsked: false }), ON, h);
  assert.equal(json.coachUnavailable, true);
});

test("followUpAsked is only a yes/no for the work-history step", async () => {
  for (const [payload, label] of [
    [dutyBody({ followUpAsked: "yes" }), "not a boolean"],
    [body({ followUpAsked: true }), "not the work-history step"],
  ] as const) {
    const { status } = await call(payload as Record<string, unknown>);
    assert.equal(status, 400, label);
  }
});

test("the prompt tells the model not to ask again once the job's question was asked", async () => {
  const { coachSystemPrompt } = await import("../worker/interview-coach-prompt");
  const first = coachSystemPrompt("work-history");
  const later = coachSystemPrompt("work-history", { followUpAsked: true });
  assert.match(first, /Ask exactly one follow-up question/);
  assert.doesNotMatch(later, /Ask exactly one follow-up question/);
  assert.match(later, /do not ask another question/i);
  const h = harness({ geminiFetch: dutyReply([], null) });
  await call(dutyBody({ followUpAsked: true }), ON, h);
  assert.match(h.bodies.join("\n"), /do not ask another question/i);
});

// Characterization test: this already passed on main before #476/#477; it pins existing behaviour the change relies on.
test("the Coach refuses an education fact: schooling is never sent to the model (ticket #477)", async () => {
  const h = harness();
  const { status } = await call(body({ facts: [
    { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
    { kind: "education", value: "TEST-ONLY Testville High School", provenance: "customer_stated" },
  ] }), ON, h);
  assert.equal(status, 400);
  assert.deepEqual(h.modelCalls, []);
});

// ---------------------------------------------------------------- suggestion wording (#481)

test("the skills and work-history prompts tell the model which words a suggestion may use (#481)", async () => {
  const { COACH_STEPS: steps, PLAIN_VERBS, coachSystemPrompt } = await import("../worker/interview-coach-prompt");
  const prompts = [coachSystemPrompt("skills"), coachSystemPrompt("work-history"), coachSystemPrompt("work-history", { followUpAsked: true })];
  for (const prompt of prompts) {
    assert.match(prompt, /WORDING RULE/);
    for (const verb of PLAIN_VERBS) assert.ok(prompt.includes(verb), verb);
    assert.match(prompt, /return an empty suggestions list/i, "a thin answer is never padded");
  }
  for (const step of steps.filter((item) => item !== "skills" && item !== "work-history")) {
    assert.doesNotMatch(coachSystemPrompt(step), /WORDING RULE/, `${step} keeps its own rules`);
  }
});

test("everything the prompt calls acceptable passes the real Suggestion check, and its bad example does not (#481)", async () => {
  const { PLAIN_VERBS, WORDING_EXAMPLE, coachSystemPrompt } = await import("../worker/interview-coach-prompt");
  const { checkSuggestion } = await import("../worker/interview-suggestion-check");
  for (const verb of PLAIN_VERBS) {
    assert.deepEqual(checkSuggestion(["boiler"], `${verb} the boiler`), { ok: true }, verb);
  }
  const evidence = [WORDING_EXAMPLE.tapped, WORDING_EXAMPLE.answer];
  for (const good of WORDING_EXAMPLE.good) assert.deepEqual(checkSuggestion(evidence, good), { ok: true }, good);
  for (const bad of WORDING_EXAMPLE.bad) assert.equal(checkSuggestion(evidence, bad).ok, false, bad);
  const prompt = coachSystemPrompt("work-history");
  for (const line of [WORDING_EXAMPLE.tapped, WORDING_EXAMPLE.answer, ...WORDING_EXAMPLE.good, ...WORDING_EXAMPLE.bad]) assert.ok(prompt.includes(line), line);
});

test("the prompt example is not one of the eval cases, so the eval stays a fair test (#481)", async () => {
  const { WORDING_EXAMPLE } = await import("../worker/interview-coach-prompt");
  const { EVAL_CASES } = await import("../evals/interview-coach/eval-core");
  for (const item of EVAL_CASES) {
    assert.notEqual(item.answer, WORDING_EXAMPLE.answer);
    assert.ok(!item.facts.some((fact) => fact.value === WORDING_EXAMPLE.tapped), item.id);
  }
});
