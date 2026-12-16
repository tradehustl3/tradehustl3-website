"use client";

import Link from "next/link";
import { useEffect } from "react";
import { optionalTrackingAllowed, subscribeToTrackingPreference } from "./tracking-preference";
import { PRIVACY_CHOICES_ID } from "./privacy-choices-id";
import { clearOptionalCookies } from "./tracking-cookies";

/**
 * Rendered once by the root layout so every page, including those without their
 * own footer, links to the tracking control. It also removes cookies left by the
 * optional tags whenever this visitor is opted out (saved choice or GPC).
 */
export function PrivacyChoicesBar() {
  useEffect(() => {
    const enforce = () => { if (!optionalTrackingAllowed()) clearOptionalCookies(); };
    enforce();
    return subscribeToTrackingPreference(enforce);
  }, []);

  return (
    <nav className="th3-privacy-choices" aria-label="Privacy">
      <Link href={`/privacy#${PRIVACY_CHOICES_ID}`}>Your Privacy Choices</Link>
    </nav>
  );
}
