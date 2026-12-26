/**
 * Durable retry queue for outbound deliveries that must eventually happen
 * (Zoho Campaigns sign-ups, guide emails, the n8n recovery webhook, Zoho CRM
 * sync).
 *
 * Jobs live in D1 `lead_delivery_jobs`. The Worker cron (every 5 minutes)
 * calls `runLeadDeliveryRetries` in worker/index.ts, which retries with
 * exponential backoff, dead-letters after six attempts and alerts operations.
 * A job whose destination is switched off is "held": it waits without using
 * attempts until `releaseHeldDeliveryJobs` puts it back to pending.
 * `/api/health` counts pending, held and dead-lettered jobs.
 */

import { operationalEvent } from "./operations-monitoring";

export type DeliveryJobKind =
  | "campaigns_contact"
  /** Legacy kind from before the Zoho move; old rows are sent to Zoho Campaigns. */
  | "brevo_contact"
  | "top_trades_email"
  | "book_sample_email"
  | "resume_recovery_webhook"
  | "resume_purchase_email"
  | "zoho_crm_sync";

export const DELIVERY_JOB_KINDS: readonly DeliveryJobKind[] = [
  "campaigns_contact",
  "brevo_contact",
  "top_trades_email",
  "book_sample_email",
  "resume_recovery_webhook",
  "resume_purchase_email",
  "zoho_crm_sync",
];

/** First retry runs about five minutes after the failure. */
export const FIRST_RETRY_DELAY_SECONDS = 300;

/** Short, log-safe error text. Callers never put customer data in messages. */
export function deliveryError(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 500);
}

/**
 * Thrown by a job's `perform` when its destination is switched off on
 * purpose. The sweep parks the job as "held" without counting an attempt, so
 * it neither dead-letters nor alerts operations.
 */
export class DeliveryHeldError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeliveryHeldError";
  }
}

/**
 * Insert or refresh a pending job. A repeat for the same `jobId` replaces the
 * payload and resets it to pending, so one logical delivery never queues twice.
 * Returns false (never throws) when the queue itself is unavailable.
 */
export async function enqueueDeliveryJob(
  db: D1Database | undefined,
  job: {
    jobId: string;
    email: string;
    kind: DeliveryJobKind;
    payload: Record<string, unknown>;
    error: unknown;
    /** Seconds until the first attempt. 0 = picked up by the next cron sweep. */
    delaySeconds?: number;
    /** Park the job as "held" until `releaseHeldDeliveryJobs` frees it. */
    held?: boolean;
  },
): Promise<boolean> {
  if (!db) return false;
  const status = job.held ? "held" : "pending";
  try {
    await db.prepare(
      `INSERT INTO lead_delivery_jobs
       (job_id, email, kind, payload_json, status, attempts, next_attempt_at, last_error, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(job_id) DO UPDATE SET
         payload_json = excluded.payload_json,
         status = excluded.status,
         next_attempt_at = excluded.next_attempt_at,
         last_error = excluded.last_error,
         updated_at = CURRENT_TIMESTAMP`,
    ).bind(
      job.jobId,
      job.email,
      job.kind,
      JSON.stringify(job.payload),
      status,
      Math.floor(Date.now() / 1000) + Math.max(0, job.delaySeconds ?? FIRST_RETRY_DELAY_SECONDS),
      deliveryError(job.error),
    ).run();
    return true;
  } catch {
    return false;
  }
}

/**
 * Claim a delivery that must happen at most once (a purchase email). Unlike
 * `enqueueDeliveryJob`, an existing row is left untouched, so of two
 * overlapping callers exactly one gets "claimed". The claimed row stays
 * pending as the retry record; the caller deletes it with
 * `completeDeliveryJob` once the delivery succeeds, or leaves it for the cron
 * sweep after a failure. Never throws.
 */
export async function claimDeliveryJob(
  db: D1Database | undefined,
  job: {
    jobId: string;
    email: string;
    kind: DeliveryJobKind;
    payload: Record<string, unknown>;
    /** Seconds before the cron sweep may pick the row up. */
    delaySeconds?: number;
  },
): Promise<"claimed" | "exists" | "unavailable"> {
  if (!db) return "unavailable";
  try {
    const result = await db.prepare(
      `INSERT INTO lead_delivery_jobs
       (job_id, email, kind, payload_json, status, attempts, next_attempt_at, last_error, updated_at)
       VALUES (?, ?, ?, ?, 'pending', 0, ?, NULL, CURRENT_TIMESTAMP)
       ON CONFLICT(job_id) DO NOTHING`,
    ).bind(
      job.jobId,
      job.email,
      job.kind,
      JSON.stringify(job.payload),
      Math.floor(Date.now() / 1000) + Math.max(0, job.delaySeconds ?? FIRST_RETRY_DELAY_SECONDS),
    ).run();
    return Number(result.meta?.changes) === 1 ? "claimed" : "exists";
  } catch {
    return "unavailable";
  }
}

/** Delete a claimed job after its delivery succeeded. Never throws. */
export async function completeDeliveryJob(db: D1Database | undefined, jobId: string): Promise<boolean> {
  if (!db) return false;
  try {
    await db.prepare("DELETE FROM lead_delivery_jobs WHERE job_id = ? AND status = 'pending' AND attempts = 0").bind(jobId).run();
    return true;
  } catch {
    return false;
  }
}

/** Record why a claimed job's first delivery failed; the cron sweep retries it. Never throws. */
export async function noteDeliveryJobFailure(db: D1Database | undefined, jobId: string, error: unknown): Promise<void> {
  if (!db) return;
  try {
    await db.prepare(
      "UPDATE lead_delivery_jobs SET last_error = ?, updated_at = CURRENT_TIMESTAMP WHERE job_id = ? AND status = 'pending'",
    ).bind(deliveryError(error), jobId).run();
  } catch {
    // The row stays pending either way; the sweep still retries it.
  }
}

