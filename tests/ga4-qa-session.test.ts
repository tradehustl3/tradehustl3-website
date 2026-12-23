import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GA4_QA_SESSION_KEY, isGa4QaSession, ga4TrackingAllowed } from "../app/ga4-qa-session";

test("an explicitly marked QA tab suppresses GA before tag load and stays marked on navigation", () => {
  const savedWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const map = new Map<string, string>();
  const location = { search: "?th3_qa=1" };
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: {
      location, sessionStorage: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string,v: string) => map.set(k,v) },
      localStorage: { getItem: () => null },
    } });
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: { globalPrivacyControl: false } });
    assert.equal(ga4TrackingAllowed(), false);
    assert.equal(map.get(GA4_QA_SESSION_KEY), "1");
    location.search = "";
    assert.equal(isGa4QaSession(), true);
    assert.equal(ga4TrackingAllowed(), false);
    map.clear(); // Dedicated new non-QA tab, no inherited marker.
    assert.equal(isGa4QaSession(), false);
    assert.equal(ga4TrackingAllowed(), true);
  } finally {
    if (savedWindow) Object.defineProperty(globalThis, "window", savedWindow); else Reflect.deleteProperty(globalThis, "window");
    if (savedNavigator) Object.defineProperty(globalThis, "navigator", savedNavigator); else Reflect.deleteProperty(globalThis, "navigator");
  }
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
