"use client";

import { useSyncExternalStore } from "react";
import {
  TRACKING_PREFERENCE_EVENT,
  TRACKING_PREFERENCE_KEY,
  subscribeToTrackingPreference,
  trackingStatus,
  type TrackingStatus,
} from "./tracking-preference";
import { clearOptionalCookies } from "./tracking-cookies";

export function TrackingPreferenceControls() {
  const status = useSyncExternalStore<TrackingStatus>(
    subscribeToTrackingPreference,
    trackingStatus,
    () => "on",
  );

  function update(nextDisabled: boolean) {
    try {
      window.localStorage.setItem(TRACKING_PREFERENCE_KEY, nextDisabled ? "disabled" : "enabled");
      window.dispatchEvent(new Event(TRACKING_PREFERENCE_EVENT));
    } catch {
      // If storage is unavailable, optional trackers remain blocked by their own safety check.
      return;
    }
    if (nextDisabled) {
      clearOptionalCookies();
      // Tags already running on this page can only be stopped by leaving it.
      window.location.reload();
    }
  }

  return (
    <div>
      <p role="status"><strong>Optional analytics and advertising tracking is {status === "on" ? "on" : "off"} for this browser.</strong></p>
      {status === "gpc" ? (
        <p>Your browser is sending a Global Privacy Control signal, and we are honoring it. To change this, use your browser or extension settings.</p>
      ) : null}
      <p>This control applies to Google Analytics, Meta, and Pinterest. Turning it off also removes the cookies they set on this site. Essential security, account, payment, and document-delivery functions remain active.</p>
      {status === "gpc" ? null : (
        <button className="button" type="button" onClick={() => update(status === "on")}>
          {status === "on" ? "Turn off optional tracking" : "Allow optional tracking"}
        </button>
      )}
    </div>
  );
}
