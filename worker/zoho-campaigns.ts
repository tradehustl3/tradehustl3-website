// US data center. Keep the Campaigns OAuth grant separate from CPaaS sending keys.
export type CampaignsEnv = {
  ZOHO_CAMPAIGNS_MODE?: string;
  ZOHO_CAMPAIGNS_CLIENT_ID?: string;
  ZOHO_CAMPAIGNS_CLIENT_SECRET?: string;
  ZOHO_CAMPAIGNS_REFRESH_TOKEN?: string;
  ZOHO_CAMPAIGNS_LIST_KEY?: string;
};

export function routesToCampaigns(env: CampaignsEnv, email: string) {
  return env.ZOHO_CAMPAIGNS_MODE === "live" ||
    (env.ZOHO_CAMPAIGNS_MODE === "test" && email.trim().toLowerCase() === "founder@tradehustl3.com");
}

let cached: { grant: string; expires: number; value: Promise<string> } | undefined;

async function refresh(client_id: string, client_secret: string, refresh_token: string) {
  const res = await fetch("https://accounts.zoho.com/oauth/v2/token", {
    method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({ grant_type: "refresh_token", client_id, client_secret, refresh_token }),
  });
  if (!res.ok) throw new Error("Campaigns authorization unavailable");
  const data = await res.json() as { access_token?: string };
  if (!data.access_token) throw new Error("Campaigns authorization failed");
  return data.access_token;
}

// The destination list must have confirmed signup enabled before live mode.
export async function requestConfirmation(env: CampaignsEnv, email: string, source: string) {
  if (!routesToCampaigns(env, email)) throw new Error("Campaigns routing disabled");
  const id = env.ZOHO_CAMPAIGNS_CLIENT_ID?.trim();
  const secret = env.ZOHO_CAMPAIGNS_CLIENT_SECRET?.trim();
  const grant = env.ZOHO_CAMPAIGNS_REFRESH_TOKEN?.trim();
  const key = env.ZOHO_CAMPAIGNS_LIST_KEY?.trim();
  if (!id || !secret || !grant || !key) throw new Error("Campaigns settings incomplete");
  if (!cached || cached.grant !== grant || cached.expires <= Date.now()) {
    cached = { grant, expires: Date.now() + 45 * 60_000, value: refresh(id, secret, grant) };
  }
  const current = cached;
  try {
    const token = await current.value;
    const res = await fetch("https://campaigns.zoho.com/api/v1.1/json/listsubscribe", {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Zoho-oauthtoken " + token },
      body: new URLSearchParams({
        listkey: key, resfmt: "JSON", source,
        contactinfo: JSON.stringify({ "Contact Email": email }),
      }),
    });
    if (res.status === 401 && cached === current) cached = undefined;
    if (!res.ok) throw new Error("Campaigns request failed");
    const result = await res.json() as { code?: string | number; status?: string };
    if (result.status !== "success" || String(result.code) !== "0") throw new Error("Campaigns declined signup");
  } catch {
    await current.value.catch(() => { if (cached === current) cached = undefined; });
    throw new Error("Campaigns confirmation request failed");
  }
}
