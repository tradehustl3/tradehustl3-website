import assert from "node:assert/strict";
import test from "node:test";
import { analyticsDeliveryHealth } from "../worker/analytics-health";
import { sqliteD1 } from "./helpers/sqlite-d1";

const now = Date.parse("2026-12-06T12:00:00Z");
const config = { GA4_MEASUREMENT_PROTOCOL_API_SECRET: "test-secret" };
function setup() {
  const { DB, sqlite } = sqliteD1();
  const attempt = (outcome = "sent", secondsAgo = 120) => sqlite.prepare("INSERT INTO ga4_delivery_outcomes(event_name,outcome,occurred_at) VALUES ('resume_builder_start',?,?)").run(outcome, new Date(now - secondsAgo * 1000).toISOString());
  const result = (value = "accepted", secondsAgo = 119) => sqlite.prepare("INSERT INTO ga4_delivery_results(event_name,result,http_status,occurred_at) VALUES ('resume_builder_start',?,NULL,?)").run(value, new Date(now - secondsAgo * 1000).toISOString());
  return { DB, sqlite, attempt, result };
}

test("configuration alone never reports successful delivery", async () => {
  const { DB } = setup();
  const health = await analyticsDeliveryHealth(DB, config, now);
  assert.equal(health.status, "degraded");
  assert.equal(health.reason, "no_recent_delivery");
  assert.equal(health.reportIngestion, "unverified");
});

test("recent HTTP acceptance is distinct from GA4 report ingestion", async () => {
  const { DB, attempt, result } = setup(); attempt(); result();
  const health = await analyticsDeliveryHealth(DB, config, now);
  assert.equal(health.status, "ok"); assert.equal(health.reason, "transport_accepted");
  assert.equal(health.accepted, 1); assert.equal(health.reportIngestion, "unverified");
  assert.ok(!JSON.stringify(health).includes(config.GA4_MEASUREMENT_PROTOCOL_API_SECRET));
});

for (const failure of ["failed", "rejected"]) test(`${failure} deliveries degrade health even with the secret configured`, async () => {
  const { DB, attempt, result } = setup(); attempt(); result(failure);
  const health = await analyticsDeliveryHealth(DB, config, now);
  assert.equal(health.status, "degraded"); assert.equal(health.reason, "delivery_failed");
  assert.equal(health.failed + health.rejected, 1);
});

test("a send with no result is flagged after the grace period", async () => {
  const { DB, attempt } = setup(); attempt();
  const health = await analyticsDeliveryHealth(DB, config, now);
  assert.equal(health.reason, "results_missing"); assert.equal(health.missingResults, 1);
});

test("an in-flight send is not counted as a lost delivery", async () => {
  const { DB, attempt } = setup(); attempt("sent", 5);
  const health = await analyticsDeliveryHealth(DB, config, now);
  assert.equal(health.missingResults, 0); assert.equal(health.reason, "no_recent_delivery");
});

test("opt-outs, stale events and future timestamps never count as delivery failures", async () => {
  const { DB, attempt, result } = setup();
  attempt("no_consent"); attempt("no_ga_cookie"); attempt("sent", 86401); result("failed", 86401); result("failed", -120);
  const health = await analyticsDeliveryHealth(DB, config, now);
  assert.equal(health.reason, "no_recent_delivery"); assert.equal(health.attempts, 0); assert.equal(health.failed, 0);
});

test("missing migrations degrade monitoring without failing the customer request", async () => {
  const { DB, sqlite } = setup(); sqlite.exec("DROP TABLE ga4_delivery_results");
  const health = await analyticsDeliveryHealth(DB, config, now);
  assert.equal(health.reason, "monitoring_unavailable"); assert.equal(health.status, "degraded");
});
