import test from "node:test";
import assert from "node:assert/strict";
import { recordBookSampleGa4Lead } from "../worker/ga4-book-sample-lead";
import { createMetaLeadTracker } from "../app/meta-pixel";
import { sqliteD1 } from "./helpers/sqlite-d1";
const cookies = "_ga=GA1.1.1234567890.1700000000; _ga_PHLN0C7BWF=GS2.1.s1760650000$o4$g1$t1760650100$j0$l0$h0";
const request = (headers: Record<string, string> = {}) => new Request("https://tradehustl3.com/api/subscribe", {headers: {Cookie: cookies, ...headers}});

test("accepted seven-page sample claims once per subscriber across concurrent replays and no email leaves Worker", async () => {
  const { DB, sqlite } = sqliteD1();
  const email = "private@example.com";
  sqlite.prepare("INSERT INTO subscribers(email,interest) VALUES(?,?)").run(email, "Book 7-Page Sample");
  const pending: Promise<unknown>[] = [], calls: unknown[] = [];
  const env = { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: "test-only" };
  const ctx = {waitUntil(promise: Promise<unknown>) { pending.push(promise); }};
  const fetchImpl = (async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return new Response(null, {status: 204});
  }) as typeof fetch;
  await Promise.all([
    recordBookSampleGa4Lead(request(), env, ctx, email, true, fetchImpl),
    recordBookSampleGa4Lead(request(), env, ctx, "Private@Example.com ", true, fetchImpl),
  ]);
  await recordBookSampleGa4Lead(request(), env, ctx, email, true, fetchImpl);
  await Promise.all(pending);
  assert.equal(calls.length, 1);
  assert.match(JSON.stringify(calls), /book_sample_lead_v2/);
  assert.doesNotMatch(JSON.stringify(calls), /private@example\.com/);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM subscribers WHERE book_sample_analytics_claimed_at IS NOT NULL").get() as {n:number}).n, 1);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM ga4_delivery_results WHERE event_name='book_sample_lead_v2'").get() as {n:number}).n, 1);
});

test("no consent, GPC, no session or smoke account does not claim or send; consented later acceptance still works", async () => {
  const { DB, sqlite } = sqliteD1();
  const email = "private@example.com";
  const smoke = "smoke-test@tradehustl3.invalid";
  for (const e of [email, smoke]) sqlite.prepare("INSERT INTO subscribers(email,interest) VALUES(?,?)").run(e, "Book 7-Page Sample");
  const env = { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: "test-only" };
  const pending: Promise<unknown>[] = [];
  let calls = 0;
  const ctx = {waitUntil(promise: Promise<unknown>) { pending.push(promise); }};
  const fetchImpl = (async () => { calls++; return new Response(null, {status:204}); }) as typeof fetch;
  await recordBookSampleGa4Lead(request(), env, ctx, email, false, fetchImpl);
  await recordBookSampleGa4Lead(request({"Sec-GPC":"1"}), env, ctx, email, true, fetchImpl);
  await recordBookSampleGa4Lead(request({Cookie:""}), env, ctx, email, true, fetchImpl);
  await recordBookSampleGa4Lead(request(), env, ctx, smoke, true, fetchImpl);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM subscribers WHERE book_sample_analytics_claimed_at IS NOT NULL").get() as {n:number}).n, 0);
  assert.equal(calls, 0);
  await recordBookSampleGa4Lead(request(), env, ctx, email, true, fetchImpl);
  await Promise.all(pending);
  assert.equal(calls, 1);
});

test("the seven-page sample browser tracker preserves Meta without an extra GA lead", () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, "window");
  const ga: unknown[] = [], meta: unknown[] = [];
  try {
    Object.defineProperty(globalThis,"window",{configurable:true,value:{location: { hostname: "tradehustl3.com", search: "" }, localStorage: { getItem: () => null },gtag:(...args:unknown[])=>ga.push(args),fbq:(...args:unknown[])=>meta.push(args)}});
    const tracker = createMetaLeadTracker("book_sample","homepage_book_preview",{serverGa4:true});
    assert.equal(tracker(),true);
    assert.equal(tracker(),false);
    assert.equal(ga.length,0);
    assert.equal(meta.length,1);
  } finally {
    if (saved) Object.defineProperty(globalThis,"window",saved); else Reflect.deleteProperty(globalThis,"window");
  }
});

test("missing migration fails closed for telemetry and preserves accepted subscriber", async () => {
  const { DB, sqlite } = sqliteD1();
  const email = "private@example.com";
  sqlite.prepare("INSERT INTO subscribers(email,interest) VALUES(?,?)").run(email, "Book 7-Page Sample");
  sqlite.exec("ALTER TABLE subscribers DROP COLUMN book_sample_analytics_claimed_at");
  let calls = 0;
  await assert.doesNotReject(recordBookSampleGa4Lead(request(), { DB, GA4_MEASUREMENT_PROTOCOL_API_SECRET: "test-only" },
    {waitUntil() {}}, email, true, (async () => { calls++; return new Response(null,{status:204}); }) as typeof fetch));
  assert.equal(calls,0);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM subscribers").get() as {n:number}).n,1);
});
