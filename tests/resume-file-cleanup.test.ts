import assert from "node:assert/strict";
import test from "node:test";
import { runResumeBuilderRetention } from "../worker/resume-builder";
import { parseAuditMode, runResumeFileAudit, type AuditTotals } from "../worker/resume-file-audit";
import { deleteResumeObjects, resumeObjectPrefix } from "../worker/resume-file-storage";
import { sqliteD1 } from "./helpers/sqlite-d1";

const DAY = 24 * 60 * 60 * 1_000;

/** In-memory R2 with real paging, so cursor and batch handling run for real. */
function memoryR2(pageSize = 1_000) {
  const objects = new Map<string, { size: number; uploaded: Date; body?: unknown }>();
  const state: { failDelete: (key: string) => boolean; deletes: number; onList: () => void } = { failDelete: () => false, deletes: 0, onList: () => {} };
  const bucket = {
    async head(key: string) { return objects.get(key) ?? null; },
    async put(key: string, body: unknown, options?: { onlyIf?: unknown }) {
      if (options?.onlyIf && objects.has(key)) return null;
      objects.set(key, { size: 10, uploaded: new Date(), body });
      return { key };
    },
    async delete(keys: string | string[]) {
      const list = [keys].flat();
      assert.ok(list.length <= 1_000, "R2 rejects more than 1,000 keys");
      state.deletes += 1;
      if (list.some(state.failDelete)) throw new Error("storage failure");
      for (const key of list) objects.delete(key);
    },
    async list({ prefix = "", cursor }: { prefix?: string; cursor?: string } = {}) {
      state.onList();
      const keys = [...objects.keys()].filter((key) => key.startsWith(prefix) && (!cursor || key > cursor)).sort();
      const page = keys.slice(0, pageSize);
      const truncated = keys.length > page.length;
      return { objects: page.map((key) => ({ key, ...objects.get(key)! })), truncated, ...(truncated ? { cursor: page.at(-1) } : {}) };
    },
  } as unknown as R2Bucket;
  const add = (key: string, ageDays = 60) => { objects.set(key, { size: 10, uploaded: new Date(Date.now() - ageDays * DAY) }); return key; };
  return { bucket, objects, state, add, keys: () => [...objects.keys()].sort() };
}

function setup(pageSize?: number) {
  const { DB, sqlite } = sqliteD1();
  const r2 = memoryR2(pageSize);
  const env = { DB, BOOKS: r2.bucket };
  const resume = (id: string, daysIdle: number, userId = "user-1") => {
    sqlite.prepare(
      `INSERT INTO resumes (resume_id, user_id, trade, title, intake_json, status, updated_at)
       VALUES (?, ?, 'HVAC & Refrigeration', 'Mechanic', '{}', 'ready', datetime('now', ?))`,
    ).run(id, userId, `-${daysIdle} days`);
    sqlite.prepare("INSERT INTO resume_generations (generation_id, resume_id, user_id, model) VALUES (?, ?, ?, 'm')").run(`g-${id}`, id, userId);
  };
  const file = (id: string, format: string, userId = "user-1") => {
    const key = r2.add(`resume-builder/${userId}/${id}/generations/current/${format}`);
    sqlite.prepare("INSERT INTO resume_files (file_id, resume_id, user_id, format, object_key, byte_size, sha256) VALUES (?, ?, ?, ?, ?, 1, 'x')")
      .run(`${id}:${format}`, id, userId, format, key);
    return key;
  };
  const order = (id: string, status: string, createdAgo = "-1 hours") => sqlite.prepare(
    `INSERT INTO resume_orders (order_id, user_id, resume_id, email, plan, amount_total, status, created_at)
     VALUES (?, 'user-1', ?, 'a@example.com', 'resume_mvp_999', 999, ?, datetime('now', ?))`,
  ).run(`o-${id}`, id, status, createdAgo);
  const count = (table: string, id: string) => Number(sqlite.prepare(`SELECT count(*) AS n FROM ${table} WHERE resume_id = ?`).get(id)!.n);
  return { DB, sqlite, r2, env, resume, file, order, count };
}

