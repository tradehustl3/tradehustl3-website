"use client";

import { useEffect } from "react";
import { readCampaignAttribution } from "../campaign-attribution";
import { ga4TrackingAllowed } from "../ga4-qa-session";
import { linksToResumeEmailPage } from "./email-page-link";

/*
 * Resume Builder funnel milestones are reported ONLY to the first-party
 * endpoint. The Worker stores them for Agent #1 and, when the visitor has not
 * opted out (and sends no Global Privacy Control signal), forwards them to
 * GA4 through the Measurement Protocol (worker/ga4-measurement-protocol.ts).
 *
 * Browser gtag calls are deliberately not used here: gtag.js is never loaded
 * on the private Resume Builder pages and races hydration on the homepage,
 * so those calls were silently dropped. Sending from both places would also
 * double-count. GA4 `purchase` is sent only by the verified Stripe webhook.
 */

type FunnelParams = Record<string, string | number | boolean | undefined>;

const ANONYMOUS_ID_KEY = "tradehustl3_funnel_anonymous_id";
const inFlightFunnelKeys = new Set<string>();

function getOrCreateAnalyticsId(
  storage: Storage,
  key: string,
): string {
  const existing = storage.getItem(key);
  if (existing) return existing;

  const value = crypto.randomUUID();
  storage.setItem(key, value);
  return value;
}

function firstPartyDedupeKey(
  eventName: string,
  resumeId?: string,
  step?: string,
): string {
  return [
    "tradehustl3_first_party_funnel",
    eventName,
    resumeId || "session",
    // Per-step events are counted once per step, not once per session.
    ...(step ? [step] : []),
  ].join(":");
}

function sendFirstPartyFunnelEvent(
  eventName: string,
  parameters: FunnelParams,
): boolean {
  try {
    const attribution = readCampaignAttribution();

    const anonymousId = getOrCreateAnalyticsId(
      window.localStorage,
      ANONYMOUS_ID_KEY,
    );

    const sessionId = getOrCreateAnalyticsId(
      window.sessionStorage,
      "tradehustl3_funnel_session_id",
    );

    const resumeId =
      typeof parameters.resume_id === "string"
        ? parameters.resume_id
        : undefined;

    const step = typeof parameters.step === "string" ? parameters.step : undefined;

    const dedupeKey = firstPartyDedupeKey(eventName, resumeId, step);

    if (window.sessionStorage.getItem(dedupeKey) === "1" || inFlightFunnelKeys.has(dedupeKey)) {
      return true;
    }

    const metadata = {
      ...attribution,
      // The only non-campaign fields forwarded; the Worker allowlists their values.
      ...(typeof parameters.auth_method === "string" ? { auth_method: parameters.auth_method } : {}),
      ...(step ? { step } : {}),
    };

    inFlightFunnelKeys.add(dedupeKey);
    void fetch("/api/resume-builder/funnel-events", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "content-type": "application/json",
      },
      keepalive: true,
      body: JSON.stringify({
        eventName,
        anonymousId,
        sessionId,
        resumeId,
        path: window.location.pathname,
        metadata,
        analyticsConsent: ga4TrackingAllowed(),
        occurredAt: new Date().toISOString(),
      }),
    })
      .then((response) => {
        if (response.ok) {
          window.sessionStorage.setItem(dedupeKey, "1");
        }
      })
      .catch(() => {
        // First-party telemetry must never interfere with the Resume Builder.
      })
      .finally(() => inFlightFunnelKeys.delete(dedupeKey));
    return true;
  } catch {
    // First-party telemetry must never interfere with the Resume Builder.
    return false;
  }
}

/** Returns true when the event was dispatched (or was already sent this session). */
export function trackResumeFunnelEvent(eventName: string, parameters: FunnelParams = {}): boolean {
  return sendFirstPartyFunnelEvent(eventName, parameters);
}

/**
 * Carries the resume ID so a paid resume_orders row can be joined back to the
 * campaign stored on this event. It also dedupes per resume instead of once per
 * browser session.
 */
export function trackResumeCheckout(resumeId?: string): boolean {
  return trackResumeFunnelEvent("begin_checkout", resumeId ? { resume_id: resumeId } : {});
}

/**
 * Sent with the checkout request so the verified Stripe webhook can attribute
 * the GA4 purchase. The Worker ignores it unless consent is true.
 */
export function analyticsCheckoutContext(): { analyticsConsent: boolean; anonymousId?: string } {
  try {
    const analyticsConsent = ga4TrackingAllowed();
    if (!analyticsConsent) return { analyticsConsent };
    return { analyticsConsent, anonymousId: getOrCreateAnalyticsId(window.localStorage, ANONYMOUS_ID_KEY) };
  } catch {
    return { analyticsConsent: false };
  }
}

/**
 * `resume_builder_start` = the visitor reached the Resume Builder entry.
 *
 * - `trigger="mount"`: the page itself is a builder landing (campaign or
 *   trade-landing visit with `?trade=`), so arriving counts.
 * - `trigger="visible"`: the page is the hub homepage, where many visitors only
 *   read free resources. The start fires once the account-start section
 *   (`#resume-start`) is at least 40% on screen. Changed Oct 21 2026 — before
 *   that, every homepage view counted (see docs/analytics-changes.md).
 */
export function ResumeBuilderStartAnalytics({ trigger = "mount", targetId = "resume-start" }: { trigger?: "mount" | "visible"; targetId?: string } = {}) {
  useEffect(() => {
    const key = "tradehustl3_ga4_resume_builder_start";
    const fire = () => {
      try {
        if (window.sessionStorage.getItem(key) === "1") return;
        if (trackResumeFunnelEvent("resume_builder_start")) window.sessionStorage.setItem(key, "1");
      } catch {
        trackResumeFunnelEvent("resume_builder_start");
      }
    };

    if (trigger === "mount") {
      fire();
      return;
    }

    const target = document.getElementById(targetId);
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.4)) {
          fire();
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [trigger, targetId]);
  return null;
}

