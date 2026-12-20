/**
 * Shared guards for routes that call a live AI model (ticket #455, spec #454).
 * The help bot and the interview Coach both use them, each with its own bucket
 * names and daily-cap setting. TEST-ONLY DATA: the IP, texts and limits below are
 * synthetic.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { checkAiRequestLimits, dailyCapFrom, scrubPersonalDetails, type AiRequestLimits } from "../worker/ai-request-guards";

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
