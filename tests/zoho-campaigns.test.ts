import test from "node:test";
import assert from "node:assert/strict";
import { routesToCampaigns, requestConfirmation } from "../worker/zoho-campaigns";

const env = { ZOHO_CAMPAIGNS_MODE: "test", ZOHO_CAMPAIGNS_CLIENT_ID: "client",
  ZOHO_CAMPAIGNS_CLIENT_SECRET: "secret", ZOHO_CAMPAIGNS_REFRESH_TOKEN: "refresh",
  ZOHO_CAMPAIGNS_LIST_KEY: "list" };
const founder = "founder@tradehustl3.com";

test("Campaigns defaults off and isolates the founder in test mode", async t => {
  const call = t.mock.method(globalThis, "fetch", async () => new Response());
  assert.equal(routesToCampaigns({}, founder), false);
  assert.equal(routesToCampaigns(env, founder), true);
  assert.equal(routesToCampaigns({ ZOHO_CAMPAIGNS_MODE: "live" }, "reader@example.org"), true);
  await assert.rejects(requestConfirmation(env, "reader@example.org", "website"));
  await assert.rejects(requestConfirmation({ ZOHO_CAMPAIGNS_MODE: "live" }, founder, "website"));
  assert.equal(call.mock.callCount(), 0);
});

test("subscribe uses scoped credentials, rejects API errors on HTTP 200 and never falls back", async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls.push(url);
    assert.equal(init.redirect, "manual");
    if (url === "https://accounts.zoho.com/oauth/v2/token") {
      return Response.json({ access_token: "access" });
    }
    assert.equal(url, "https://campaigns.zoho.com/api/v1.1/json/listsubscribe");
    assert.equal(new Headers(init.headers).get("Authorization"), "Zoho-oauthtoken access");
    const data = new URLSearchParams(String(init.body));
    assert.equal(data.get("listkey"), "list");
    assert.deepEqual(JSON.parse(data.get("contactinfo")!), { "Contact Email": founder });
    return Response.json(calls.length === 2 ? { status: "success", code: "0" } : { status: "error", code: "2501" });
  });
  await requestConfirmation(env, founder, "website");
  await assert.rejects(requestConfirmation(env, founder, "website"), /confirmation request failed/);
  assert.equal(calls.length, 3);
});
