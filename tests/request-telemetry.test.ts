import assert from "node:assert/strict";
import { test } from "node:test";
import { reportRequestFailure } from "../worker/request-telemetry";

test("website 5xx logs fixed groups, without raw paths or customer IDs", (t) => {
  const log = t.mock.method(console, "error", () => {});
  reportRequestFailure("/api/resume-builder/resumes/private-id", 401, performance.now());
  reportRequestFailure("/api/resume-builder/resumes/private-id", 502, performance.now());
  reportRequestFailure("/api/stripe/webhook", 503, performance.now());
  reportRequestFailure("/private/path", 500, performance.now());
  assert.equal(log.mock.callCount(), 3);
  const events = log.mock.calls.map((call) => call.arguments[0]);
  assert.deepEqual(events.map((event) => [event.area, event.status]), [
    ["resume", 502], ["payment", 503], ["page", 500],
  ]);
  assert.ok(events.every((event) => event.duration_ms >= 0));
  assert.doesNotMatch(JSON.stringify(events), /private-id|private\/path/);
});
