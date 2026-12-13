import assert from "node:assert/strict";
import test from "node:test";
import { sqliteD1 } from "./helpers/sqlite-d1";
import {
  performCrmSync,
  queueCrmSync,
  resetZohoCrmTokenCache,
  splitName,
  zohoCrmSettings,
  ZohoCrmError,
} from "../worker/zoho-crm";
import { handleProgramInquiry } from "../worker/book-program-inquiry";

const live = {
  ZOHO_CRM_SYNC_MODE: "live",
  ZOHO_CRM_CLIENT_ID: "1000.TESTCLIENT",
  ZOHO_CRM_CLIENT_SECRET: "test-client-secret",
  ZOHO_CRM_REFRESH_TOKEN: "1000.test-refresh-token",
};

type Call = { url: string; method: string; headers: Headers; body: string };

/** Fake Zoho accounts + CRM API. `existing` maps module -> email -> record id. */
function fakeZoho(existing: Record<string, Record<string, string>> = {}, overrides: Partial<Record<string, Response>> = {}) {
  const calls: Call[] = [];
  let next = 1;
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const call = { url, method, headers: new Headers(init?.headers), body: init?.body ? String(init.body) : "" };
    calls.push(call);
    const key = `${method} ${new URL(url).pathname}`;
    if (overrides[key]) return overrides[key]!.clone();
    if (key === "POST /oauth/v2/token") return Response.json({ access_token: "access-1", expires_in: 3600 });
    const search = new URL(url).pathname.match(/^\/crm\/v8\/(Leads|Contacts)\/search$/);
    if (search) {
      const email = new URL(url).searchParams.get("email") ?? "";
      const id = existing[search[1]]?.[email];
      return id ? Response.json({ data: [{ id }] }) : new Response(null, { status: 204 });
    }
    if (/^(POST|PUT) \/crm\/v8\/(Leads|Contacts|Deals)$/.test(key)) {
      return Response.json({ data: [{ code: "SUCCESS", status: "success", details: { id: `rec-${next++}` } }] }, { status: method === "POST" ? 201 : 200 });
    }
    return Response.json({ code: "INVALID_URL_PATTERN" }, { status: 404 });
  }) as typeof fetch;
  return { calls, impl };
}

test("the sync is off unless explicitly live with all three credentials and Zoho-owned hosts", () => {
  assert.equal(zohoCrmSettings({}), null);
  assert.equal(zohoCrmSettings({ ...live, ZOHO_CRM_SYNC_MODE: "test" }), null);
  assert.equal(zohoCrmSettings({ ...live, ZOHO_CRM_REFRESH_TOKEN: " " }), null);
  assert.equal(zohoCrmSettings({ ...live, ZOHO_CRM_API_DOMAIN: "https://evil.example.com" }), null);
  assert.equal(zohoCrmSettings({ ...live, ZOHO_CRM_ACCOUNTS_URL: "http://accounts.zoho.com" }), null);
  assert.equal(zohoCrmSettings({ ...live, ZOHO_CRM_ACCOUNTS_URL: "https://accounts.zoho.com.evil.io" }), null);
  const eu = zohoCrmSettings({ ...live, ZOHO_CRM_ACCOUNTS_URL: "https://accounts.zoho.eu/", ZOHO_CRM_API_DOMAIN: "https://www.zohoapis.eu" });
  assert.equal(eu?.accountsUrl, "https://accounts.zoho.eu");
  assert.equal(eu?.apiDomain, "https://www.zohoapis.eu");
});

