"use client";

import { brandText } from "./brand-text";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createMetaLeadTracker } from "./meta-pixel";
import { submitSignup } from "./signup-request";
import { ga4TrackingAllowed } from "./ga4-qa-session";

const interests = [
  "The TRADE HUSTL3 Book",
  "Resume Builder",
  "HUSTL3 PRO",
  "Jobsite Gear",
  "School / Workforce Partnership",
  "General TRADE HUSTL3 Updates",
];

const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

type AnalyticsWindow = Window & {
  gtag?: (command: "event", eventName: string, parameters?: Record<string, string>) => void;
};

function trackEvent(eventName: string, parameters: Record<string, string>) {
  if (ga4TrackingAllowed()) (window as AnalyticsWindow).gtag?.("event", eventName, parameters);
}

export function SignupForm({ mode = "general" }: { mode?: "general" | "sample" }) {
  const formRef = useRef<HTMLFormElement>(null);
  const hasTrackedFormStart = useRef(false);
  const hasTrackedNewsletterSignup = useRef(false);
  const isSubmitting = useRef(false);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [sampleUrl, setSampleUrl] = useState("");
  const isSample = mode === "sample";
  const formName = isSample ? "free_2026_2027_guide" : "general_interest";
  const [trackSampleLead] = useState(() => isSample ? createMetaLeadTracker("book_sample") : undefined);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    for (const key of utmKeys) {
      const current = params.get(key);
      if (current) sessionStorage.setItem(key, current);
      const preserved = current ?? sessionStorage.getItem(key);
      const input = formRef.current?.elements.namedItem(key);
      if (preserved && input instanceof HTMLInputElement) input.value = preserved;
    }
  }, []);

  function handleFormStart() {
    if (hasTrackedFormStart.current) return;
    hasTrackedFormStart.current = true;
    trackEvent("form_start", { form_name: formName });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting.current) return;
    isSubmitting.current = true;

    const formElement = event.currentTarget;
    setStatus("submitting");
    setMessage("");
    setSampleUrl("");

    const form = new FormData(formElement);

    try {
      const result = await submitSignup(
        {
          email: form.get("email"),
          interest: form.get("interest"),
          utm_source: form.get("utm_source"),
          utm_medium: form.get("utm_medium"),
          utm_campaign: form.get("utm_campaign"),
          utm_content: form.get("utm_content"),
          utm_term: form.get("utm_term"),
        },
        { trackMetaLead: trackSampleLead },
      );

      setStatus("success");
      setMessage(result.message || "You're on the TRADE HUSTL3 list.");
      setSampleUrl(result.sampleUrl || "");
      // submitSignup already invokes the sample's accepted-lead tracker.
      // An email-list signup is not a verified Resume Builder account.
      if (!isSample && !hasTrackedNewsletterSignup.current) {
        hasTrackedNewsletterSignup.current = true;
        trackEvent("newsletter_signup", { form_name: formName });
      }
      formElement.reset();
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "We couldn't save your signup. Please try again.");
    } finally {
      isSubmitting.current = false;
    }
  }

  return (
    <>
      <form
        ref={formRef}
        className={isSample ? "signup sample-signup" : "signup"}
        onFocusCapture={handleFormStart}
        onSubmit={handleSubmit}
      >
        {isSample ? (
          <input type="hidden" name="interest" value="The TRADE HUSTL3 Book" />
        ) : (
          <div className="field-group interest-group">
            <label htmlFor="interest">I&apos;M INTERESTED IN</label>
            <select id="interest" name="interest" required defaultValue="" disabled={status === "submitting"}>
              <option value="" disabled>SELECT AN INTEREST</option>
              {interests.map((interest) => <option key={interest} value={interest}>{interest}</option>)}
            </select>
          </div>
        )}
        <div className="field-group email-group">
          <label htmlFor={isSample ? "sample-email" : "email"}>{isSample ? "EMAIL TO RECEIVE THE FREE GUIDE" : "EMAIL ADDRESS"}</label>
          <input id={isSample ? "sample-email" : "email"} name="email" type="email" autoComplete="email" placeholder="YOU@EXAMPLE.COM" required disabled={status === "submitting"} />
        </div>
        {utmKeys.map((key) => <input key={key} type="hidden" name={key} defaultValue="" />)}
        <button type="submit" disabled={status === "submitting"}>
          {status === "submitting" ? "SENDING..." : isSample ? "UNLOCK THE FREE GUIDE" : "KEEP ME POSTED"} <span>↗</span>
        </button>
      </form>
      <p className={`signup-status ${status}`} role={status === "error" ? "alert" : "status"} aria-live="polite">
        {brandText(message)}
      </p>
      {isSample && status === "success" && sampleUrl && (
        <a className="sample-unlock-link" href={sampleUrl} target="_blank" rel="noreferrer">
          OPEN THE FREE GUIDE <span>↗</span>
        </a>
      )}
    </>
  );
}
