import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { clearOptionalCookies, cookieDomains, optionalCookieNames } from "../app/tracking-cookies";
import { optionalTrackingAllowed, trackingStatus } from "../app/tracking-preference";

const ESSENTIAL = ["tradehustl3_resume_session", "tradehustl3_sample_access", "__cf_bm", "cf_clearance", "not_ga", "_gallery"];
const OPTIONAL = ["_ga", "_ga_PHLN0C7BWF", "_gid", "_fbp", "_fbc", "_pin_unauth", "_epik"];

test("only analytics and advertising cookies are selected", () => {
  const header = [...ESSENTIAL, ...OPTIONAL].map((name) => `${name}=value=1`).join("; ");
  assert.deepEqual(optionalCookieNames(header), OPTIONAL);
  assert.deepEqual(optionalCookieNames(""), []);
});

test("optional cookies are expired on the host and parent domain, and essential ones are untouched", () => {
  assert.deepEqual(cookieDomains("www.tradehustl3.com"), ["", ".www.tradehustl3.com", ".tradehustl3.com"]);
  assert.deepEqual(cookieDomains("localhost"), [""]);
  const writes: string[] = [];
  clearOptionalCookies({
    get cookie() { return "tradehustl3_sample_access=keep; _ga=GA1.1.1.1; _fbp=fb.1"; },
    set cookie(value: string) { writes.push(value); },
  }, "tradehustl3.com");
  assert.deepEqual(writes, [
    "_ga=; Max-Age=0; Path=/", "_ga=; Max-Age=0; Path=/; Domain=.tradehustl3.com",
    "_fbp=; Max-Age=0; Path=/", "_fbp=; Max-Age=0; Path=/; Domain=.tradehustl3.com",
  ]);
});

test("the displayed status always matches what the tags do", (t) => {
  const saved = { navigator: Object.getOwnPropertyDescriptor(globalThis, "navigator"), window: Object.getOwnPropertyDescriptor(globalThis, "window") };
  t.after(() => {
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  const visit = (choice: string | null, gpc: boolean) => {
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: { globalPrivacyControl: gpc } });
    Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: { getItem: () => choice } } });
    return [trackingStatus(), optionalTrackingAllowed()];
  };
  assert.deepEqual(visit(null, false), ["on", true]);
  assert.deepEqual(visit("disabled", false), ["off", false]);
  assert.deepEqual(visit(null, true), ["gpc", false], "a browser signal must never show as on");
  assert.deepEqual(visit("enabled", true), ["gpc", false], "the signal wins over a saved choice");
});

test("the privacy link is a 44px tap target", () => {
  const css = readFileSync(new URL("../app/site-design.css", import.meta.url), "utf8");
  assert.match(css, /\.th3-privacy-choices a \{[^}]*min-height: 44px/);
});
