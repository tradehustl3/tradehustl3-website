import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { GA4_QA_COOKIE, GA4_QA_SESSION_KEY, isGa4QaSession, ga4TrackingAllowed } from "../app/ga4-qa-session";
import { createFormStartTracker, createMetaLeadTracker, trackNavigationEvent } from "../app/meta-pixel";
import { ga4ConsentGranted } from "../worker/ga4-measurement-protocol";

type FakeTab = { host?: string; search?: string; webdriver?: boolean; jar?: Map<string, string>; storage?: Map<string, string> };

/** Runs `check` as one browser tab; share `jar` between calls to model two tabs. */
function inTab({ host = "tradehustl3.com", search = "", webdriver = false, jar = new Map(), storage = new Map() }: FakeTab, check: () => void) {
  const names = ["window", "navigator", "document"] as const;
  const saved = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  const values = {
    window: {
      location: { hostname: host, search },
      sessionStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v), removeItem: (k: string) => storage.delete(k) },
      localStorage: { getItem: () => null },
    },
    navigator: { globalPrivacyControl: false, webdriver },
    document: {
      get cookie() { return [...jar].map(([k, v]) => `${k}=${v}`).join("; "); },
      set cookie(text: string) {
        const [k, v] = text.split(";")[0].split("=");
        if (/Max-Age=0\b/.test(text)) jar.delete(k); else jar.set(k, v);
      },
    },
  };
  try {
    for (const name of names) Object.defineProperty(globalThis, name, { configurable: true, value: values[name] });
    check();
  } finally {
    names.forEach((name, index) => {
      const descriptor = saved[index];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor); else Reflect.deleteProperty(globalThis, name);
    });
  }
}

test("GA4 runs only on tradehustl3.com", () => {
  inTab({}, () => assert.equal(ga4TrackingAllowed(), true));
  for (const host of ["127.0.0.1", "localhost", "preview.workers.dev", "tradehustl3.com.evil.example", ""]) {
    inTab({ host }, () => assert.equal(ga4TrackingAllowed(), false, host));
  }
});

test("browser events reach GA4 only from tradehustl3.com, even if a GA tag is already on the page", () => {
  const sentFrom = (host: string) => {
    let sent = 0;
    inTab({ host }, () => {
      Object.assign(window, { gtag: () => { sent += 1; } });
      createFormStartTracker("newsletter")();
      trackNavigationEvent("cta_click", { location: "home", destination: "/book" });
      createMetaLeadTracker("newsletter")();
    });
    return sent;
  };
  assert.equal(sentFrom("tradehustl3.com"), 3, "control: production sends");
  for (const host of ["localhost", "127.0.0.1", "tradehustl3-website.example.workers.dev", "preview.tradehustl3.com"]) {
    assert.equal(sentFrom(host), 0, host);
  }
});

test("every file that can send to GA4 uses the production gate", () => {
  const senders = readdirSync("app", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .filter((file) => /\bgtag(\?\.)?\(|googletagmanager\.com/.test(readFileSync(`app/${file}`, "utf8")));
  assert.deepEqual(senders.sort(), ["google-analytics.tsx", "help/help-bot.tsx", "meta-pixel.ts", "signup-form.tsx"]);
  for (const file of senders) assert.match(readFileSync(`app/${file}`, "utf8"), /ga4TrackingAllowed\(\)/, file);
});

test("every production address ends on the one counted host, including the checkout return page", async () => {
  const worker = (await import(new URL("../dist/server/index.js", import.meta.url).href)).default;
  const visit = (url: string) => worker.fetch(new Request(url), {}, { waitUntil() {}, passThroughOnException() {} }) as Promise<Response>;
  const path = "/resume-builder/payment-confirmed?resume_id=r1&session_id=cs_test_1";
  // www and plain http never serve a page, so no visit can run on another production hostname.
  for (const origin of ["https://www.tradehustl3.com", "http://www.tradehustl3.com", "http://tradehustl3.com"]) {
    const response = await visit(origin + path);
    assert.equal(response.status, 308, origin);
    assert.equal(response.headers.get("location"), `https://tradehustl3.com${path}`, origin);
  }
  const hosts = readFileSync("vite.config.ts", "utf8").match(/pattern: "([^"]+)"/g);
  assert.deepEqual(hosts, ['pattern: "tradehustl3.com"'], "a new production hostname needs a gate decision");
  const returnPage = new URL(`https://tradehustl3.com${path}`);
  inTab({ host: returnPage.hostname, search: returnPage.search }, () => assert.equal(ga4TrackingAllowed(), true));
  // Private pages, including the return page, deliberately load no browser tag; the Stripe webhook reports the sale.
  assert.match(readFileSync("app/google-analytics.tsx", "utf8"), /PRIVATE_PREFIXES = \[[^\]]*"\/resume-builder\/payment-confirmed"/);
});

test("automated browsers are never counted", () => {
  inTab({ webdriver: true }, () => assert.equal(ga4TrackingAllowed(), false));
});

test("a marked QA tab stays excluded on navigation and in a new tab, such as a sign-in link", () => {
  const jar = new Map<string, string>(), storage = new Map<string, string>();
  inTab({ search: "?th3_qa=1", jar, storage }, () => assert.equal(ga4TrackingAllowed(), false));
  assert.equal(storage.get(GA4_QA_SESSION_KEY), "1");
  assert.equal(jar.get(GA4_QA_COOKIE), "1");
  inTab({ jar, storage }, () => assert.equal(isGa4QaSession(), true));
  inTab({ jar }, () => assert.equal(ga4TrackingAllowed(), false, "new tab, same browser"));
  inTab({}, () => assert.equal(ga4TrackingAllowed(), true, "another visitor"));
});

test("?th3_qa=0 ends QA mode", () => {
  const jar = new Map([[GA4_QA_COOKIE, "1"]]), storage = new Map([[GA4_QA_SESSION_KEY, "1"]]);
  inTab({ search: "?th3_qa=0", jar, storage }, () => assert.equal(isGa4QaSession(), false));
  inTab({ jar, storage }, () => assert.equal(ga4TrackingAllowed(), true));
});

test("the server refuses QA and non-production requests even if the browser reports consent", () => {
  const ask = (url: string, cookie = "") => ga4ConsentGranted(new Request(url, { headers: { Cookie: cookie } }), true);
  assert.equal(ask("https://tradehustl3.com/api/x"), true);
  assert.equal(ask("https://tradehustl3.com/api/x", "a=b; th3_qa=1"), false);
  assert.equal(ask("https://preview.workers.dev/api/x"), false);
});

test("sample signup delegates to only one accepted-lead tracker and general interest does not emit registration", () => {
  const form = readFileSync("app/signup-form.tsx", "utf8");
  assert.match(form, /createMetaLeadTracker\("book_sample"\)/);
  assert.match(form, /trackMetaLead: trackSampleLead/);
  assert.doesNotMatch(form, /"generate_lead"|"sign_up"/);
  assert.match(form, /trackEvent\("newsletter_signup"/);
});

test("guest and signed-in real-intake entry use shared canonical start; visibility observer retains legacy first-party event", () => {
  const file = readFileSync("app/resume-builder/funnel-analytics.tsx", "utf8");
  assert.equal((file.match(/trackResumeFunnelEvent\("resume_start_v2"\)/g) ?? []).length, 2);
  assert.match(file, /IntersectionObserver/);
  assert.match(file, /trackResumeFunnelEvent\("resume_builder_start"\)/);
  assert.match(file, /inFlightFunnelKeys\.has\(dedupeKey\)/);
});
