import { SITE_URL } from "./site";
import { optionalTrackingAllowed } from "./tracking-preference";

/** Explicit opt-out for authorized QA. Open the first page with ?th3_qa=1, before
 * the GA tag loads; ?th3_qa=0 ends it. Unmarked human QA is not identified. */
export const GA4_QA_SESSION_KEY = "tradehustl3_ga4_qa_session";
/** Shared by every tab for 12 hours, so a sign-in link that opens a new tab stays
 * excluded. The Worker reads it too (worker/ga4-measurement-protocol.ts). */
export const GA4_QA_COOKIE = "th3_qa";
const QA_COOKIE_SECONDS = 12 * 60 * 60;

/** GA4 measures the public site only: not localhost, CI, previews or archived copies. */
export function isProductionSite(): boolean {
  try {
    return window.location.hostname === new URL(SITE_URL).hostname;
  } catch {
    return false;
  }
}

function setQaCookie(on: boolean): void {
  try {
    document.cookie = `${GA4_QA_COOKIE}=${on ? "1" : ""}; Max-Age=${on ? QA_COOKIE_SECONDS : 0}; Path=/; SameSite=Lax; Secure`;
  } catch {
    // The per-tab marker below still applies.
  }
}

function hasQaCookie(): boolean {
  try {
    return document.cookie.split(";").some((part) => part.trim() === `${GA4_QA_COOKIE}=1`);
  } catch {
    return false;
  }
}

export function isGa4QaSession(): boolean {
  if (typeof window === "undefined") return false;
  // Browsers driven by automation (CI checks, screenshots) are never visitors.
  if (typeof navigator !== "undefined" && navigator.webdriver === true) return true;
  let marker: string | null = null;
  try {
    marker = new URLSearchParams(window.location.search).get("th3_qa");
  } catch {
    // The explicit marker is unavailable outside a real browser.
  }
  if (marker === "1" || marker === "0") setQaCookie(marker === "1");
  try {
    if (marker === "1") window.sessionStorage.setItem(GA4_QA_SESSION_KEY, "1");
    if (marker === "0") window.sessionStorage.removeItem(GA4_QA_SESSION_KEY);
    if (window.sessionStorage.getItem(GA4_QA_SESSION_KEY) === "1") return true;
  } catch {
    // Storage may be blocked; the marker and the cookie still count.
  }
  return marker === "1" || (marker !== "0" && hasQaCookie());
}

/** Keep optional-tracking/GPC behavior unchanged; also exclude QA and every non-production host. */
export function ga4TrackingAllowed(): boolean {
  return isProductionSite() && !isGa4QaSession() && optionalTrackingAllowed();
}
