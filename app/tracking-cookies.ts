/**
 * Cookies set on our domain by the optional Google Analytics, Meta and Pinterest
 * tags. Blocking the tags does not remove cookies they already set, so these are
 * expired when a visitor is opted out. Essential cookies never match.
 */
const OPTIONAL_COOKIE = /^(_ga(_.+)?|_gid|_gat(_.+)?|_gcl_.+|_fbp|_fbc|_pin_unauth|_pinterest_.+|_epik|_derived_epik)$/;

export function optionalCookieNames(cookieHeader: string): string[] {
  return [...new Set(cookieHeader.split(";").map((part) => part.split("=")[0].trim()).filter((name) => OPTIONAL_COOKIE.test(name)))];
}

/** The tags may set a cookie on the host or on its parent domain; a cookie is removed only by the same scope. */
export function cookieDomains(hostname: string): string[] {
  const labels = hostname.split(".");
  const domains = labels.slice(0, -1).map((_, index) => `.${labels.slice(index).join(".")}`);
  return ["", ...domains];
}

export function clearOptionalCookies(doc: Pick<Document, "cookie"> = document, hostname = window.location.hostname): void {
  for (const name of optionalCookieNames(doc.cookie)) {
    for (const domain of cookieDomains(hostname)) {
      doc.cookie = `${name}=; Max-Age=0; Path=/${domain ? `; Domain=${domain}` : ""}`;
    }
  }
}
