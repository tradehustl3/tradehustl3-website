import { optionalTrackingAllowed } from "./tracking-preference";

/** Explicit opt-out for authorized QA; start every QA run in a dedicated tab
 * with ?th3_qa=1, before the GA tag loads. This does not identify unmarked QA. */
export const GA4_QA_SESSION_KEY = "tradehustl3_ga4_qa_session";

export function isGa4QaSession(): boolean {
  if (typeof window === "undefined") return false;
  let marked = false;
  try {
    marked = new URLSearchParams(window.location.search).get("th3_qa") === "1";
  } catch {
    // The explicit marker is unavailable outside a real browser.
  }
  try {
    if (marked) window.sessionStorage.setItem(GA4_QA_SESSION_KEY, "1");
    return marked || window.sessionStorage.getItem(GA4_QA_SESSION_KEY) === "1";
  } catch {
    return marked;
  }
}

/** Keep optional-tracking/GPC behavior unchanged, additionally excluding marked QA. */
export function ga4TrackingAllowed(): boolean {
  return !isGa4QaSession() && optionalTrackingAllowed();
}
