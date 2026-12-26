/**
 * Analytics helpers for the HUSTL3 BOT site helper. Nothing here ever reads or
 * sends what a visitor typed. Event definitions: docs/help-bot-chips.md.
 */

/** Path only ("mailto" or "external" otherwise), so a click never carries an address or query string. */
export function helpLinkDestination(href: string): string {
  if (href.startsWith("mailto:")) return "mailto";
  if (/^https?:\/\//.test(href)) return "external";
  return href.split(/[?#]/)[0] || "/";
}
