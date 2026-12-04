import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { notifyResumeRecovery } from "../worker/resume-recovery";
import { handleResumeBuilderRoute } from "../worker/resume-builder-monitored";

const webhook = "https://recovery.example.test/webhook";
const secret = "recovery-webhook-test-secret-0123456789abcdef";

function configure(t: TestContext) {
  const previous = process.env.N8N_RESUME_RECOVERY_WEBHOOK_URL;
  const previousSecret = process.env.N8N_RESUME_RECOVERY_WEBHOOK_SECRET;
  process.env.N8N_RESUME_RECOVERY_WEBHOOK_URL = webhook;
  process.env.N8N_RESUME_RECOVERY_WEBHOOK_SECRET = secret;
  t.after(() => {
    if (previous === undefined) delete process.env.N8N_RESUME_RECOVERY_WEBHOOK_URL;
    else process.env.N8N_RESUME_RECOVERY_WEBHOOK_URL = previous;
    if (previousSecret === undefined) delete process.env.N8N_RESUME_RECOVERY_WEBHOOK_SECRET;
    else process.env.N8N_RESUME_RECOVERY_WEBHOOK_SECRET = previousSecret;
  });
  const jobs: Promise<unknown>[] = [];
  const context = { waitUntil(job: Promise<unknown>) { jobs.push(job); } };
  return { jobs, context };
}

test("recovery POST contains exactly the normalized payload", async (t) => {
  const { jobs, context } = configure(t);
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  notifyResumeRecovery({ resumeId: " resume-1 \n", email: " member@example.com \n", emailEligible: true }, context);
  await Promise.all(jobs);
  assert.equal(request.mock.callCount(), 1);
  assert.equal(jobs.length, 1);
  const [url, init] = request.mock.calls[0].arguments;
  assert.equal(url, webhook);
  assert.equal(init?.method, "POST");
  assert.equal(new Headers(init?.headers).get("content-type"), "application/json");
  assert.equal(new Headers(init?.headers).get("authorization"), `Bearer ${secret}`);
  assert.deepEqual(JSON.parse(String(init?.body)), {
    resumeId: "resume-1", email: "member@example.com", emailEligible: true,
  });
  assert.ok(init?.signal instanceof AbortSignal);
  assert.equal(init?.redirect, "manual", "Cloudflare Workers throw on redirect: \"error\"");
});

test("recovery never calls the webhook without a 32+ character secret", async (t) => {
  const { jobs, context } = configure(t);
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  for (const value of [undefined, "", "   ", "too-short-secret"]) {
    if (value === undefined) delete process.env.N8N_RESUME_RECOVERY_WEBHOOK_SECRET;
    else process.env.N8N_RESUME_RECOVERY_WEBHOOK_SECRET = value;
    notifyResumeRecovery({ resumeId: "resume-1", email: "member@example.com", emailEligible: true }, context);
  }
  await Promise.all(jobs);
  assert.equal(request.mock.callCount(), 0);
  assert.equal(jobs.length, 0);
});

test("worker bindings take precedence over process.env", async (t) => {
  const { jobs, context } = configure(t);
  delete process.env.N8N_RESUME_RECOVERY_WEBHOOK_URL;
  delete process.env.N8N_RESUME_RECOVERY_WEBHOOK_SECRET;
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  const bindingSecret = "binding-recovery-secret-0123456789abcdefghij";
  notifyResumeRecovery({ resumeId: "resume-1", email: "member@example.com", emailEligible: true }, context, {
    N8N_RESUME_RECOVERY_WEBHOOK_URL: " https://binding.example.test/hook ",
    N8N_RESUME_RECOVERY_WEBHOOK_SECRET: bindingSecret,
  });
  await Promise.all(jobs);
  assert.equal(request.mock.callCount(), 1);
  const [url, init] = request.mock.calls[0].arguments;
  assert.equal(url, "https://binding.example.test/hook");
  assert.equal(new Headers(init?.headers).get("authorization"), `Bearer ${bindingSecret}`);
});

test("recovery skips missing data, ineligible email, and missing configuration", async (t) => {
  const { jobs, context } = configure(t);
  const request = t.mock.method(globalThis, "fetch", async () => new Response());
  for (const resumeId of [undefined, null, "", " \n"]) {
    notifyResumeRecovery({ resumeId, email: "member@example.com", emailEligible: true }, context);
  }
  for (const email of [undefined, null, "", " \n"]) {
    notifyResumeRecovery({ resumeId: "resume-1", email, emailEligible: true }, context);
  }
  notifyResumeRecovery({ resumeId: "resume-1", email: "member@example.com", emailEligible: false }, context);
  delete process.env.N8N_RESUME_RECOVERY_WEBHOOK_URL;
  notifyResumeRecovery({ resumeId: "resume-1", email: "member@example.com", emailEligible: true }, context);
  process.env.N8N_RESUME_RECOVERY_WEBHOOK_URL = "  ";
  notifyResumeRecovery({ resumeId: "resume-1", email: "member@example.com", emailEligible: true }, context);
  await Promise.all(jobs);
  assert.equal(request.mock.callCount(), 0);
  assert.equal(jobs.length, 0);
});

