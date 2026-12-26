/**
 * The interview screen's side of the Coach endpoint (ticket #462, ADR-0002,
 * ADR-0003, ADR-0005). The browser sends only the 18+ tap, the session ID, the
 * step, the Customer's settled facts and their typed answer; it shows coaching
 * only from a live Coach reply, and "Coach unavailable, retry." for anything else.
 *
 * TEST-ONLY DATA: every answer and every Coach reply below is synthetic, written
 * for these tests. No live model is called.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  COACH_STEPS,
  COACH_SUGGESTION_KINDS,
  COACH_UNAVAILABLE,
  INTERVIEW_COACH_PATH,
  askCoach,
  coachRequestBody,
  interviewSessionEnabled,
} from "../app/resume-builder/interview/coach-client";
import { INTERVIEW_COACH_ROUTE } from "../worker/interview-coach";
import { COACH_STEPS as WORKER_COACH_STEPS, SUGGESTION_KINDS } from "../worker/interview-coach-prompt";
import { interviewReducer, newInterview, type InterviewAction, type InterviewState } from "../app/resume-builder/interview/interview-state";

const TODAY = new Date(Date.UTC(2026, 11, 20));
const SESSION = "TESTONLYsession0123456789";

function run(actions: InterviewAction[]): InterviewState {
  return actions.reduce(interviewReducer, newInterview(TODAY));
}

const STATE = run([
  { type: "state", fact: { kind: "trade", value: "HVAC & Refrigeration" } },
  { type: "advance" },
  { type: "state", fact: { kind: "experienceLevel", value: "1–2 years" } },
  { type: "advance" },
  { type: "state", fact: { kind: "equipment", value: "RTUs" } },
  { type: "markUnsure", fact: { kind: "certification", value: "NATE" } },
]);

/** TEST-ONLY fetch stand-in that records the request and returns a canned reply. */
function fakeFetch(status: number, body: unknown) {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fn = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  };
  return { fn, calls };
}

test("the browser calls the same route, steps and suggestion kinds the worker serves", () => {
  assert.equal(INTERVIEW_COACH_PATH, INTERVIEW_COACH_ROUTE);
  assert.deepEqual([...COACH_STEPS], [...WORKER_COACH_STEPS]);
  for (const step of COACH_STEPS) assert.deepEqual([...COACH_SUGGESTION_KINDS[step]], [...SUGGESTION_KINDS[step]], step);
});

