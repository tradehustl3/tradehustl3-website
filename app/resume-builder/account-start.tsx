"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EmailCodeSignIn } from "./email-code-sign-in";
import {
  recallIntakeTrade,
  rememberIntakeTrade,
  resolveTradeParam,
  slugForTradeTrack,
} from "./trade-preselect";
import { safeSignInReturn } from "./return-urls";

type User = { email: string; fullName: string | null };

/**
 * Where the intake links point. A trade landing page (e.g. /resume-builder/hvac)
 * sends visitors here with ?trade=<slug>; carry that straight into the intake,
 * falling back to the magic-link bridge value. Only called on the client.
 */
function intakeHref(): string {
  if (typeof window === "undefined") return "/resume-builder/intake";
  // A purchase-email link sends signed-out buyers here with ?next=<their
  // workspace>; after sign-in they go back to that resume, not a new intake.
  const next = safeSignInReturn(new URLSearchParams(window.location.search).get("next"));
  if (next) return next;
  const track =
    resolveTradeParam(new URLSearchParams(window.location.search).get("trade")) ?? recallIntakeTrade();
  return track ? `/resume-builder/intake?trade=${slugForTradeTrack(track)}` : "/resume-builder/intake";
}

/**
 * The Resume Builder entry. Signed-out visitors can start the guided intake
 * without an email (trade, experience, skills and target job) and save with the
 * 6-digit email code from there, or verify their email first, as before.
 */
export function AccountStart({ value }: { value?: ReactNode } = {}) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  // Set after mount: the server render has no query string.
  const [returning, setReturning] = useState(false);

  // Persist a landing-page trade choice so it survives the magic-link email round trip.
  useEffect(() => {
    const fromParam = resolveTradeParam(new URLSearchParams(window.location.search).get("trade"));
    if (fromParam) rememberIntakeTrade(fromParam);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/resume-builder/me", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        const result = await response.json() as { user?: User };
        return result.user ?? null;
      })
      .then((nextUser) => {
        if (!active) return;
        setUser(nextUser);
        setReturning(Boolean(safeSignInReturn(new URLSearchParams(window.location.search).get("next"))));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, []);

  if (!checking && user) {
    return (
      <>
      <div className="rb-account-ready">
        <span className="rb-status-dot" aria-hidden="true" />
        <div>
          <p>Verified account</p>
          <strong>{user.fullName || user.email}</strong>
          {/* Without a saved name the address is already the bold line; don't repeat it. */}
          {user.fullName ? <small>{user.email}</small> : null}
        </div>
        {returning
          ? <a className="rb-button rb-button-primary" href={intakeHref()}>Open your resume <span>→</span></a>
          : <a className="rb-button rb-button-primary" href={intakeHref()}>Upload resume or start fresh <span>→</span></a>}
      </div>
      {value}
      </>
    );
  }

  return (
    <div className="rb-entry-choices">
      <div className="rb-guest-start">
        {/* The intake reads a landing-page trade from the bridge note set above. */}
        <a className="rb-button rb-button-primary rb-button-full" href="/resume-builder/intake" data-cta="resume-builder-guest-start">
          Pick your trade and start <span aria-hidden="true">→</span>
        </a>
        <p className="rb-form-note">No email for the first four steps. We ask for it when there is work to save.</p>
      </div>
      {value}
      <p className="rb-or-divider"><span>OR SAVE FIRST</span></p>
      <EmailCodeSignIn
        fieldIds={{ email: "email", code: "login-code" }}
        disabled={checking}
        onVerified={() => { window.location.assign(intakeHref()); }}
      />
    </div>
  );
}