function createFixture(email = " member@example.com ", failSave = false) {
  const saved: unknown[][] = [];
  const DB = {
    prepare(sql: string) {
      return { bind(...values: unknown[]) {
        return {
          async first() {
            if (sql.includes("FROM sessions s")) return { user_id: "user-1", email, full_name: "Member" };
            if (sql.includes("RETURNING count")) return { count: 1 };
            return null;
          },
          async run() {
            if (failSave) throw new Error("Database unavailable");
            saved.push(values);
            return { meta: { changes: 1 } };
          },
        };
      } };
    },
  } as unknown as D1Database;
  const request = new Request("https://tradehustl3.com/api/resume-builder/resumes", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `tradehustl3_resume_session=${"A".repeat(43)}` },
    body: JSON.stringify({ trade: "HVAC & Refrigeration", title: "My resume", intake: { contact: { email: "untrusted@example.com" } } }),
  });
  return { DB, request, saved };
}

for (const failure of ["network", "http", "synchronous", "pending"] as const) {
  test(`saved resume succeeds with ${failure} webhook failure`, async (t) => {
    const { jobs, context } = configure(t);
    const fixture = createFixture();
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    let savedAtSend = false;
    const request = t.mock.method(globalThis, "fetch", () => {
      savedAtSend = fixture.saved.length === 1;
      if (failure === "synchronous") throw new Error("fetch failed");
      if (failure === "network") return Promise.reject(new Error("n8n unavailable"));
      if (failure === "pending") return pending;
      return Promise.resolve(new Response(null, { status: 503 }));
    });
    try {
      const response = await handleResumeBuilderRoute(fixture.request, { DB: fixture.DB }, { recoveryContext: context });
      assert.equal(response?.status, 201);
      assert.equal((await response!.json() as { resumeId: string }).resumeId, fixture.saved[0][0]);
      assert.equal(request.mock.callCount(), 1);
      assert.equal(jobs.length, 1);
      assert.equal(savedAtSend, true, "send only after persistence");
      const [, init] = request.mock.calls[0].arguments;
      assert.deepEqual(JSON.parse(String(init?.body)), {
        resumeId: fixture.saved[0][0], email: "member@example.com", emailEligible: true,
      });
    } finally {
      finish(new Response(null, { status: 503 }));
      await Promise.all(jobs);
    }
  });
}

test("invalid account email and unsuccessful creation never notify recovery", async (t) => {
  const { jobs, context } = configure(t);
  const request = t.mock.method(globalThis, "fetch", async () => new Response());
  for (const email of ["", "  ", "invalid"]) {
    const fixture = createFixture(email);
    const response = await handleResumeBuilderRoute(fixture.request, { DB: fixture.DB }, { recoveryContext: context });
    assert.equal(response?.status, 201);
  }
  const fixture = createFixture("member@example.com", true);
  // A failed save answers with JSON 500 (never a thrown request / raw error page)
  // and still never notifies recovery.
  const failed = await handleResumeBuilderRoute(fixture.request, { DB: fixture.DB }, { recoveryContext: context });
  assert.equal(failed?.status, 500);
  assert.equal((await failed?.json() as { ok?: unknown }).ok, false);
  const unauthenticated = createFixture();
  unauthenticated.request.headers.delete("Cookie");
  const response = await handleResumeBuilderRoute(unauthenticated.request, { DB: unauthenticated.DB }, { recoveryContext: context });
  assert.equal(response?.status, 401);
  assert.equal(request.mock.callCount(), 0);
  assert.equal(jobs.length, 0);
});

test("scheduling failure cannot escape into the resume response", async (t) => {
  configure(t);
  t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  const fixture = createFixture();
  const response = await handleResumeBuilderRoute(fixture.request, { DB: fixture.DB }, {
    recoveryContext: { waitUntil() { throw new Error("context unavailable"); } },
  });
  assert.equal(response?.status, 201);
});

test("recovery treats a redirect from the webhook as a rejection, not a delivery", async (t) => {
  const { jobs, context } = configure(t);
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 302, headers: { location: "https://elsewhere.example.test/" } }));
  const warn = t.mock.method(console, "warn", () => {});
  notifyResumeRecovery({ resumeId: "resume-1", email: "member@example.com", emailEligible: true }, context);
  await Promise.all(jobs);
  assert.deepEqual(warn.mock.calls.map((call) => call.arguments), [["Resume recovery webhook rejected", 302]]);
});

test("no Worker fetch uses redirect \"error\", which workerd rejects before sending", () => {
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|tsx|js|mjs)$/.test(entry.name) && /redirect:\s*["']error["']/.test(readFileSync(path, "utf8"))) offenders.push(path);
    }
  };
  walk(join(import.meta.dirname, "..", "worker"));
  assert.deepEqual(offenders, []);
});
