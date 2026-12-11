/**
 * Pages where the floating helper stays off: the builder steps (they carry
 * their own HUSTL3 BOT tips), sign-in and payment confirmations, tokened
 * review links and admin. Keeping it off these keeps checkout uncluttered.
 */
const HIDDEN_PATH_PREFIXES = [
  "/admin",
  "/reviews",
  "/help",
  "/book/order-confirmed",
  "/resume-builder/intake",
  "/resume-builder/review",
  "/resume-builder/confirm",
  "/resume-builder/payment-confirmed",
] as const;

export function isHelpBotHiddenOn(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return HIDDEN_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
