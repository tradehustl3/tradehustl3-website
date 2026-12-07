import assert from "node:assert/strict";
import test from "node:test";
import { reportingExclusions } from "../worker/funnel-reporting-exclusions";
import { handleResumeBuilderRoute } from "../worker/resume-builder";
import { sqliteD1 } from "./helpers/sqlite-d1";

const secret = "exclusion-test-abcdefghijklmnopqrstuvwxyz-123456";
const ids = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"];

test("only exact UUIDs can be configured, with bounded size and deduplication", () => {
  assert.deepEqual(reportingExclusions(undefined), []);
  assert.deepEqual(reportingExclusions(JSON.stringify([...ids, ids[0]])), ids);
  for (const value of ['["2026-12-06"]', '"all"', '["%"]', '[null]', '{', JSON.stringify(Array(101).fill(ids[0]))]) assert.throws(() => reportingExclusions(value));
});

test("three configured test events leave reporting while every raw row and genuine event remains", async () => {
  const { DB, sqlite } = sqliteD1();
  const insert = sqlite.prepare("INSERT INTO funnel_events(event_id,event_name,session_id,occurred_at) VALUES (?,?,?,?)");
  const time = new Date().toISOString();
  for (const id of ids) insert.run(id, "resume_builder_start", "same-session-as-customer", time);
  insert.run("44444444-4444-4444-8444-444444444444", "resume_builder_start", "same-session-as-customer", time);
  const request = new Request("https://tradehustl3.com/api/resume-builder/internal/agent1/funnel-snapshot?window=24h", { headers: { Authorization: `Bearer ${secret}` } });
  const response = await handleResumeBuilderRoute(request, { DB, AGENT1_FUNNEL_SECRET: secret, FUNNEL_REPORTING_EXCLUDED_EVENT_IDS: JSON.stringify(ids) });
  assert.equal(response?.status, 200);
  const report = await response!.json() as { counts: { starts: number }; reporting: { configuredTestEventExclusions: number }; revenue: { verifiedRevenueCents: number } };
  assert.equal(report.counts.starts, 1); assert.equal(report.reporting.configuredTestEventExclusions, 3);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events").get() as { n: number }).n, 4);
  assert.equal(report.revenue.verifiedRevenueCents, 0);
  // Removing configuration restores the same data without a database change.
  const restored = await handleResumeBuilderRoute(request, { DB, AGENT1_FUNNEL_SECRET: secret });
  assert.equal(((await restored!.json()) as { counts: { starts: number } }).counts.starts, 4);
});

test("invalid server configuration and client-supplied exclusions cannot silently hide production events", async () => {
  const { DB } = sqliteD1();
  const request = new Request(`https://tradehustl3.com/api/resume-builder/internal/agent1/funnel-snapshot?exclude=${ids[0]}`, { headers: { Authorization: `Bearer ${secret}` } });
  const response = await handleResumeBuilderRoute(request, { DB, AGENT1_FUNNEL_SECRET: secret, FUNNEL_REPORTING_EXCLUDED_EVENT_IDS: "bad" });
  assert.equal(response?.status, 503);
  const unsigned = await handleResumeBuilderRoute(new Request(request.url), { DB, AGENT1_FUNNEL_SECRET: secret });
  assert.equal(unsigned?.status, 401);
});
