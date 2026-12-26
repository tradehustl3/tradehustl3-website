import assert from "node:assert/strict";
import test from "node:test";
import {
  CAMPAIGNS_SUBSCRIBE_URL,
  campaignsConfigured,
  campaignsMode,
  campaignsRoutes,
  resetCampaignsTokenCache,
  subscribeToCampaigns,
  type ZohoCampaignsEnv,
} from "../worker/zoho-campaigns";

const TOKEN_URL = "https://accounts.zoho.com/oauth/v2/token";
const CONFIRMATION = { code: "0", status: "success", message: "A confirmation email is sent to the user. User needs to confirm to complete the subscription." };

function liveEnv(overrides: Partial<ZohoCampaignsEnv> = {}): ZohoCampaignsEnv {
  return {
    ZOHO_CAMPAIGNS_MODE: "live",
    ZOHO_CAMPAIGNS_CLIENT_ID: "client-id",
    ZOHO_CAMPAIGNS_CLIENT_SECRET: "client-secret",
    ZOHO_CAMPAIGNS_REFRESH_TOKEN: "refresh-token",
    ZOHO_CAMPAIGNS_LIST_KEY: "list-key",
    ...overrides,
  };
}

type Call = { url: string; init: RequestInit; form: Record<string, string> };

function mockZoho(t: { mock: { method: typeof test.mock.method } }, replies: Array<Response | (() => Response)>) {
  const calls: Call[] = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const form = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : {};
    calls.push({ url: String(input), init, form });
    const next = replies.shift();
    if (!next) throw new Error("unexpected fetch");
    return typeof next === "function" ? next() : next;
  });
  return calls;
}

test("mode defaults to off and only 'test' or 'live' turn sending on", () => {
  assert.equal(campaignsMode({}), "off");
  assert.equal(campaignsMode({ ZOHO_CAMPAIGNS_MODE: " LIVE " }), "live");
  assert.equal(campaignsMode({ ZOHO_CAMPAIGNS_MODE: "test" }), "test");
  assert.equal(campaignsMode({ ZOHO_CAMPAIGNS_MODE: "on" }), "off");
  assert.equal(campaignsRoutes({}, "a@example.com"), false);
  assert.equal(campaignsRoutes({ ZOHO_CAMPAIGNS_MODE: "live" }, "a@example.com"), true);
});

test("test mode routes only the test address, founder@ by default", () => {
  const env = { ZOHO_CAMPAIGNS_MODE: "test" };
  assert.equal(campaignsRoutes(env, "Founder@TradeHustl3.com"), true);
  assert.equal(campaignsRoutes(env, "reader@example.com"), false);
  const custom = { ZOHO_CAMPAIGNS_MODE: "test", ZOHO_CAMPAIGNS_TEST_EMAIL: "qa@example.com" };
  assert.equal(campaignsRoutes(custom, "qa@example.com"), true);
  assert.equal(campaignsRoutes(custom, "founder@tradehustl3.com"), false);
});

test("configured needs all four settings, ignoring blanks", () => {
  assert.equal(campaignsConfigured(liveEnv()), true);
  assert.equal(campaignsConfigured(liveEnv({ ZOHO_CAMPAIGNS_LIST_KEY: "  " })), false);
  assert.equal(campaignsConfigured({}), false);
});

test("a double opt-in sign-up refreshes the token once, posts the list form and reports the confirmation", async (t) => {
  resetCampaignsTokenCache();
  const calls = mockZoho(t, [
    Response.json({ access_token: "access-1" }),
    Response.json(CONFIRMATION),
    Response.json(CONFIRMATION),
  ]);
  const env = liveEnv();
  assert.equal(await subscribeToCampaigns(env, { email: "reader@example.com", source: "book_sample" }, 1_000), "confirmation_sent");
  assert.equal(await subscribeToCampaigns(env, { email: "second@example.com", source: "website" }, 2_000), "confirmation_sent");

  assert.deepEqual(calls.map((call) => call.url), [TOKEN_URL, CAMPAIGNS_SUBSCRIBE_URL, CAMPAIGNS_SUBSCRIBE_URL]);
  assert.deepEqual(calls[0].form, { grant_type: "refresh_token", client_id: "client-id", client_secret: "client-secret", refresh_token: "refresh-token" });
  assert.equal(new Headers(calls[1].init.headers).get("authorization"), "Zoho-oauthtoken access-1");
  assert.equal(calls[1].init.redirect, "manual");
  assert.deepEqual(calls[1].form, {
    listkey: "list-key",
    resfmt: "JSON",
    source: "book_sample",
    contactinfo: JSON.stringify({ "Contact Email": "reader@example.com" }),
  });
});

