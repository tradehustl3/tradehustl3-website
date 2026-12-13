// Only fixed categories are logged. URLs, query strings, headers, and bodies
// can contain resume IDs, magic-link tokens, or other customer data.
export function requestArea(pathname: string) {
  if (pathname === "/api/health") return "health";
  if (pathname.startsWith("/api/stripe/") || pathname.startsWith("/api/resume-builder/stripe/")) return "payment";
  if (pathname.startsWith("/api/resume-builder/")) return "resume";
  if (pathname.startsWith("/api/")) return "api";
  if (pathname === "/_vinext/image") return "image";
  return "page";
}

export function reportRequestFailure(pathname: string, status: number, startedAt: number, requestId?: string) {
  if (status < 500) return;
  console.error({
    type: "tradehustl3_request_failure",
    service: "website",
    area: requestArea(pathname),
    status,
    duration_ms: Math.max(0, Math.round(performance.now() - startedAt)),
    ...(requestId ? { request_id: requestId } : {}),
  });
}