test("retention removes every file under an expired draft, including ones no row records", async () => {
  const s = setup();
  s.resume("stale", 38); s.file("stale", "pdf"); s.file("stale", "cover_pdf");
  s.r2.add("resume-builder/user-1/stale/generations/older/pdf.pdf");
  s.r2.add("resume-builder/user-1/stale/cover-letter/older/cover_pdf.pdf");
  s.resume("recent", 10); const recent = s.file("recent", "pdf");
  s.resume("paid", 90); const paid = s.file("paid", "pdf"); s.order("paid", "paid", "-90 days");
  // Same start as "stale": the trailing slash must keep it safe.
  const neighbor = s.r2.add("resume-builder/user-1/stale-2/generations/a/pdf.pdf");
  const book = s.r2.add("TRADE-HUSTL3-COMPLETE-EBOOK.pdf");

  await runResumeBuilderRetention(s.env);

  assert.deepEqual(s.r2.keys(), [book, neighbor, paid, recent].sort());
  for (const table of ["resumes", "resume_files", "resume_generations"]) assert.equal(s.count(table, "stale"), 0, table);
  assert.equal(s.count("resumes", "recent"), 1);
  assert.equal(s.count("resume_files", "paid"), 1);
});

test("a storage failure keeps the rows hidden and the next sweep finishes the job", async () => {
  const s = setup();
  s.resume("broken", 40); const key = s.file("broken", "pdf");
  s.resume("fine", 39); s.file("fine", "pdf");
  s.r2.state.failDelete = (candidate) => candidate === key;

  await runResumeBuilderRetention(s.env);
  assert.equal(s.count("resumes", "fine"), 0, "one failure does not stop other drafts");
  assert.equal(s.count("resumes", "broken"), 1);
  assert.equal(s.count("resume_files", "broken"), 1, "the record of the file survives");
  assert.ok(s.sqlite.prepare("SELECT deleted_at FROM resumes WHERE resume_id = 'broken'").get()!.deleted_at, "hidden from the customer meanwhile");

  s.r2.state.failDelete = () => false;
  await runResumeBuilderRetention(s.env);
  assert.equal(s.count("resumes", "broken"), 0);
  assert.equal(s.count("resume_files", "broken"), 0);
  assert.deepEqual(s.r2.keys(), []);
});

test("a missing storage binding never drops rows that still record files", async () => {
  const s = setup();
  s.resume("stale", 40); s.file("stale", "pdf");
  await runResumeBuilderRetention({ DB: s.DB });
  assert.equal(s.count("resumes", "stale"), 1);
  assert.equal(s.count("resume_files", "stale"), 1);
});

test("a draft with checkout open is kept; an abandoned checkout does not keep it forever", async () => {
  const s = setup();
  s.resume("paying", 40); s.file("paying", "pdf"); s.order("paying", "pending", "-2 hours");
  s.resume("abandoned", 40); s.file("abandoned", "pdf"); s.order("abandoned", "pending", "-2 days");
  await runResumeBuilderRetention(s.env);
  assert.equal(s.count("resumes", "paying"), 1);
  assert.equal(s.sqlite.prepare("SELECT deleted_at FROM resumes WHERE resume_id = 'paying'").get()!.deleted_at, null);
  assert.equal(s.count("resumes", "abandoned"), 0);
});

test("a payment that lands while files are being removed keeps every row", async () => {
  const s = setup();
  s.resume("race", 40); s.file("race", "pdf");
  let paid = false;
  s.r2.state.onList = () => { if (!paid) { paid = true; s.order("race", "paid"); } };
  await runResumeBuilderRetention(s.env);
  for (const table of ["resumes", "resume_files", "resume_generations"]) assert.equal(s.count(table, "race"), 1, table);
});