test("nothing is queued while the sync is off; when live, leads key by email and purchases by order", async () => {
  const { DB, sqlite } = sqliteD1();
  const lead = { type: "lead" as const, source: "website_signup" as const, email: " Pat@Example.com " };
  assert.equal(await queueCrmSync(DB, {}, lead), false);
  assert.equal(await queueCrmSync(DB, live, lead), true);
  assert.equal(await queueCrmSync(DB, live, lead), true);
  const purchase = { type: "purchase" as const, product: "resume_builder" as const, email: "pat@example.com", orderRef: "order-1", amountCents: 999, currency: "usd" };
  assert.equal(await queueCrmSync(DB, live, purchase), true);
  const rows = sqlite.prepare("SELECT job_id, kind, email, next_attempt_at FROM lead_delivery_jobs ORDER BY job_id").all() as Array<Record<string, unknown>>;
  assert.equal(rows.length, 2);
  assert.match(String(rows[0].job_id), /^zoho_crm_sync:lead:[0-9a-f]{64}$/, "lead key is a hash, not the email");
  assert.equal(rows[1].job_id, "zoho_crm_sync:purchase:resume_builder:order-1");
  assert.ok(rows.every((row) => row.kind === "zoho_crm_sync" && row.email === "pat@example.com"));
  assert.ok(rows.every((row) => Number(row.next_attempt_at) <= Math.floor(Date.now() / 1000) + 1), "picked up by the next sweep");
  assert.equal(await queueCrmSync(undefined, live, lead), false, "never throws without a database");
});

