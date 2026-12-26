/** Every way back to the intake keeps the draft's resume_id so saved work reloads. */
export function intakeReturnUrl(resumeId: string): string {
  return resumeId ? `/resume-builder/intake?resume_id=${encodeURIComponent(resumeId)}` : "/resume-builder/intake";
}

/**
 * Where a failed generation should send the customer, or null when the failure is
 * not an intake problem. "review_exceptions" and "return_to_intake" both return to
 * the intake; a server-supplied URL is used only when it is a same-site intake path.
 */
export function generationFailureIntakeUrl(result: { action?: string; intakeUrl?: string | null }, resumeId: string): string | null {
  if (result.action !== "return_to_intake" && result.action !== "review_exceptions") return null;
  const url = result.intakeUrl ?? "";
  return /^\/resume-builder\/intake(?:\?|$)/.test(url) && url.includes("resume_id=") ? url : intakeReturnUrl(resumeId);
}

const RESUME_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in workspace for one resume (the link in the purchase email). */
export function reviewUrl(resumeId: string): string {
  return `/resume-builder/review?resume_id=${encodeURIComponent(resumeId)}`;
}

/** Where a signed-out visitor goes to sign in and then come straight back to this resume. */
export function signInReturnUrl(resumeId: string): string {
  return RESUME_ID.test(resumeId) ? `/resume-builder/start?next=${encodeURIComponent(reviewUrl(resumeId))}` : "/resume-builder";
}

/**
 * The only `next` the sign-in page follows: this site's review workspace for a
 * well-formed resume id, rebuilt from that id so nothing else in the value
 * (another host, path or parameter) is ever used. Anything else returns null.
 */
export function safeSignInReturn(next: string | null | undefined): string | null {
  if (!next) return null;
  let url: URL;
  try {
    url = new URL(next, "https://tradehustl3.com");
  } catch {
    return null;
  }
  if (url.origin !== "https://tradehustl3.com" || url.pathname !== "/resume-builder/review") return null;
  const resumeId = url.searchParams.get("resume_id") ?? "";
  return RESUME_ID.test(resumeId) ? reviewUrl(resumeId) : null;
}