/**
 * `resume_start_click` = the visitor clicked a link to the email page
 * (e.g. "Start Your Free Resume Preview"). Unlike `resume_builder_start`,
 * which on the hub only means the section scrolled into view, this needs an
 * actual click. Added Nov 11 2026 (see docs/analytics-changes.md).
 */
export function ResumeStartClickAnalytics() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      try {
        const anchor = (event.target as Element | null)?.closest?.("a[href]");
        if (anchor && linksToResumeEmailPage(anchor.getAttribute("href"), window.location.href)) {
          trackResumeFunnelEvent("resume_start_click");
        }
      } catch {
        // Analytics must never block navigation to the Resume Builder.
      }
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}

/**
 * `resume_email_page_view` = the email page itself loaded, from any link.
 * The existing `resume_builder_start` on that page is usually already spent
 * for the session by the homepage, so it cannot show this arrival.
 */
export function ResumeEmailPageAnalytics() {
  useEffect(() => {
    trackResumeFunnelEvent("resume_email_page_view");
  }, []);
  return null;
}

/**
 * `resume_email_entered` = the visitor typed (or autofilled) something into
 * the email box. Sends no part of the address. Once per browser session.
 */
export function trackResumeEmailEntered(value: string): void {
  if (value.trim()) trackResumeFunnelEvent("resume_email_entered");
}

/**
 * `resume_intake_started` = a signed-in visitor has the intake open. The wizard
 * calls this once the account is known (on load, or right after a guest saves
 * with the email code), so the event keeps its meaning: it still comes after
 * the sign-in steps. Guests are counted by `resume_guest_intake_started`.
 */
export function trackResumeIntakeStarted(parameters: FunnelParams = {}): void {
  // Canonical start: intake was actually opened (guest or signed in), once per browser session.
  trackResumeFunnelEvent("resume_start_v2");
  const intakeKey = "tradehustl3_ga4_resume_intake_started";
  try {
    if (window.sessionStorage.getItem(intakeKey) !== "1") {
      if (trackResumeFunnelEvent("resume_intake_started", parameters)) window.sessionStorage.setItem(intakeKey, "1");
    }
  } catch {
    trackResumeFunnelEvent("resume_intake_started", parameters);
  }
}

/** `resume_guest_intake_started` = a signed-out visitor opened the intake (added Dec 4 2026). */
export function trackResumeGuestIntakeStarted(parameters: FunnelParams = {}): void {
  trackResumeFunnelEvent("resume_start_v2");
  trackResumeFunnelEvent("resume_guest_intake_started", parameters);
}

/**
 * `resume_guest_step_viewed` = a guest opened one of the four steps before the
 * email save (added Dec 14 2026). Sent once per step per browser session, so
 * the gap between two steps shows where guests stop. Stored first-party only;
 * it is not forwarded to GA4.
 */
export function trackResumeGuestStepViewed(step: string): void {
  trackResumeFunnelEvent("resume_guest_step_viewed", { step });
}

/** Marks the Interview session's events (ticket #462); the Guided wizard sends none. */
export const INTERVIEW_FUNNEL_PARAMS = { intake_mode: "interview" } as const;

/** The same guest step view, from the Interview session. `step` is the matching wizard step key. */
export function trackInterviewStepViewed(step: string): void {
  trackResumeFunnelEvent("resume_guest_step_viewed", { step, ...INTERVIEW_FUNNEL_PARAMS });
}

/** `resume_save_prompt_shown` = a guest reached the "Save your progress" email step (added Dec 4 2026). */
export function trackResumeSavePromptShown(): void {
  trackResumeFunnelEvent("resume_save_prompt_shown");
}

export function ResumeIntakeAnalytics() {
  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await originalFetch(input, init);
      try {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
        const body = typeof init?.body === "string" ? init.body : "";
        if (response.ok && (method === "POST" || method === "PUT") && /\/api\/resume-builder\/resumes(?:\/[^/]+)?$/.test(url) && body.includes('"lastStep":6')) {
          const payload = await response.clone().json().catch(() => ({})) as { resumeId?: string };
          const id = payload.resumeId || new URLSearchParams(window.location.search).get("resume_id") || "unknown";
          const key = `tradehustl3_ga4_intake_complete:${id}`;
          if (window.sessionStorage.getItem(key) !== "1") {
            trackResumeFunnelEvent("resume_intake_complete", { resume_id: id });
            window.sessionStorage.setItem(key, "1");
          }
        }
      } catch {
        // Analytics observation must never interfere with autosave or intake completion.
      }
      return response;
    };
    return () => { window.fetch = originalFetch; };
  }, []);
  return null;
}

export function ResumeReviewAnalytics() {
  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await originalFetch(input, init);
      try {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
        const resumeId = new URLSearchParams(window.location.search).get("resume_id") || "unknown";
        if (response.ok && method === "POST" && /\/generate$/.test(url)) {
          const key = `tradehustl3_ga4_preview:${resumeId}`;
          if (window.sessionStorage.getItem(key) !== "1") {
            trackResumeFunnelEvent("resume_preview_generated", { resume_id: resumeId });
            window.sessionStorage.setItem(key, "1");
          }
        }
        if (response.ok && method === "POST" && /\/checkout$/.test(url)) {
          trackResumeCheckout(resumeId === "unknown" ? undefined : resumeId);
        }
      } catch {
        // Analytics observation must never interfere with generation or checkout.
      }
      return response;
    };
    return () => { window.fetch = originalFetch; };
  }, []);
  return null;
}
