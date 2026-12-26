import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runAutomaticCoverLetters } from "../worker/cover-letter";
import { readDocxText, readPdfText } from "../worker/document-verification";
import { handleResumeBuilderRoute } from "../worker/resume-builder";
import { fixtureModelDraft, fixtureUploadedIntake, FIXTURE_TARGET_TITLE, FIXTURE_TRADE } from "./helpers/production-resume-fixture";
import { modelReturns } from "./helpers/resume-generation-harness";
import { seedSession, sqliteD1, TEST_SESSION } from "./helpers/sqlite-d1";

// TEST-ONLY: fictional customer, real SQLite with this repo's migrations.
const OPENING = "I am interested in the building equipment mechanic role.";
const coverDraft = { paragraphs: [OPENING, "My experience includes HVAC equipment maintenance and repair.", "I welcome the opportunity to discuss the position."] };

function setup(options: { email?: string; order?: string; entitlement?: string; paidAt?: string; env?: Record<string, string>; fail?: boolean } = {}) {
  const { DB, sqlite } = sqliteD1();
  seedSession(sqlite, "user-1", options.email ?? "account@example.com");
  sqlite.prepare("INSERT INTO resumes (resume_id,user_id,trade,title,intake_json,generated_json,status,theme,generation_track) VALUES ('r','user-1',?,?,?,?,'ready','plain','plain')")
    .run(FIXTURE_TRADE, FIXTURE_TARGET_TITLE, JSON.stringify(fixtureUploadedIntake()), JSON.stringify(fixtureModelDraft()));
  sqlite.prepare("INSERT INTO resume_orders (order_id,user_id,resume_id,email,plan,amount_total,currency,status,paid_at) VALUES ('o','user-1','r','account@example.com','resume_mvp_999',999,'usd',?,datetime('now',?))")
    .run(options.order ?? "paid", options.paidAt ?? "-1 minute");
  sqlite.prepare("INSERT INTO entitlements (entitlement_id,user_id,resume_id,kind,plan,status,credits_total,credits_used,source_order_id,corrections_expire_at) VALUES ('e','user-1','r','one_time','resume_mvp_999',?,4,1,'o',unixepoch()+604800)")
    .run(options.entitlement ?? "active");
  const objects = new Map<string, Uint8Array>();
  const BOOKS = {
    async put(key: string, bytes: Uint8Array) { objects.set(key, bytes); },
    async get(key: string) { return objects.has(key) ? { body: objects.get(key), text: async () => new TextDecoder().decode(objects.get(key)) } : null; },
    async delete(key: string) { objects.delete(key); },
  } as unknown as R2Bucket;
  const env = { DB, BOOKS, RESUME_AI_PROVIDER: "gemini", RESUME_AI_BRIDGE_URL: "https://bridge.example", RESUME_AI_BRIDGE_SECRET: "test", ...options.env };
  const state = { calls: 0, fail: options.fail ?? false };
  const dependencies = {
    geminiFetch: (async (url: Parameters<typeof fetch>[0], init?: RequestInit) => {
      state.calls += 1;
      if (state.fail) throw new Error("test outage");
      return modelReturns(coverDraft as never)(url, init);
    }) as typeof fetch,
  };
  const call = async (method: string, suffix = "", body?: object) => {
    const response = await handleResumeBuilderRoute(new Request(`https://tradehustl3.com/api/resume-builder/resumes/r${suffix}`, {
      method, headers: { Cookie: `tradehustl3_resume_session=${TEST_SESSION}`, Origin: "https://tradehustl3.com", "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env as never, dependencies);
    return { status: response!.status, body: await response!.json() as { resume: { packageStatus: string; coverLetter: Record<string, unknown> }; message: string } };
  };
  return {
    sqlite, state, objects, call,
    sweep: () => runAutomaticCoverLetters(env as never, dependencies),
    formats: () => (sqlite.prepare("SELECT format FROM resume_files WHERE format LIKE 'cover%' ORDER BY format").all() as Array<{ format: string }>).map((row) => row.format),
    creditsUsed: () => (sqlite.prepare("SELECT credits_used AS n FROM entitlements").get() as { n: number }).n,
  };
}

test("a paid package gets one cover letter, readable in both files, without using a correction", async () => {
  const s = setup();
  let status = await s.call("GET");
  assert.equal(status.body.resume.packageStatus, "preparing");
  assert.equal(status.body.resume.coverLetter.preparing, true);
  await Promise.all([s.sweep(), s.sweep()]);
  await s.sweep();
  assert.equal(s.state.calls, 1, "overlapping and repeated runs write one letter");
  assert.deepEqual(s.formats(), ["cover_docx", "cover_json", "cover_pdf"]);
  assert.equal(s.creditsUsed(), 1);
  const file = (suffix: string) => [...s.objects].find(([key]) => key.endsWith(suffix))![1];
  assert.match((await readPdfText(file("cover_pdf.pdf"))).join(" ").replace(/\s+/g, " "), /building equipment mechanic role/);
  assert.match(await readDocxText(file("cover_docx.docx")), /building equipment mechanic role/);
  status = await s.call("GET");
  assert.equal(status.body.resume.coverLetter.generated, true);
  assert.equal(status.body.resume.coverLetter.canPersonalize, true);
});

test("the customer's own first build after an automatic letter is free, once; the next change is a correction", async () => {
  const s = setup();
  await s.sweep();
  assert.equal((await s.call("POST", "/cover-letter/generate", {})).status, 409, "nothing to add");
  assert.equal((await s.call("POST", "/cover-letter/generate", { companyName: "Example Mechanical" })).status, 200);
  assert.equal(s.creditsUsed(), 1);
  const { coverLetter } = (await s.call("GET")).body.resume;
  assert.equal(coverLetter.canPersonalize, false);
  assert.equal(coverLetter.companyName, "Example Mechanical");
  assert.equal((await s.call("POST", "/cover-letter/generate", { companyName: "Another Example" })).status, 409);
  assert.equal((await s.call("POST", "/cover-letter/generate", { correctionRequest: "Make it more direct." })).status, 200);
  assert.equal(s.creditsUsed(), 2);
});

for (const [name, options] of Object.entries({
  "an unpaid order": { order: "pending" },
  "a refunded order": { order: "refunded" },
  "a revoked entitlement": { entitlement: "revoked" },
  "a purchase older than a week": { paidAt: "-8 days" },
  "the off switch": { env: { RESUME_AUTO_COVER_LETTER: "off" } },
  "the checkout test account": { email: smokeEmail() },
})) {
  test(`${name} makes no AI call`, async () => {
    const s = setup(options);
    await s.sweep();
    assert.equal(s.state.calls, 0);
    assert.deepEqual(s.formats(), []);
  });
}

function smokeEmail(): string {
  const source = readFileSync(new URL("../worker/resume-builder-base.ts", import.meta.url), "utf8");
  return source.match(/SMOKE_TEST_EMAIL = "([^"]+)"/)![1];
}

test("a failed attempt waits 30 minutes, stops after five, and the customer can still build it", async () => {
  const s = setup({ fail: true, paidAt: "-1 day" });
  const later = () => s.sqlite.exec("UPDATE resume_generations SET created_at = datetime(created_at, '-31 minutes') WHERE outcome = 'error'");
  await s.sweep();
  const perAttempt = s.state.calls;
  await s.sweep();
  assert.equal(s.state.calls, perAttempt, "no immediate retry");
  for (let run = 0; run < 8; run += 1) { later(); await s.sweep(); }
  assert.equal(s.state.calls, perAttempt * 5);
  assert.equal(s.objects.size, 0);
  assert.equal(s.creditsUsed(), 1);
  const { packageStatus, coverLetter } = (await s.call("GET")).body.resume;
  assert.deepEqual([packageStatus, coverLetter.preparing], ["action_needed", false]);
  s.state.fail = false;
  assert.equal((await s.call("POST", "/cover-letter/generate", { targetJobTitle: "Building Equipment Mechanic" })).status, 200);
});
