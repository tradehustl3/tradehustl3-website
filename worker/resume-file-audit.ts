/**
 * One-time audit of resume files that no `resume_files` row points to (left by
 * design changes before superseded files were removed).
 *
 * There is no HTTP route. The owner sets the Cloudflare variable
 * RESUME_FILE_AUDIT and the scheduled job runs that value once:
 *
 * - `count-<run>`              read-only; logs totals.
 * - `delete-<run>-max-<n>`     deletes them, only if a fresh count is at most <n>,
 *                              the number the owner approved.
 *
 * Logs and the stored result contain totals only: never keys, IDs or names.
 */
import { operationalEvent } from "./operations-monitoring";
import { RESUME_OBJECT_ROOT } from "./resume-file-storage";

type AuditEnv = { DB: D1Database; BOOKS?: R2Bucket; RESUME_FILE_AUDIT?: string };

/** A file uploaded moments ago may belong to an update that has not committed yet. */
const GRACE_MS = 24 * 60 * 60 * 1_000;
const MAX_PAGES = 100;

export type AuditMode = { kind: "count" } | { kind: "delete"; max: number };

export function parseAuditMode(value: string | undefined): AuditMode | null {
  const mode = value?.trim() ?? "";
  if (/^count-[a-z0-9-]{4,40}$/.test(mode)) return { kind: "count" };
  const match = /^delete-[a-z0-9-]{4,40}-max-(\d{1,6})$/.exec(mode);
  return match ? { kind: "delete", max: Number(match[1]) } : null;
}

export type AuditTotals = {
  complete: boolean;
  scanned: number;
  referenced: number;
  tooRecent: number;
  unreferenced: number;
  unreferencedBytes: number;
  /** How many of the unreferenced files belong to a resume that no longer exists. */
  resumeGone: number;
  deleted: number;
};

async function matching(db: D1Database, sql: string, values: string[]): Promise<Set<string>> {
  if (!values.length) return new Set();
  const rows = await db.prepare(sql).bind(JSON.stringify(values)).all<{ value: string }>();
  return new Set((rows.results ?? []).map((row) => row.value));
}

async function sweep(env: AuditEnv & { BOOKS: R2Bucket }, remove: boolean, now: number): Promise<AuditTotals> {
  const totals: AuditTotals = {
    complete: false, scanned: 0, referenced: 0, tooRecent: 0, unreferenced: 0, unreferencedBytes: 0, resumeGone: 0, deleted: 0,
  };
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const listed = await env.BOOKS.list({ prefix: RESUME_OBJECT_ROOT, limit: 1_000, cursor });
    totals.scanned += listed.objects.length;
    // Listed first, looked up second: a file recorded in between counts as referenced.
    const referenced = await matching(
      env.DB,
      "SELECT object_key AS value FROM resume_files WHERE object_key IN (SELECT value FROM json_each(?))",
      listed.objects.map((object) => object.key),
    );
    const loose = listed.objects.filter((object) => !referenced.has(object.key));
    const settled = loose.filter((object) => now - object.uploaded.getTime() > GRACE_MS);
    const resumeId = (key: string) => key.split("/")[2] ?? "";
    const existing = await matching(
      env.DB,
      "SELECT resume_id AS value FROM resumes WHERE resume_id IN (SELECT value FROM json_each(?))",
      [...new Set(settled.map((object) => resumeId(object.key)))],
    );
    totals.referenced += listed.objects.length - loose.length;
    totals.tooRecent += loose.length - settled.length;
    totals.unreferenced += settled.length;
    totals.unreferencedBytes += settled.reduce((sum, object) => sum + object.size, 0);
    totals.resumeGone += settled.filter((object) => !existing.has(resumeId(object.key))).length;
    if (remove && settled.length) {
      await env.BOOKS.delete(settled.map((object) => object.key));
      totals.deleted += settled.length;
    }
    if (!listed.truncated) {
      totals.complete = true;
      break;
    }
    cursor = listed.cursor;
  }
  return totals;
}

export async function runResumeFileAudit(env: AuditEnv, now = Date.now()): Promise<void> {
  const mode = parseAuditMode(env.RESUME_FILE_AUDIT);
  if (!mode || !env.BOOKS) return;
  const scoped = { ...env, BOOKS: env.BOOKS };
  // The marker makes each value run once, even if two scheduled runs overlap.
  const marker = `ops/resume-file-audit/${env.RESUME_FILE_AUDIT!.trim()}`;
  if (await env.BOOKS.head(marker)) return;
  if (!await env.BOOKS.put(marker, "started", { onlyIf: { etagDoesNotMatch: "*" } })) return;

  let outcome = "counted";
  let totals: AuditTotals;
  try {
    totals = await sweep(scoped, false, now);
    if (mode.kind === "delete") {
      if (!totals.complete || totals.unreferenced > mode.max) outcome = "refused";
      else {
        totals = await sweep(scoped, true, now);
        outcome = "deleted";
      }
    }
  } catch {
    console.error(operationalEvent("document_storage", "resume_file_audit_failed", "error", { mode: mode.kind }));
    return;
  }
  const result = { mode: mode.kind, outcome, ...totals };
  console.log(operationalEvent("document_storage", "resume_file_audit", outcome === "refused" ? "warning" : "info", result));
  await env.BOOKS.put(marker, JSON.stringify(result));
}