export type DeliveryJob = {
  job_id: string;
  email: string;
  kind: DeliveryJobKind;
  payload_json: string;
  attempts: number;
};

/** Attempts before a job is dead-lettered and operations is alerted. */
export const MAX_DELIVERY_ATTEMPTS = 6;
const MAX_RETRY_DELAY_SECONDS = 21_600;

export function retryDelaySeconds(attempts: number): number {
  return Math.min(MAX_RETRY_DELAY_SECONDS, FIRST_RETRY_DELAY_SECONDS * (2 ** Math.min(attempts, 6)));
}

/**
 * One sweep of due jobs. `perform` throws to signal failure. A job that
 * succeeds is deleted; a failure is rescheduled with backoff, and the sixth
 * failure dead-letters it and calls `onDeadLetter` exactly once (the
 * conditional UPDATE stops two overlapping sweeps from both alerting).
 */
export async function runDeliveryRetries(
  db: D1Database | undefined,
  handlers: {
    perform(job: DeliveryJob): Promise<void>;
    onDeadLetter(job: DeliveryJob, attempts: number): Promise<unknown>;
    now?: () => number;
  },
): Promise<{ attempted: number; delivered: number; failed: number; held: number }> {
  const summary = { attempted: 0, delivered: 0, failed: 0, held: 0 };
  if (!db) return summary;
  const now = Math.floor((handlers.now?.() ?? Date.now()) / 1000);
  let jobs: DeliveryJob[] = [];
  try {
    const result = await db.prepare(
      `SELECT job_id, email, kind, payload_json, attempts
       FROM lead_delivery_jobs
       WHERE status = 'pending' AND next_attempt_at <= ?
       ORDER BY next_attempt_at ASC
       LIMIT 25`,
    ).bind(now).all<DeliveryJob>();
    jobs = result.results ?? [];
  } catch (error) {
    console.error(operationalEvent("delivery_queue", "lead_delivery_queue_unavailable", "error", {
      error: deliveryError(error),
    }));
    return summary;
  }

  summary.attempted = jobs.length;
  for (const job of jobs) {
    try {
      await handlers.perform(job);
      await db.prepare("DELETE FROM lead_delivery_jobs WHERE job_id = ?").bind(job.job_id).run();
      summary.delivered += 1;
    } catch (error) {
      if (error instanceof DeliveryHeldError) {
        await db.prepare(
          `UPDATE lead_delivery_jobs
           SET status = 'held', last_error = ?, updated_at = CURRENT_TIMESTAMP
           WHERE job_id = ? AND status = 'pending' AND attempts = ?`,
        ).bind(deliveryError(error), job.job_id, job.attempts).run();
        summary.held += 1;
        continue;
      }
      const attempts = job.attempts + 1;
      const deadLetter = attempts >= MAX_DELIVERY_ATTEMPTS;
      const update = await db.prepare(
        `UPDATE lead_delivery_jobs
         SET attempts = ?, status = ?, next_attempt_at = ?, last_error = ?, updated_at = CURRENT_TIMESTAMP
         WHERE job_id = ? AND status = 'pending' AND attempts = ?`,
      ).bind(attempts, deadLetter ? "dead_letter" : "pending", now + retryDelaySeconds(attempts), deliveryError(error), job.job_id, job.attempts).run();
      if (deadLetter && update.meta.changes === 1) {
        try {
          await handlers.onDeadLetter(job, attempts);
        } catch {
          console.error(operationalEvent("delivery_queue", "operations_alert_failed", "error", { kind: job.kind }));
        }
      }
      console.error(operationalEvent(
        "delivery_queue",
        deadLetter ? "lead_delivery_dead_letter" : "lead_delivery_retry_failed",
        deadLetter ? "error" : "warning",
        { jobId: safeJobId(job.job_id), kind: job.kind, attempts, error: deliveryError(error) },
      ));
      summary.failed += 1;
    }
  }
  if (jobs.length) {
    console.log(operationalEvent("delivery_queue", "lead_delivery_sweep_complete", summary.failed ? "warning" : "info", {
      attempted: summary.attempted,
      delivered: summary.delivered,
      failed: summary.failed,
      held: summary.held,
    }));
  }
  return summary;
}

/**
 * Put held jobs of the given kinds back in line for the next sweep. Returns
 * how many were released (0 when the queue is unavailable).
 */
export async function releaseHeldDeliveryJobs(
  db: D1Database | undefined,
  kinds: readonly DeliveryJobKind[],
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<number> {
  if (!db || !kinds.length) return 0;
  try {
    const placeholders = kinds.map(() => "?").join(", ");
    const result = await db.prepare(
      `UPDATE lead_delivery_jobs
       SET status = 'pending', next_attempt_at = ?, updated_at = CURRENT_TIMESTAMP
       WHERE status = 'held' AND kind IN (${placeholders})`,
    ).bind(nowSeconds, ...kinds).run();
    return Number(result.meta?.changes) || 0;
  } catch (error) {
    console.error(operationalEvent("delivery_queue", "held_delivery_release_failed", "error", {
      error: deliveryError(error),
    }));
    return 0;
  }
}

/** Job IDs are `kind:sha256(email)` or `kind:resumeUUID`; log only the kind and a short prefix. */
function safeJobId(jobId: string): string {
  const [kind, key = ""] = jobId.split(":");
  return `${kind}:${key.slice(0, 8)}`;
}
