import type { Candidate, ProviderKeys } from "./benchmark-core";

/** Free: listing models uses no tokens. Gemini's bridge has no such call, so it is not checked. */
const MODEL_LISTS = {
  anthropic: { url: "https://api.anthropic.com/v1/models?limit=1000", headers: (keys: ProviderKeys) => ({ "x-api-key": keys.ANTHROPIC_API_KEY!.trim(), "anthropic-version": "2023-06-01" }) },
  openai: { url: "https://api.openai.com/v1/models", headers: (keys: ProviderKeys) => ({ Authorization: `Bearer ${keys.OPENAI_API_KEY!.trim()}` }) },
} as const;

export type KeyCheck = { ok: boolean; message: string };

/** Says whether a key works and can use the model. Never returns the key or the provider's own text, which can quote part of it. */
export async function checkKey(keys: ProviderKeys, { provider, model }: Candidate, send: typeof fetch = fetch): Promise<KeyCheck> {
  const name = `${provider}:${model}`;
  if (provider === "gemini") return { ok: true, message: `${name}: bridge settings found, not tested (it has no free check).` };
  const list = MODEL_LISTS[provider];
  let response: Response;
  try {
    response = await send(list.url, { headers: list.headers(keys), signal: AbortSignal.timeout(20_000) });
  } catch {
    return { ok: false, message: `${name}: could not reach the provider.` };
  }
  if (response.status === 401 || response.status === 403) return { ok: false, message: `${name}: the provider refused the key (${response.status}).` };
  if (!response.ok) return { ok: false, message: `${name}: the provider answered ${response.status}.` };
  const body = await response.json().catch(() => null) as { data?: Array<{ id?: unknown }> } | null;
  return body?.data?.some(({ id }) => id === model)
    ? { ok: true, message: `${name}: key works and the model is available.` }
    : { ok: false, message: `${name}: key works, but this account does not list the model.` };
}