test("prefix deletion drains more than one page and refuses unsafe IDs", async () => {
  const r2 = memoryR2(2);
  for (let index = 0; index < 5; index += 1) r2.add(`resume-builder/u/r/generations/${index}/pdf.pdf`);
  await deleteResumeObjects(r2.bucket, "u", "r");
  assert.deepEqual(r2.keys(), []);
  for (const [user, id] of [["", "r"], ["u", ""], ["u/x", "r"], ["u", "../r"]]) assert.throws(() => resumeObjectPrefix(user, id));
});

// ------------------------------------------------------------------- audit ---

const result = (s: ReturnType<typeof setup>, run: string) =>
  JSON.parse(String(s.r2.objects.get(`ops/resume-file-audit/${run}`)?.body)) as AuditTotals & { outcome: string };

function auditFixture() {
  const s = setup(2);
  s.resume("live", 1); s.file("live", "pdf"); s.file("live", "docx");
  s.r2.add("resume-builder/user-1/live/generations/old-1/pdf.pdf");
  s.r2.add("resume-builder/user-1/live/generations/old-2/pdf.pdf");
  s.r2.add("resume-builder/user-1/gone/generations/old/pdf.pdf");
  s.r2.add("resume-builder/user-1/live/generations/uploading/pdf.pdf", 0);
  s.r2.add("TRADE-HUSTL3-COMPLETE-EBOOK.pdf");
  return s;
}

test("audit modes are strict: anything unrecognized does nothing", async () => {
  assert.deepEqual(parseAuditMode("count-dec-2026"), { kind: "count" });
  assert.deepEqual(parseAuditMode("delete-dec-2026-max-12"), { kind: "delete", max: 12 });
  for (const value of [undefined, "", "count", "delete-dec-2026", "delete-dec-2026-max-", "delete", "1"]) assert.equal(parseAuditMode(value), null);
  const s = auditFixture(); const before = s.r2.keys();
  await runResumeFileAudit({ ...s.env, RESUME_FILE_AUDIT: "delete-dec-2026" });
  assert.deepEqual(s.r2.keys(), before);
});

test("count is read-only, pages through storage, and reports totals without identifiers", async () => {
  const s = auditFixture(); const before = s.r2.keys();
  await runResumeFileAudit({ ...s.env, RESUME_FILE_AUDIT: "count-dec-2026" });
  assert.deepEqual(s.r2.keys().filter((key) => !key.startsWith("ops/")), before);
  assert.equal(s.r2.state.deletes, 0);
  const totals = result(s, "count-dec-2026");
  assert.deepEqual(totals, {
    mode: "count", outcome: "counted", complete: true, scanned: 6, referenced: 2, tooRecent: 1,
    unreferenced: 3, unreferencedBytes: 30, resumeGone: 1, deleted: 0,
  });
  assert.doesNotMatch(JSON.stringify(totals), /user-1|resume-builder\//);
});

test("cleanup refuses when it finds more files than were approved", async () => {
  const s = auditFixture(); const before = s.r2.keys();
  await runResumeFileAudit({ ...s.env, RESUME_FILE_AUDIT: "delete-dec-2026-max-2" });
  assert.equal(result(s, "delete-dec-2026-max-2").outcome, "refused");
  assert.deepEqual(s.r2.keys().filter((key) => !key.startsWith("ops/")), before);
});

test("approved cleanup deletes only unreferenced resume files, once", async () => {
  const s = auditFixture(); const env = { ...s.env, RESUME_FILE_AUDIT: "delete-dec-2026-max-3" };
  await runResumeFileAudit(env);
  assert.equal(result(s, "delete-dec-2026-max-3").deleted, 3);
  assert.deepEqual(s.r2.keys().filter((key) => !key.startsWith("ops/")), [
    "TRADE-HUSTL3-COMPLETE-EBOOK.pdf",
    "resume-builder/user-1/live/generations/current/docx",
    "resume-builder/user-1/live/generations/current/pdf",
    "resume-builder/user-1/live/generations/uploading/pdf.pdf",
  ]);
  const late = s.r2.add("resume-builder/user-1/live/generations/later/pdf.pdf");
  await runResumeFileAudit(env);
  assert.ok(s.r2.keys().includes(late), "the same approval cannot be reused");
});
