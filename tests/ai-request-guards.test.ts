/**
 * Shared guards for routes that call a live AI model (ticket #455, spec #454).
 * The help bot and the interview Coach both use them, each with its own bucket
 * names and daily-cap setting. TEST-ONLY DATA: the IP, texts and limits below are
 * synthetic.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  checkAiRequestLimits,
  dailyCapFrom,
  emailsIn,
  removeEmails,
  scrubPersonalDetails,
  type AiRequestLimits,
} from "../worker/ai-request-guards";

const COACH: AiRequestLimits = {
  name: "interview_coach",
  perVisitorPer10Min: 20,
  perVisitorPerDay: 80,
  dailyCap: 300,
};

type Call = { bucket: string; limit: number; windowSeconds: number };
function deps(allow: (bucket: string) => boolean = () => true) {
  const calls: Call[] = [];
  const logs: { event: string; severity: string; detail: Record<string, string | number | boolean> }[] = [];
  return {
    calls,
    logs,
    checkRateLimit: async (bucket: string, limit: number, windowSeconds: number) => {
      calls.push({ bucket, limit, windowSeconds });
      return allow(bucket);
    },
    sha256Hex: async (value: string) => `hash(${value})`,
    logEvent: (event: string, severity: "info" | "warning" | "error", detail: Record<string, string | number | boolean>) => {
      logs.push({ event, severity, detail });
    },
  };
}

test("another route gets its own buckets, keyed on a hash of the IP, and its own daily cap", async () => {
  const d = deps();
  assert.deepEqual(await checkAiRequestLimits("203.0.113.7", COACH, d), { ok: true });
  assert.deepEqual(d.calls, [
    { bucket: "interview_coach_10m:hash(interview-coach:203.0.113.7)", limit: 20, windowSeconds: 600 },
    { bucket: "interview_coach_day:hash(interview-coach:203.0.113.7)", limit: 80, windowSeconds: 86_400 },
    { bucket: "interview_coach_global_day", limit: 300, windowSeconds: 86_400 },
  ]);
  assert.deepEqual(d.logs, []);
});

test("a visitor over the limit is refused before the site-wide cap is touched, and the log has no IP", async () => {
  const d = deps((bucket) => !bucket.startsWith("interview_coach_10m:"));
  assert.deepEqual(await checkAiRequestLimits("203.0.113.7", COACH, d), { ok: false, code: "rate_limited" });
  assert.equal(d.calls.some((c) => c.bucket === "interview_coach_global_day"), false);
  assert.deepEqual(d.logs, [{ event: "interview_coach_rate_limited", severity: "info", detail: { scope: "visitor" } }]);
  assert.equal(JSON.stringify(d.logs).includes("203.0.113.7"), false);
});

test("the site-wide daily cap refuses with its own code", async () => {
  const d = deps((bucket) => bucket !== "interview_coach_global_day");
  assert.deepEqual(await checkAiRequestLimits("203.0.113.7", COACH, d), { ok: false, code: "daily_cap" });
  assert.deepEqual(d.logs, [{ event: "interview_coach_daily_cap", severity: "warning", detail: { cap: 300 } }]);
});

test("a daily-cap setting that is not a positive whole number falls back to the default", () => {
  assert.equal(dailyCapFrom("250", 400), 250);
  for (const bad of [undefined, "", "0", "-5", "2.5", "lots"]) assert.equal(dailyCapFrom(bad, 400), 400, String(bad));
});

test("personal details are removed before text reaches a model", () => {
  const scrubbed = scrubPersonalDetails("Email test@example.invalid, call 555-010-0100, ssn 123-45-6789. EPA 608 since 2019.");
  for (const gone of ["test@example.invalid", "555-010-0100", "123-45-6789"]) assert.equal(scrubbed.includes(gone), false, gone);
  assert.ok(scrubbed.includes("EPA 608 since 2019"));
});

// Regression tests from the #455 code review.

test("a daily-cap setting given as a number does not crash, and the old parsing is kept for odd text", () => {
  assert.equal(dailyCapFrom(250 as unknown as string, 400), 250);
  assert.equal(dailyCapFrom(" 250 ", 400), 250);
  // Same as the help bot has always done: Number() reads these forms.
  assert.equal(dailyCapFrom("1e3", 400), 1000);
  assert.equal(dailyCapFrom("0x10", 400), 16);
});

test("finding and removing emails gives the same answer on every call", () => {
  const text = "Write to help@example.invalid or test@example.invalid.";
  assert.deepEqual(emailsIn(text), ["help@example.invalid", "test@example.invalid"]);
  assert.deepEqual(emailsIn(text), ["help@example.invalid", "test@example.invalid"]);
  assert.equal(removeEmails(text), "Write to  or .");
});

test("a per-session limit runs after the visitor limits and before the site-wide cap, keyed on a hash", async () => {
  const withSession: AiRequestLimits = { ...COACH, perSession: { key: "session-abc", limit: 30, windowSeconds: 86_400 } };
  const d = deps();
  assert.deepEqual(await checkAiRequestLimits("203.0.113.7", withSession, d), { ok: true });
  assert.deepEqual(d.calls.map((c) => c.bucket), [
    "interview_coach_10m:hash(interview-coach:203.0.113.7)",
    "interview_coach_day:hash(interview-coach:203.0.113.7)",
    "interview_coach_session:hash(interview-coach-session:session-abc)",
    "interview_coach_global_day",
  ]);
  assert.equal(d.calls[2].limit, 30);
});

test("a session over its limit is refused without using up the site-wide cap, and the log has no session key", async () => {
  const withSession: AiRequestLimits = { ...COACH, perSession: { key: "session-abc", limit: 30, windowSeconds: 86_400 } };
  const d = deps((bucket) => !bucket.startsWith("interview_coach_session:"));
  assert.deepEqual(await checkAiRequestLimits("203.0.113.7", withSession, d), { ok: false, code: "rate_limited" });
  assert.equal(d.calls.some((c) => c.bucket === "interview_coach_global_day"), false);
  assert.deepEqual(d.logs, [{ event: "interview_coach_rate_limited", severity: "info", detail: { scope: "session" } }]);
  assert.equal(JSON.stringify(d.logs).includes("session-abc"), false);
});

test("SSN-like numbers with spaces or no separators are removed too", () => {
  for (const ssn of ["123 45 6789", "123456789", "123.45.6789"]) {
    assert.equal(scrubPersonalDetails(`ssn ${ssn} please`).includes(ssn), false, ssn);
  }
  assert.ok(scrubPersonalDetails("EPA 608, 2019, 40 units").includes("EPA 608, 2019, 40 units"));
});