test("a list without confirmation reports a direct add, and the source is sanitized", async (t) => {
  resetCampaignsTokenCache();
  const calls = mockZoho(t, [
    Response.json({ access_token: "access-1" }),
    Response.json({ code: "0", status: "success", message: "User successfully subscribed." }),
  ]);
  assert.equal(await subscribeToCampaigns(liveEnv(), { email: "a@example.com", source: "<script>x</script>" }), "subscribed");
  assert.equal(calls[1].form.source, "scriptxscript");
});

test("the access token is refreshed after it ages out", async (t) => {
  resetCampaignsTokenCache();
  const calls = mockZoho(t, [
    Response.json({ access_token: "access-1" }),
    Response.json(CONFIRMATION),
    Response.json({ access_token: "access-2" }),
    Response.json(CONFIRMATION),
  ]);
  await subscribeToCampaigns(liveEnv(), { email: "a@example.com", source: "website" }, 0);
  await subscribeToCampaigns(liveEnv(), { email: "b@example.com", source: "website" }, 46 * 60_000);
  assert.equal(calls.filter((call) => call.url === TOKEN_URL).length, 2);
  assert.equal(new Headers(calls[3].init.headers).get("authorization"), "Zoho-oauthtoken access-2");
});

test("failures throw without the address, and a rejected token is not reused", async (t) => {
  resetCampaignsTokenCache();
  const calls = mockZoho(t, [
    Response.json({ access_token: "access-1" }),
    Response.json({ code: "2501", status: "error", message: "reader@example.com is already unsubscribed" }),
    Response.json({ access_token: "access-2" }),
    new Response("nope", { status: 500 }),
    new Response("not json", { status: 200 }),
  ]);
  const contact = { email: "reader@example.com", source: "website" };
  for (const expected of [/declined the sign-up \(code 2501\)/, /failed with status 500/, /unreadable reply/]) {
    await assert.rejects(subscribeToCampaigns(liveEnv(), contact), (error: Error) => {
      assert.match(error.message, expected);
      assert.doesNotMatch(error.message, /reader@example\.com/);
      return true;
    });
  }
  assert.equal(calls.filter((call) => call.url === TOKEN_URL).length, 2, "a declined reply forces a fresh token; an HTTP 500 does not");
});

test("a failed token refresh is not cached", async (t) => {
  resetCampaignsTokenCache();
  const calls = mockZoho(t, [
    new Response("bad", { status: 400 }),
    Response.json({ access_token: "access-1" }),
    Response.json(CONFIRMATION),
  ]);
  await assert.rejects(subscribeToCampaigns(liveEnv(), { email: "a@example.com", source: "website" }), /authorization failed with status 400/);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(await subscribeToCampaigns(liveEnv(), { email: "a@example.com", source: "website" }), "confirmation_sent");
  assert.equal(calls.length, 3);
});

test("nothing is sent when routing is off or settings are missing", async (t) => {
  resetCampaignsTokenCache();
  const calls = mockZoho(t, []);
  await assert.rejects(subscribeToCampaigns({}, { email: "a@example.com", source: "website" }), /routing is off/);
  await assert.rejects(subscribeToCampaigns({ ZOHO_CAMPAIGNS_MODE: "test" }, { email: "a@example.com", source: "website" }), /routing is off/);
  await assert.rejects(subscribeToCampaigns(liveEnv({ ZOHO_CAMPAIGNS_CLIENT_SECRET: "" }), { email: "a@example.com", source: "website" }), /not configured/);
  assert.equal(calls.length, 0);
});
