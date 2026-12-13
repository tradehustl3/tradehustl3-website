/**
 * Company-wide API standards (TRADE HUSTL3 API design document, Dec 2026),
 * applied once at the Worker edge instead of in each handler:
 *
 * - Standard 8, request IDs: read a well-formed X-Request-Id or mint one,
 *   return it on every /api/ response and in every JSON error body, and send
 *   it on outbound internal calls (n8n recovery webhook, Resume AI bridge).
 * - Standard 4, one error envelope: JSON errors gain
 *   `error: { code, message }` and `requestId`. Existing fields (`ok`,
 *   `message`, route-specific fields such as `code`) are kept, so current
 *   browser code that reads `message` keeps working.
 * - Standards 1 and 6, versioned internal and webhook paths:
 *   /api/internal/v1/... and /api/webhooks/{vendor}/... are aliases of the
 *   existing routes. Old paths keep working until every caller has moved.
 */

export const REQUEST_ID_HEADER = "X-Request-Id";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

/** Accept a caller's request ID only when it is short and log-safe. */
export function resolveRequestId(request: Request): string {
  const incoming = request.headers.get(REQUEST_ID_HEADER)?.trim() ?? "";
  return REQUEST_ID_PATTERN.test(incoming) ? incoming : crypto.randomUUID();
}

export function requestIdHeaders(requestId: string | undefined): Record<string, string> {
  return requestId && REQUEST_ID_PATTERN.test(requestId) ? { [REQUEST_ID_HEADER]: requestId } : {};
}

/** Versioned alias -> current route. The current routes stay served as-is. */
export const VERSIONED_PATH_ALIASES: Readonly<Record<string, string>> = {
  "/api/internal/v1/funnel-snapshot": "/api/resume-builder/internal/agent1/funnel-snapshot",
  "/api/internal/v1/purchase-status": "/api/resume-builder/internal/n8n/purchase-status",
  "/api/internal/v1/smoke/session": "/api/resume-builder/internal/smoke/session",
  "/api/webhooks/stripe/ebook": "/api/stripe/webhook",
  "/api/webhooks/stripe/resume-builder": "/api/resume-builder/stripe/webhook",
};

/** Rewrites a versioned alias to its current route; other requests pass through. */
export function resolveVersionedAlias(request: Request): Request {
  const url = new URL(request.url);
  const target = VERSIONED_PATH_ALIASES[url.pathname];
  if (!target) return request;
  url.pathname = target;
  // Same method, headers and (unread) body: signatures and bearer checks are unchanged.
  return new Request(url.toString(), request);
}

/** Webhook callers (Stripe) get the body they expect; only the header is added. */
function isWebhookPath(pathname: string): boolean {
  return pathname === "/api/stripe/webhook" || pathname === "/api/resume-builder/stripe/webhook" || pathname.startsWith("/api/webhooks/");
}

const STATUS_CODES: Readonly<Record<number, string>> = {
  400: "invalid_request",
  401: "unauthorized",
  402: "payment_required",
  403: "forbidden",
  404: "not_found",
  405: "method_not_allowed",
  409: "conflict",
  410: "gone",
  413: "payload_too_large",
  415: "unsupported_media_type",
  422: "unprocessable",
  429: "rate_limited",
  500: "internal_error",
  502: "upstream_error",
  503: "service_unavailable",
  504: "upstream_timeout",
};

/** Short snake_case code for an error status, or a route's own code normalized. */
export function errorCode(status: number, routeCode?: unknown): string {
  if (typeof routeCode === "string" && /^[A-Za-z][A-Za-z0-9_]{1,63}$/.test(routeCode)) return routeCode.toLowerCase();
  return STATUS_CODES[status] ?? (status >= 500 ? "internal_error" : "request_failed");
}

const DEFAULT_MESSAGE = "This request could not be completed. Please try again.";
const MAX_ENVELOPE_BODY_BYTES = 64_000;

/**
 * Adds the request ID header to every /api/ response and the standard
 * envelope to JSON error bodies. Success bodies and non-JSON bodies (PDFs,
 * eBook downloads, redirects) are passed through untouched.
 */
export async function withApiContract(response: Response, pathname: string, requestId: string): Promise<Response> {
  if (!pathname.startsWith("/api/")) return response;
  const headers = new Headers(response.headers);
  headers.set(REQUEST_ID_HEADER, requestId);

  const contentType = headers.get("Content-Type") ?? "";
  const declaredLength = Number(headers.get("Content-Length") ?? "0");
  if (
    response.status < 400 ||
    isWebhookPath(pathname) ||
    !/application\/json/i.test(contentType) ||
    !response.body ||
    (Number.isFinite(declaredLength) && declaredLength > MAX_ENVELOPE_BODY_BYTES)
  ) {
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }

  const text = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(text, { status: response.status, statusText: response.statusText, headers });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return new Response(text, { status: response.status, statusText: response.statusText, headers });
  }

  const record = body as Record<string, unknown>;
  const existing = record.error && typeof record.error === "object" && !Array.isArray(record.error)
    ? record.error as Record<string, unknown>
    : null;
  const message = typeof existing?.message === "string" ? existing.message
    : typeof record.message === "string" ? record.message
      : typeof record.error === "string" ? record.error
        : DEFAULT_MESSAGE;
  const code = typeof existing?.code === "string" ? existing.code : errorCode(response.status, record.code);
  const enveloped = {
    ...record,
    ok: false,
    message,
    error: { code, message },
    requestId,
  };
  headers.delete("Content-Length");
  return new Response(JSON.stringify(enveloped), { status: response.status, statusText: response.statusText, headers });
}