test("the request carries the 18+ tap, the step, settled facts and the typed answer only", () => {
  const body = coachRequestBody(STATE, { sessionId: SESSION, step: "skills", answer: "  TEST-ONLY I fixed stuff on rooftop units  " });
  assert.deepEqual(Object.keys(body).sort(), ["answer", "consent", "facts", "sessionId", "step"]);
  assert.deepEqual(body.consent, { adult: true, aiNotice: true });
  assert.equal(body.sessionId, SESSION);
  assert.equal(body.step, "skills");
  assert.equal(body.answer, "TEST-ONLY I fixed stuff on rooftop units");
  assert.deepEqual(body.facts, [
    { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
    { kind: "experienceLevel", value: "1–2 years", provenance: "customer_stated" },
    { kind: "equipment", value: "RTUs", provenance: "customer_stated" },
  ]);
});

test("To-confirm items, role facts and kinds the Coach does not take are never sent", () => {
  let state = interviewReducer(STATE, { type: "addRole" });
  const roleId = state.roles[0];
  state = interviewReducer(state, { type: "state", fact: { kind: "employer", value: "TEST-ONLY Cool Air LLC", roleId } });
  state = interviewReducer(state, { type: "state", fact: { kind: "education", value: "TEST-ONLY trade school" } });
  const sent = JSON.stringify(coachRequestBody(state, { sessionId: SESSION, step: "skills", answer: "" }));
  assert.doesNotMatch(sent, /NATE|Cool Air|trade school/);
});

test("a long answer is cut to what the Coach accepts", () => {
  const body = coachRequestBody(STATE, { sessionId: SESSION, step: "skills", answer: "x".repeat(900) });
  assert.equal(body.answer.length, 600);
});

test("a live Coach reply comes back with its coaching, example, follow-up and suggestions", async () => {
  const fetchFn = fakeFetch(200, {
    ok: true,
    coaching: "TEST-ONLY coaching: name the units you worked on.",
    example: "TEST-ONLY example: Replaced capacitors on RTUs.",
    followUp: "TEST-ONLY follow-up: Which parts did you replace?",
    suggestions: [{ kind: "technicalSkill", value: "Rooftop unit repair" }],
  });
  const result = await askCoach(coachRequestBody(STATE, { sessionId: SESSION, step: "skills", answer: "TEST-ONLY answer" }), fetchFn.fn);
  assert.deepEqual(result, {
    status: "ok",
    coaching: "TEST-ONLY coaching: name the units you worked on.",
    example: "TEST-ONLY example: Replaced capacitors on RTUs.",
    followUp: "TEST-ONLY follow-up: Which parts did you replace?",
    suggestions: [{ kind: "technicalSkill", value: "Rooftop unit repair" }],
  });
  assert.equal(fetchFn.calls[0].url, INTERVIEW_COACH_PATH);
  assert.equal(fetchFn.calls[0].init?.method, "POST");
  assert.equal(new Headers(fetchFn.calls[0].init?.headers).get("Content-Type"), "application/json");
});

test("suggestions of a kind this step does not offer, or malformed ones, are dropped", async () => {
  const fetchFn = fakeFetch(200, {
    ok: true,
    coaching: "TEST-ONLY coaching.",
    suggestions: [
      { kind: "targetTitle", value: "TEST-ONLY Lead Tech" },
      { kind: "certification", value: "TEST-ONLY made-up cert" },
      { kind: "tool", value: 7 },
      "TEST-ONLY not an object",
      { kind: "tool", value: "Clamp meter" },
    ],
  });
  const result = await askCoach(coachRequestBody(STATE, { sessionId: SESSION, step: "skills", answer: "" }), fetchFn.fn);
  assert.equal(result.status, "ok");
  assert.deepEqual(result.status === "ok" ? result.suggestions : null, [{ kind: "tool", value: "Clamp meter" }]);
});

test("every failure shows 'Coach unavailable, retry.' and never any written-in-advance coaching", async () => {
  const failures: Array<[number, unknown]> = [
    [200, { ok: false, coachUnavailable: true, code: "ai_unavailable", message: "Coach unavailable, retry." }],
    [429, { ok: false, coachUnavailable: true, code: "rate_limited" }],
    [403, { ok: false, code: "consent_required" }],
    [404, { ok: false }],
    [500, "TEST-ONLY not json"],
    [200, { ok: true }],
    [200, { ok: true, coaching: "" }],
  ];
  for (const [status, body] of failures) {
    const result = await askCoach(coachRequestBody(STATE, { sessionId: SESSION, step: "skills", answer: "" }), fakeFetch(status, body).fn);
    assert.deepEqual(result, { status: "unavailable", message: COACH_UNAVAILABLE }, `${status} ${JSON.stringify(body)}`);
  }
  const offline = async () => { throw new TypeError("TEST-ONLY offline"); };
  assert.deepEqual(await askCoach(coachRequestBody(STATE, { sessionId: SESSION, step: "skills", answer: "" }), offline), {
    status: "unavailable",
    message: COACH_UNAVAILABLE,
  });
  assert.equal(COACH_UNAVAILABLE, "Coach unavailable, retry.");
});

test("the interview runs only when the worker says the session flag is on", async () => {
  assert.equal(await interviewSessionEnabled(fakeFetch(200, { ok: true, enabled: true }).fn), true);
  // Coach switched off but the session on: the interview runs and shows "Coach unavailable".
  assert.equal(await interviewSessionEnabled(fakeFetch(200, { ok: true, enabled: false }).fn), true);
  assert.equal(await interviewSessionEnabled(fakeFetch(404, { ok: false }).fn), false);
  assert.equal(await interviewSessionEnabled(fakeFetch(500, "TEST-ONLY").fn), false);
  assert.equal(await interviewSessionEnabled(async () => { throw new TypeError("TEST-ONLY offline"); }), false);
  const probe = fakeFetch(200, { ok: true, enabled: true });
  await interviewSessionEnabled(probe.fn);
  assert.equal(probe.calls[0].url, INTERVIEW_COACH_PATH);
  assert.equal(probe.calls[0].init?.method ?? "GET", "GET");
});

test("the trade always reaches the Coach, even after many taps and a changed trade", () => {
  let state = interviewReducer(STATE, { type: "dropFact", id: STATE.facts[0].id });
  for (let i = 0; i < 70; i += 1) state = interviewReducer(state, { type: "state", fact: { kind: "tool", value: `TEST-ONLY tool ${i}` } });
  state = interviewReducer(state, { type: "state", fact: { kind: "trade", value: "HVAC & Refrigeration" } });
  const body = coachRequestBody(state, { sessionId: SESSION, step: "skills", answer: "" });
  assert.equal(body.facts.length, 60);
  assert.deepEqual(body.facts[0], { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" });
});

test("work history: the Coach gets this job's settled duties and the typed answer, never its employer, title, dates, other jobs or contact", () => {
  let state = interviewReducer(interviewReducer(STATE, { type: "addRole" }), { type: "addRole" });
  const [job, other] = state.roles;
  const actions: InterviewAction[] = [
    { type: "state", fact: { kind: "employer", value: "TEST-ONLY Cool Air LLC", roleId: job } },
    { type: "state", fact: { kind: "jobTitle", value: "TEST-ONLY HVAC Helper", roleId: job } },
    { type: "state", fact: { kind: "startDate", value: "2023", roleId: job } },
    { type: "state", fact: { kind: "duty", value: "Refrigerant recovery", roleId: job } },
    { type: "markUnsure", fact: { kind: "duty", value: "TEST-ONLY unsure duty", roleId: job } },
    { type: "state", fact: { kind: "duty", value: "TEST-ONLY other job duty", roleId: other } },
    { type: "setContact", field: "fullName", value: "TEST-ONLY Pat Example" },
    { type: "setContact", field: "phone", value: "555-0100" },
    { type: "setContact", field: "cityState", value: "TEST-ONLY Austin, TX" },
  ];
  state = actions.reduce(interviewReducer, state);
  const body = coachRequestBody(state, { sessionId: SESSION, step: "work-history", answer: "I fixed stuff", roleId: job });
  assert.deepEqual(body.facts, [
    { kind: "trade", value: "HVAC & Refrigeration", provenance: "customer_stated" },
    { kind: "experienceLevel", value: "1–2 years", provenance: "customer_stated" },
    { kind: "equipment", value: "RTUs", provenance: "customer_stated" },
    { kind: "duty", value: "Refrigerant recovery", provenance: "customer_stated" },
  ]);
  assert.doesNotMatch(JSON.stringify(body), /Cool Air|HVAC Helper|2023|unsure duty|other job|Pat Example|555-0100|Austin/);
});

test("work history: duty rewordings come back; other kinds are dropped", async () => {
  const { fn } = fakeFetch(200, {
    ok: true,
    coaching: "TEST-ONLY coaching.",
    followUp: "TEST-ONLY what was wrong with them?",
    suggestions: [{ kind: "duty", value: "Fixed rooftop units" }, { kind: "tool", value: "Gauges" }],
  });
  const body = coachRequestBody(STATE, { sessionId: SESSION, step: "work-history", answer: "I fixed stuff", roleId: "r1" });
  const result = await askCoach(body, fn);
  assert.equal(result.status, "ok");
  if (result.status === "ok") assert.deepEqual(result.suggestions, [{ kind: "duty", value: "Fixed rooftop units" }]);
});

test("work history: the request says when this job's one question was already asked (ticket #476)", () => {
  const state = interviewReducer(STATE, { type: "addRole" });
  const job = state.roles[0];
  const asked = coachRequestBody(state, { sessionId: SESSION, step: "work-history", answer: "x", roleId: job, followUpAsked: true });
  assert.equal(asked.followUpAsked, true);
  const first = coachRequestBody(state, { sessionId: SESSION, step: "work-history", answer: "x", roleId: job, followUpAsked: false });
  assert.equal("followUpAsked" in first, false);
  const skills = coachRequestBody(state, { sessionId: SESSION, step: "skills", answer: "x", followUpAsked: true });
  assert.equal("followUpAsked" in skills, false, "only the work-history step carries it");
});

// Characterization test: this already passed on main before #476/#477; it pins existing behaviour the change relies on.
test("education is never sent to the Coach (ticket #477)", () => {
  const state = interviewReducer(STATE, { type: "state", fact: { kind: "education", value: "TEST-ONLY Testville High School diploma" } });
  for (const step of ["skills", "target-job", "work-history"] as const) {
    const body = coachRequestBody(state, { sessionId: SESSION, step, answer: "x" });
    assert.doesNotMatch(JSON.stringify(body), /Testville|education/, step);
  }
});
