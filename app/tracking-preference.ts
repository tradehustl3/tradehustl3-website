/** The visitor's optional-tracking choice. No framework imports, so it can be tested on its own. */
export const TRACKING_PREFERENCE_KEY = "tradehustl3_optional_tracking";
export const TRACKING_PREFERENCE_EVENT = "tradehustl3-tracking-preference-change";

export function globalPrivacyControlOn(): boolean {
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

export function optionalTrackingAllowed(): boolean {
  try {
    if (globalPrivacyControlOn()) return false;
    return window.localStorage.getItem(TRACKING_PREFERENCE_KEY) !== "disabled";
  } catch {
    return false;
  }
}

export function subscribeToTrackingPreference(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(TRACKING_PREFERENCE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(TRACKING_PREFERENCE_EVENT, onChange);
  };
}

export type TrackingStatus = "on" | "off" | "gpc";

/** What the tags actually do: a browser privacy signal wins over any saved choice. */
export function trackingStatus(): TrackingStatus {
  if (globalPrivacyControlOn()) return "gpc";
  return optionalTrackingAllowed() ? "on" : "off";
}