test("a new lead is created with only the facts given; the email labels a nameless lead", async () => {
  resetZohoCrmTokenCache();
  const zoho = fakeZoho();
  await performCrmSync(live, { type: "lead", source: "website_signup", email: "pat@example.com", description: "Website sign-up." }, zoho.impl);
  assert.deepEqual(zoho.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`), [
    "POST /oauth/v2/token",
    "GET /crm/v8/Leads/search",
    "POST /crm/v8/Leads",
  ]);
  assert.equal(zoho.calls[1].headers.get("authorization"), "Zoho-oauthtoken access-1");
  assert.deepEqual(JSON.parse(zoho.calls[2].body), { data: [{ Last_Name: "pat@example.com", Email: "pat@example.com", Description: "Website sign-up." }] });
  const token = new URLSearchParams(zoho.calls[0].body);
  assert.equal(token.get("grant_type"), "refresh_token");
  assert.equal(token.get("refresh_token"), live.ZOHO_CRM_REFRESH_TOKEN);
});

test("an existing lead is never renamed; only new details are added", async () => {
  resetZohoCrmTokenCache();
  const zoho = fakeZoho({ Leads: { "pat@example.com": "lead-9" } });
  await performCrmSync(live, { type: "lead", source: "program_inquiry", email: "pat@example.com", lastName: "Other", company: "Valley Tech", description: "Inquiry." }, zoho.impl);
  const update = zoho.calls.find((call) => call.method === "PUT");
  assert.deepEqual(JSON.parse(update!.body), { data: [{ id: "lead-9", Company: "Valley Tech", Description: "Inquiry." }] });

  const quiet = fakeZoho({ Leads: { "pat@example.com": "lead-9" } });
  await performCrmSync(live, { type: "lead", source: "website_signup", email: "pat@example.com" }, quiet.impl);
  assert.equal(quiet.calls.filter((call) => call.method !== "GET").length, 0, "nothing to add means no write");
});

test("a purchase links a new Contact to one Closed Won Deal for the order", async () => {
  resetZohoCrmTokenCache();
  const zoho = fakeZoho();
  await performCrmSync(live, {
    type: "purchase", product: "resume_builder", email: "pat@example.com", fullName: "Pat Q. Rivera",
    orderRef: "order-1", amountCents: 999, currency: "usd",
  }, zoho.impl, new Date("2026-12-13T15:00:00Z"));
  const contact = JSON.parse(zoho.calls.find((call) => call.url.endsWith("/Contacts") && call.method === "POST")!.body);
  assert.deepEqual(contact, { data: [{ Last_Name: "Rivera", Email: "pat@example.com", First_Name: "Pat Q." }] });
  const deal = JSON.parse(zoho.calls.find((call) => call.url.endsWith("/Deals"))!.body).data[0];
  assert.deepEqual(deal, {
    Deal_Name: "TRADE HUSTL3 Resume Builder package",
    Stage: "Closed Won",
    Amount: 9.99,
    Closing_Date: "2026-12-13",
    Contact_Name: { id: "rec-1" },
    Description: "Website order order-1 (USD 9.99).",
  });
});

test("an existing Contact is reused for a purchase", async () => {
  resetZohoCrmTokenCache();
  const zoho = fakeZoho({ Contacts: { "pat@example.com": "contact-7" } });
  await performCrmSync(live, { type: "purchase", product: "ebook", email: "pat@example.com", orderRef: "cs_test_1", amountCents: 999, currency: "usd" }, zoho.impl);
  assert.equal(zoho.calls.filter((call) => call.url.endsWith("/Contacts")).length, 0);
  const deal = JSON.parse(zoho.calls.find((call) => call.url.endsWith("/Deals"))!.body).data[0];
  assert.equal(deal.Deal_Name, "TRADE HUSTL3 eBook");
  assert.deepEqual(deal.Contact_Name, { id: "contact-7" });
});

test("Zoho failures throw a log-safe error so the queue retries, and the token is reused", async () => {
  resetZohoCrmTokenCache();
  const rejected = fakeZoho({}, { "POST /crm/v8/Leads": Response.json({ data: [{ code: "MANDATORY_NOT_FOUND", status: "error", message: "Pat <pat@example.com> missing" }] }, { status: 400 }) });
  await assert.rejects(
    performCrmSync(live, { type: "lead", source: "website_signup", email: "pat@example.com" }, rejected.impl),
    (error: unknown) => error instanceof ZohoCrmError && !/pat@example\.com|Pat/.test(error.message),
  );
  const tokenCalls = () => rejected.calls.filter((call) => call.url.endsWith("/oauth/v2/token")).length;
  await performCrmSync(live, { type: "lead", source: "website_signup", email: "new@example.com" }, fakeZoho().impl).catch(() => {});
  assert.equal(tokenCalls(), 1);

  resetZohoCrmTokenCache();
  const badToken = fakeZoho({}, { "POST /oauth/v2/token": Response.json({ error: "invalid_code" }, { status: 400 }) });
  await assert.rejects(performCrmSync(live, { type: "lead", source: "website_signup", email: "pat@example.com" }, badToken.impl), /token refresh failed with status 400 \(invalid_code\)/);
  await assert.rejects(performCrmSync({}, { type: "lead", email: "pat@example.com" }, badToken.impl), /not configured/);
  await assert.rejects(performCrmSync(live, { type: "refund" }, fakeZoho().impl), /unknown event/);
});

test("splitName only splits what the person typed", () => {
  assert.deepEqual(splitName(undefined), { firstName: "", lastName: "" });
  assert.deepEqual(splitName("  Rivera "), { firstName: "", lastName: "Rivera" });
  assert.deepEqual(splitName("Pat  Rivera"), { firstName: "Pat", lastName: "Rivera" });
});

test("program inquiries are handed to the CRM hook after they are saved", async () => {
  const { DB } = sqliteD1();
  const queued: unknown[] = [];
  const response = await handleProgramInquiry(new Request("https://tradehustl3.com/api/book/program-inquiry", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://tradehustl3.com" },
    body: JSON.stringify({
      organization: "Valley Tech", contactName: "Pat Rivera", email: "pat@example.com", role: "Director",
      programType: "Trade school or technical college", format: "Paperback", copies: 25, neededBy: "", message: "Fall cohort",
    }),
  }), { DB } as never, {
    siteUrl: "https://tradehustl3.com",
    checkRateLimit: async () => true,
    sha256Hex: async (value) => value,
    requestIp: () => "203.0.113.9",
    readJsonBody: async (request) => request.json() as Promise<Record<string, unknown>>,
    syncContact: async () => {},
    queueContactSync: async () => true,
    logEvent: () => {},
    queueCrmLead: async (inquiry) => { queued.push(inquiry); },
  });
  const body = await response.json() as { ok: boolean; message?: string };
  if (!body.ok) {
    // Field names or allowed values changed: report the validator's message.
    assert.fail(`inquiry rejected: ${body.message}`);
  }
  assert.equal(queued.length, 1);
  assert.equal((queued[0] as { organization: string }).organization, "Valley Tech");
});

test("the privacy policy discloses the Zoho CRM sync", async () => {
  const { readFileSync } = await import("node:fs");
  const privacy = readFileSync(new URL("../app/privacy/page.tsx", import.meta.url), "utf8");
  assert.match(privacy, /Zoho CRM for customer and partner records/);
});
