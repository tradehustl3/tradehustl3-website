import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Framework modules and styles are irrelevant here; everything else is the real component file.
registerHooks({
  resolve: (specifier, context, next) => specifier.startsWith("next/") || specifier.endsWith(".css")
    ? { url: "data:text/javascript,export default {}; export const usePathname = () => '/';", shortCircuit: true }
    : next(specifier, context),
});

type Visit = { host?: string; search?: string; optOut?: boolean; gpc?: boolean };

async function helpEventsSent({ host = "tradehustl3.com", search = "", optOut = false, gpc = false }: Visit): Promise<unknown[][]> {
  const { trackHelp } = await import("../app/help/help-bot");
  const sent: unknown[][] = [];
  const values = {
    window: {
      location: { hostname: host, search },
      sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      localStorage: { getItem: () => (optOut ? "disabled" : null) },
      gtag: (...args: unknown[]) => { sent.push(args); },
    },
    navigator: { globalPrivacyControl: gpc, webdriver: false },
    document: { cookie: "" },
  };
  const names = Object.keys(values) as Array<keyof typeof values>;
  const saved = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  try {
    for (const name of names) Object.defineProperty(globalThis, name, { configurable: true, value: values[name] });
    trackHelp("open", "none");
  } finally {
    names.forEach((name, index) => {
      const descriptor = saved[index];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor); else Reflect.deleteProperty(globalThis, name);
    });
  }
  return sent;
}

test("help chat events reach GA4 only for a counted visit to tradehustl3.com", async () => {
  const production = await helpEventsSent({});
  assert.equal(production.length, 1, "control: production sends");
  assert.deepEqual(production[0].slice(0, 2), ["event", "help_bot"]);
  for (const visit of [
    { host: "localhost" }, { host: "127.0.0.1" }, { host: "tradehustl3-website.example.workers.dev" },
    { search: "?th3_qa=1" }, { optOut: true }, { gpc: true },
  ]) assert.deepEqual(await helpEventsSent(visit), [], JSON.stringify(visit));
});
