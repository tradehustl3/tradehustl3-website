import assert from "node:assert/strict";
import test from "node:test";

import { handleResumeBuilderRoute } from "../worker/resume-builder";
import {
  FUNNEL_EVENT_IP_LIMIT,
  FUNNEL_EVENT_MAX_BYTES,
} from "../worker/resume-builder-base";
import { sqliteD1 } from "./helpers/sqlite-d1";

const ENDPOINT = "https://tradehustl3.com/api/resume-builder/funnel-events";

function post(body: string, headers: Record<string, string> = {}): Request {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

const event = JSON.stringify({ eventName: "resume_builder_start", anonymousId: "anon-1", path: "/resume-builder" });

function rowCount(sqlite: ReturnType<typeof sqliteD1>["sqlite"]): number {
  return (sqlite.prepare("SELECT COUNT(*) AS n FROM funnel_events").get() as { n: number }).n;
}

test("funnel events from the site's own origin are recorded", async () => {
  const { DB, sqlite } = sqliteD1();
  const response = await handleResumeBuilderRoute(post(event, { Origin: "https://tradehustl3.com" }), { DB });
  assert.equal(response?.status, 201);
  assert.equal(rowCount(sqlite), 1);
});

test("funnel events from another site are rejected and not stored", async () => {
  const { DB, sqlite } = sqliteD1();
  const response = await handleResumeBuilderRoute(post(event, { Origin: "https://attacker.example" }), { DB });
  assert.equal(response?.status, 403);
  assert.equal(rowCount(sqlite), 0);
});

test("oversized funnel payloads are rejected before parsing", async () => {
  const { DB, sqlite } = sqliteD1();
  const big = JSON.stringify({ eventName: "resume_builder_start", path: "x".repeat(FUNNEL_EVENT_MAX_BYTES) });
  const response = await handleResumeBuilderRoute(post(big), { DB });
  assert.equal(response?.status, 413);
  assert.equal(rowCount(sqlite), 0);
});

test("a declared Content-Length over the cap is rejected", async () => {
  const { DB, sqlite } = sqliteD1();
  const response = await handleResumeBuilderRoute(
    post(event, { "Content-Length": String(FUNNEL_EVENT_MAX_BYTES + 1) }),
    { DB },
  );
  assert.equal(response?.status, 413);
  assert.equal(rowCount(sqlite), 0);
});

test("empty and malformed bodies still return 400", async () => {
  const { DB } = sqliteD1();
  assert.equal((await handleResumeBuilderRoute(post(""), { DB }))?.status, 400);
  assert.equal((await handleResumeBuilderRoute(post("{not json"), { DB }))?.status, 400);
  assert.equal((await handleResumeBuilderRoute(post("[1,2]"), { DB }))?.status, 400);
});

test("one IP is limited per window, other IPs are not affected", async () => {
  const { DB, sqlite } = sqliteD1();
  const ip = { "CF-Connecting-IP": "203.0.113.7" };
  for (let i = 0; i < FUNNEL_EVENT_IP_LIMIT; i += 1) {
    const response = await handleResumeBuilderRoute(post(event, ip), { DB });
    assert.equal(response?.status, 201, `event ${i + 1} should be recorded`);
  }
  const limited = await handleResumeBuilderRoute(post(event, ip), { DB });
  assert.equal(limited?.status, 429);
  assert.equal(rowCount(sqlite), FUNNEL_EVENT_IP_LIMIT);

  const other = await handleResumeBuilderRoute(post(event, { "CF-Connecting-IP": "198.51.100.4" }), { DB });
  assert.equal(other?.status, 201);

  const stored = sqlite.prepare("SELECT bucket FROM rate_limits").all() as Array<{ bucket: string }>;
  assert.ok(stored.every((row) => !row.bucket.includes("203.0.113.7")), "raw IPs are never stored");
});
