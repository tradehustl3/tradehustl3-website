import assert from "node:assert/strict";
import test from "node:test";
import { sqliteD1 } from "./helpers/sqlite-d1";
import {
  DeliveryHeldError,
  enqueueDeliveryJob,
  MAX_DELIVERY_ATTEMPTS,
  releaseHeldDeliveryJobs,
  retryDelaySeconds,
  runDeliveryRetries,
  type DeliveryJob,
} from "../worker/delivery-queue";
import { deliverResumeRecovery, notifyResumeRecovery } from "../worker/resume-recovery";
import { handleResumeBuilderRoute } from "../worker/resume-builder-monitored";

const config = {
  N8N_RESUME_RECOVERY_WEBHOOK_URL: "https://recovery.example.test/webhook",
  N8N_RESUME_RECOVERY_WEBHOOK_SECRET: "recovery-webhook-test-secret-0123456789abcdef",
};
const resumeId = "4d0c8c39-0b8f-4c43-9d55-3f8e3b2f6a10";

function jobRows(sqlite: ReturnType<typeof sqliteD1>["sqlite"]) {
  return sqlite.prepare("SELECT job_id, email, kind, payload_json, status, attempts FROM lead_delivery_jobs ORDER BY job_id").all() as Array<Record<string, unknown>>;
}

test("enqueue is idempotent per job id and refreshes the payload", async () => {
  const { DB, sqlite } = sqliteD1();
  assert.equal(await enqueueDeliveryJob(DB, { jobId: "zoho_crm_sync:a", email: "a@example.com", kind: "zoho_crm_sync", payload: { v: 1 }, error: new Error("first") }), true);
  assert.equal(await enqueueDeliveryJob(DB, { jobId: "zoho_crm_sync:a", email: "a@example.com", kind: "zoho_crm_sync", payload: { v: 2 }, error: new Error("second") }), true);
  const rows = jobRows(sqlite);
  assert.equal(rows.length, 1);
  assert.deepEqual(JSON.parse(String(rows[0].payload_json)), { v: 2 });
  assert.equal(await enqueueDeliveryJob(undefined, { jobId: "x", email: "a@example.com", kind: "zoho_crm_sync", payload: {}, error: "" }), false);
});

test("a successful retry deletes the job; failures back off and dead-letter once with one alert", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "log", () => {});
  const { DB, sqlite } = sqliteD1();
  await enqueueDeliveryJob(DB, { jobId: "ok:1", email: "ok@example.com", kind: "campaigns_contact", payload: {}, error: "x" });
  await enqueueDeliveryJob(DB, { jobId: "bad:1", email: "bad@example.com", kind: "campaigns_contact", payload: {}, error: "x" });
  const alerts: Array<[string, number]> = [];
  let clock = Date.now() + 3_600_000;
  const handlers = {
    perform: async (job: DeliveryJob) => { if (job.job_id === "bad:1") throw new Error("vendor down"); },
    onDeadLetter: async (job: DeliveryJob, attempts: number) => { alerts.push([job.job_id, attempts]); },
    now: () => clock,
  };
  const first = await runDeliveryRetries(DB, handlers);
  assert.deepEqual(first, { attempted: 2, delivered: 1, failed: 1, held: 0 });
  assert.deepEqual(jobRows(sqlite).map((row) => [row.job_id, row.status, row.attempts]), [["bad:1", "pending", 1]]);

  for (let attempt = 2; attempt <= MAX_DELIVERY_ATTEMPTS + 2; attempt += 1) {
    clock += (retryDelaySeconds(attempt) + 1) * 1000;
    await runDeliveryRetries(DB, handlers);
  }
  assert.deepEqual(jobRows(sqlite).map((row) => [row.status, row.attempts]), [["dead_letter", MAX_DELIVERY_ATTEMPTS]]);
  assert.deepEqual(alerts, [["bad:1", MAX_DELIVERY_ATTEMPTS]]);
});

test("held jobs wait without using attempts and go back in line when released", async (t) => {
  t.mock.method(console, "log", () => {});
  const { DB, sqlite } = sqliteD1();
  let clock = Date.now() + 3_600_000;
  let destinationOn = false;
  const performed: string[] = [];
  const handlers = {
    perform: async (job: DeliveryJob) => {
      if (!destinationOn) throw new DeliveryHeldError("switched off");
      performed.push(job.job_id);
    },
    onDeadLetter: async () => { throw new Error("a held job must never dead-letter"); },
    now: () => clock,
  };

  // Parked straight away: the sweep never picks it up.
  await enqueueDeliveryJob(DB, { jobId: "campaigns_contact:a", email: "a@example.com", kind: "campaigns_contact", payload: { source: "website" }, error: "off", held: true });
  // Queued as pending, then parked by the sweep without an attempt counted.
  await enqueueDeliveryJob(DB, { jobId: "brevo_contact:b", email: "b@example.com", kind: "brevo_contact", payload: {}, error: "old row" });
  assert.deepEqual(await runDeliveryRetries(DB, handlers), { attempted: 1, delivered: 0, failed: 0, held: 1 });
  assert.deepEqual(jobRows(sqlite).map((row) => [row.job_id, row.status, row.attempts]), [
    ["brevo_contact:b", "held", 0],
    ["campaigns_contact:a", "held", 0],
  ]);

  for (let sweep = 0; sweep < MAX_DELIVERY_ATTEMPTS + 2; sweep += 1) {
    clock += 3_600_000;
    assert.deepEqual(await runDeliveryRetries(DB, handlers), { attempted: 0, delivered: 0, failed: 0, held: 0 });
  }

  // Releasing touches only the kinds named.
  await enqueueDeliveryJob(DB, { jobId: "zoho_crm_sync:c", email: "c@example.com", kind: "zoho_crm_sync", payload: {}, error: "x", held: true });
  destinationOn = true;
  assert.equal(await releaseHeldDeliveryJobs(DB, ["campaigns_contact", "brevo_contact"], Math.floor(clock / 1000)), 2);
  assert.deepEqual(await runDeliveryRetries(DB, handlers), { attempted: 2, delivered: 2, failed: 0, held: 0 });
  assert.deepEqual(performed.sort(), ["brevo_contact:b", "campaigns_contact:a"]);
  assert.deepEqual(jobRows(sqlite).map((row) => [row.job_id, row.status]), [["zoho_crm_sync:c", "held"]]);
  assert.equal(await releaseHeldDeliveryJobs(undefined, ["campaigns_contact"]), 0);
  assert.equal(await releaseHeldDeliveryJobs(DB, []), 0);
});

