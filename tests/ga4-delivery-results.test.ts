import assert from "node:assert/strict";
import test from "node:test";

import { handleResumeBuilderRoute } from "../worker/resume-builder";
import { ga4DeliveryResultsBreakdown, recordGa4DeliveryResult } from "../worker/resume-builder-base";
import { DEFAULT_GA4_MEASUREMENT_ID, ga4FunnelEvent, sendGa4Event } from "../worker/ga4-measurement-protocol";
import { sqliteD1 } from "./helpers/sqlite-d1";

const API_SECRET = "mp-test-secret";
const GA_COOKIES = "_ga=GA1.1.1234567890.1700000000; _ga_PHLN0C7BWF=GS2.1.s1760650000$o4$g1$t1760650100$j0$l0$h0";
const AGENT1_SECRET = "agent1-test-secret-abcdefghijklmnopqrstuvwxyz-123456";

type ResultRow = { event_name: string; result: string; http_status: number | null };

function funnelPost(body: Record<string, unknown>, headers: Record<string, string> = {}): Request {
  return new Request("https://tradehustl3.com/api/resume-builder/funnel-events", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function respondWith(answer: () => Response | Promise<Response>) {
  const calls: string[] = [];
  const fetchImpl = (async (url: string | URL | Request) => {
    calls.push(String(url));
    return answer();
  }) as typeof fetch;
  return { calls, fetchImpl };
}

function context() {
  const pending: Promise<unknown>[] = [];
  return { ctx: { waitUntil: (promise: Promise<unknown>) => { pending.push(promise); } }, settle: () => Promise.all(pending) };
}

async function deliver(answer: () => Response | Promise<Response>) {
  const { fetchImpl } = respondWith(answer);
  const { ctx, settle } = context();
  const seen: Array<[string, number | null]> = [];
  const event = ga4FunnelEvent("resume_builder_start");
  assert.ok(event);
  const scheduled = sendGa4Event({ clientId: "1234567890.1700000000", sessionId: "1760650000" }, event, {
    context: ctx,
    config: { GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
    fetchImpl,
    onResult: (result, httpStatus) => { seen.push([result, httpStatus]); },
  });
  await settle();
  return { scheduled, seen };
}

test("the sender reports what Google actually answered, once per request", async (t) => {
  t.mock.method(console, "warn", () => {});
  assert.deepEqual((await deliver(() => new Response(null, { status: 204 }))).seen, [["accepted", 204]]);
  assert.deepEqual((await deliver(() => new Response("no", { status: 403 }))).seen, [["rejected", 403]]);
  assert.deepEqual((await deliver(() => { throw new TypeError("network down"); })).seen, [["failed", null]]);
});

test("a failing result handler never breaks delivery", async (t) => {
  t.mock.method(console, "warn", () => {});
  const { fetchImpl, calls } = respondWith(() => new Response(null, { status: 204 }));
  const { ctx, settle } = context();
  const event = ga4FunnelEvent("resume_builder_start");
  assert.ok(event);
  const scheduled = sendGa4Event({ clientId: "1.2", sessionId: null }, event, {
    context: ctx,
    config: { GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
    fetchImpl,
    onResult: () => { throw new Error("db down"); },
  });
  assert.equal(scheduled, true);
  await assert.doesNotReject(settle());
  assert.equal(calls.length, 1);
});

test("a forwarded funnel event records one delivery result after Google answers", async () => {
  const { DB, sqlite } = sqliteD1();
  const { calls, fetchImpl } = respondWith(() => new Response(null, { status: 204 }));
  const { ctx, settle } = context();
  const response = await handleResumeBuilderRoute(
    funnelPost({ eventName: "resume_builder_start", anonymousId: "anon-1", analyticsConsent: true }, { Cookie: GA_COOKIES }),
    { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
    { recoveryContext: ctx, ga4Fetch: fetchImpl },
  );
  await settle();
  assert.equal(response?.status, 201);
  assert.equal(calls.length, 1);
  const rows = sqlite.prepare("SELECT event_name, result, http_status FROM ga4_delivery_results").all() as ResultRow[];
  assert.deepEqual(rows.map((row) => ({ ...row })), [{ event_name: "resume_builder_start", result: "accepted", http_status: 204 }]);
  const outcomes = sqlite.prepare("SELECT outcome FROM ga4_delivery_outcomes").all() as Array<{ outcome: string }>;
  assert.deepEqual(outcomes.map((row) => row.outcome), ["sent"], "the send decision is still recorded once");
});

test("events that are not forwarded record no delivery result", async () => {
  const { DB, sqlite } = sqliteD1();
  const { calls, fetchImpl } = respondWith(() => new Response(null, { status: 204 }));
  const { ctx, settle } = context();
  for (const [body, headers] of [
    [{ analyticsConsent: false }, { Cookie: GA_COOKIES }],
    [{ analyticsConsent: true }, {}],
  ] as Array<[Record<string, unknown>, Record<string, string>]>) {
    await handleResumeBuilderRoute(
      funnelPost({ eventName: "resume_builder_start", anonymousId: "anon-1", ...body }, headers),
      { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
      { recoveryContext: ctx, ga4Fetch: fetchImpl },
    );
  }
  await settle();
  assert.equal(calls.length, 0);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM ga4_delivery_results").get() as { n: number }).n, 0);
});

test("GA4 delivery and funnel recording still work when migration 0014 has not been applied", async (t) => {
  const warnings: unknown[] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => { warnings.push(args[0]); });
  const { DB, sqlite } = sqliteD1();
  sqlite.exec("DROP TABLE ga4_delivery_results");
  const { calls, fetchImpl } = respondWith(() => new Response(null, { status: 204 }));
  const { ctx, settle } = context();
  const response = await handleResumeBuilderRoute(
    funnelPost({ eventName: "resume_builder_start", anonymousId: "anon-1", analyticsConsent: true }, { Cookie: GA_COOKIES }),
    { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
    { recoveryContext: ctx, ga4Fetch: fetchImpl },
  );
  await settle();
  assert.equal(response?.status, 201);
  assert.equal(calls.length, 1, "GA4 delivery is unaffected");
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events").get() as { n: number }).n, 1);
  assert.ok(warnings.some((entry) => (entry as { event?: string })?.event === "ga4_delivery_result_not_recorded"));
});

test("recordGa4DeliveryResult never throws and drops impossible status numbers", async () => {
  const failing = { prepare() { throw new Error("db down"); } } as unknown as D1Database;
  await assert.doesNotReject(recordGa4DeliveryResult(failing, "resume_builder_start", "accepted", 204));
  const { DB, sqlite } = sqliteD1();
  await recordGa4DeliveryResult(DB, "resume_builder_start", "rejected", 9999);
  const row = sqlite.prepare("SELECT http_status FROM ga4_delivery_results").get() as { http_status: number | null };
  assert.equal(row.http_status, null);
});

test("the database rejects result labels outside the fixed set", () => {
  const { sqlite } = sqliteD1();
  assert.throws(() => sqlite.prepare(
    "INSERT INTO ga4_delivery_results (event_name, result, http_status, occurred_at) VALUES ('resume_builder_start', 'sent', 204, '2026-11-02T00:00:00.000Z')",
  ).run());
});

test("results breakdown aggregates by result, event and rejected status, and is null without the table", async () => {
  const { DB, sqlite } = sqliteD1();
  const insert = sqlite.prepare("INSERT INTO ga4_delivery_results (event_name, result, http_status, occurred_at) VALUES (?, ?, ?, ?)");
  insert.run("resume_builder_start", "accepted", 204, "2026-10-30T10:00:00.000Z");
  insert.run("resume_builder_start", "accepted", 204, "2026-10-30T11:00:00.000Z");
  insert.run("resume_builder_start", "rejected", 403, "2026-10-31T11:00:00.000Z");
  insert.run("purchase", "failed", null, "2026-10-31T12:00:00.000Z");
  insert.run("resume_builder_start", "accepted", 204, "2026-11-02T00:00:00.000Z"); // end boundary
  insert.run("resume_builder_start", "accepted", 204, "2026-10-20T00:00:00.000Z"); // before window

  const start = "2026-10-26T00:00:00.000Z", end = "2026-11-02T00:00:00.000Z";
  assert.deepEqual(await ga4DeliveryResultsBreakdown(DB, start, end, "<"), {
    total: 4,
    byResult: { accepted: 2, rejected: 1, failed: 1 },
    byEvent: {
      resume_builder_start: { accepted: 2, rejected: 1 },
      purchase: { failed: 1 },
    },
    rejectedStatuses: { "403": 1 },
  });
  assert.equal((await ga4DeliveryResultsBreakdown(DB, start, end, "<="))?.total, 5);

  sqlite.exec("DROP TABLE ga4_delivery_results");
  assert.equal(await ga4DeliveryResultsBreakdown(DB, start, end, "<"), null);
});

test("Agent 1 snapshot reports delivery results and the destination without the secret", async () => {
  const { DB } = sqliteD1();
  const { fetchImpl } = respondWith(() => new Response(null, { status: 204 }));
  const { ctx, settle } = context();
  await handleResumeBuilderRoute(
    funnelPost({ eventName: "resume_builder_start", anonymousId: "anon-1", analyticsConsent: true }, { Cookie: GA_COOKIES }),
    { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
    { recoveryContext: ctx, ga4Fetch: fetchImpl },
  );
  await settle();
  const response = await handleResumeBuilderRoute(
    new Request("https://tradehustl3.com/api/resume-builder/internal/agent1/funnel-snapshot?window=24h", {
      headers: { Authorization: `Bearer ${AGENT1_SECRET}` },
    }),
    { DB, AGENT1_FUNNEL_SECRET: AGENT1_SECRET, GA4_MEASUREMENT_PROTOCOL_API_SECRET: API_SECRET },
  );
  assert.equal(response?.status, 200);
  const body = await response!.text();
  assert.equal(body.includes(API_SECRET), false, "the API secret value never appears");
  const payload = JSON.parse(body) as {
    counts: Record<string, number>;
    ga4DeliveryResults: { total: number; byResult: Record<string, number> } | null;
    ga4Destination: { measurementId: string; apiSecretConfigured: boolean };
  };
  assert.equal("ga4DeliveryResults" in payload.counts, false, "A01 bridge count keys are unchanged");
  assert.equal(payload.ga4DeliveryResults?.total, 1);
  assert.equal(payload.ga4DeliveryResults?.byResult.accepted, 1);
  assert.deepEqual(payload.ga4Destination, { measurementId: DEFAULT_GA4_MEASUREMENT_ID, apiSecretConfigured: true });
});