test("re-enqueueing a held job as pending puts it back in line", async () => {
  const { DB, sqlite } = sqliteD1();
  await enqueueDeliveryJob(DB, { jobId: "campaigns_contact:a", email: "a@example.com", kind: "campaigns_contact", payload: {}, error: "off", held: true });
  await enqueueDeliveryJob(DB, { jobId: "campaigns_contact:a", email: "a@example.com", kind: "campaigns_contact", payload: {}, error: "outage" });
  assert.deepEqual(jobRows(sqlite).map((row) => row.status), ["pending"]);
});

test("a rejected recovery webhook call is queued and later delivered by the retry sweep", async (t) => {
  t.mock.method(console, "warn", () => {});
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "log", () => {});
  const { DB, sqlite } = sqliteD1();
  const statuses = [403, 204];
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: statuses.shift() }));
  const jobs: Promise<unknown>[] = [];
  notifyResumeRecovery(
    { resumeId, email: "member@example.com", emailEligible: true },
    { waitUntil(job) { jobs.push(job); } },
    config,
    (delivery, error) => enqueueDeliveryJob(DB, {
      jobId: `resume_recovery_webhook:${delivery.resumeId}`,
      email: delivery.email,
      kind: "resume_recovery_webhook",
      payload: { resumeId: delivery.resumeId },
      error,
    }),
  );
  await Promise.all(jobs);
  const queued = jobRows(sqlite);
  assert.equal(queued.length, 1);
  assert.equal(queued[0].kind, "resume_recovery_webhook");
  assert.deepEqual(JSON.parse(String(queued[0].payload_json)), { resumeId });

  const summary = await runDeliveryRetries(DB, {
    perform: async (job) => {
      const payload = JSON.parse(job.payload_json) as { resumeId: string };
      const outcome = await deliverResumeRecovery({ resumeId: payload.resumeId, email: job.email, emailEligible: true }, config, "req-test-1");
      if (outcome !== "sent") throw new Error("not configured");
    },
    onDeadLetter: async () => {},
    now: () => Date.now() + 3_600_000,
  });
  assert.deepEqual(summary, { attempted: 1, delivered: 1, failed: 0, held: 0 });
  assert.equal(jobRows(sqlite).length, 0);
  assert.equal(fetchMock.mock.callCount(), 2);
  const [, retryInit] = fetchMock.mock.calls[1].arguments;
  assert.deepEqual(JSON.parse(String(retryInit?.body)), { resumeId, email: "member@example.com", emailEligible: true });
  assert.equal(new Headers(retryInit?.headers).get("x-request-id"), "req-test-1");
});

test("deliverResumeRecovery throws on network failure and redirect, and reports missing settings", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  await assert.rejects(deliverResumeRecovery({ resumeId, email: "member@example.com", emailEligible: true }, config), /delivery failed/);
  t.mock.restoreAll();
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 302 }));
  await assert.rejects(deliverResumeRecovery({ resumeId, email: "member@example.com", emailEligible: true }, config), /status 302/);
  assert.equal(await deliverResumeRecovery({ resumeId, email: "member@example.com", emailEligible: true }, {}), "not_configured");
});

test("resume creation queues the recovery call when n8n rejects it", async (t) => {
  t.mock.method(console, "warn", () => {});
  const statements: string[] = [];
  const DB = {
    prepare(sql: string) {
      return { bind() {
        return {
          async first() {
            if (sql.includes("FROM sessions s")) return { user_id: "user-1", email: "member@example.com", full_name: "Member" };
            if (sql.includes("RETURNING count")) return { count: 1 };
            return null;
          },
          async run() { statements.push(sql); return { meta: { changes: 1 } }; },
        };
      } };
    },
  } as unknown as D1Database;
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  const jobs: Promise<unknown>[] = [];
  const response = await handleResumeBuilderRoute(new Request("https://tradehustl3.com/api/resume-builder/resumes", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `tradehustl3_resume_session=${"A".repeat(43)}` },
    body: JSON.stringify({ trade: "HVAC & Refrigeration", title: "My resume", intake: {} }),
  }), { DB, ...config }, { recoveryContext: { waitUntil(job) { jobs.push(job); } } });
  assert.equal(response?.status, 201);
  await Promise.all(jobs);
  assert.ok(statements.some((sql) => /INSERT INTO lead_delivery_jobs/.test(sql)), "failed recovery call is queued for retry");
});
