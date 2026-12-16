# API Standards

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md). The shared rules are implemented in `worker/api-contract.ts` and tested in `tests/api-contract.test.ts`.

## Response rules

| Rule | Detail |
|---|---|
| Request ID | Every `/api/` response carries `X-Request-Id`. A well-formed caller ID is kept; otherwise one is created. **CODE** |
| Errors | JSON errors include `ok: false`, `message`, `error: {code, message}`, and `requestId`. **CODE** |
| Unexpected failures | API callers get JSON, never a raw error page. **CODE** `worker/index.ts` |
| Caching | Account, payment, and personal responses use `Cache-Control: no-store`. |
| Error wording | Say what happened and what to do next. Never include stack traces, SQL, vendor replies, or whether an account exists. |

## Status codes

| Code | Use |
|---|---|
| 400 | Bad input |
| 401 / 403 | Not signed in / not allowed |
| 402 | Payment required |
| 404 | Not found, including a resume that belongs to someone else |
| 409 | Conflicting update in progress |
| 413 | Too large |
| 422 | Valid request, but more information is needed |
| 429 | Rate limited |
| 5xx | Our failure or a vendor's |

## Requirements for every endpoint

1. Check the method and return `405` with `Allow`.
2. Limit the body size before parsing.
3. Validate every field. Allowlist enumerated values.
4. On browser routes that change data, check the origin.
5. Check sign-in, then check ownership in the database query itself.
6. Rate limit with `worker/rate-limit.ts`, using hashed keys.
7. Use bound parameters for SQL. Never build SQL from input.
8. Make retries safe: a repeated call must not charge, email, or grant twice.
9. Set a timeout on outside calls and decide what happens when they fail.
10. Log a fixed event name and request ID only.
11. Add tests for success, bad input, no sign-in, wrong owner, and repeat calls.

## Internal and webhook routes

| Route | Protection |
|---|---|
| `/api/internal/v1/funnel-snapshot`, `/api/internal/v1/purchase-status` | Dedicated bearer secret |
| `/api/internal/v1/smoke/session` | Bearer secret; returns 404 when not configured; fixed test account |
| `/api/webhooks/stripe/ebook`, `/api/webhooks/stripe/resume-builder` | Stripe signature, five-minute tolerance |

- Use a separate secret of at least 32 characters for each caller, compared in constant time.
- Internal responses return the minimum needed. Prefer counts and yes/no answers over personal data.
- Point new callers at the versioned paths. The older paths remain as documented in `README.md`.

## Versioning

- Adding an optional field is not a breaking change. Removing or renaming a field, changing its meaning, or tightening validation is.
- Breaking changes get a new version path and follow [DEPRECATION_POLICY.md](DEPRECATION_POLICY.md).
- Before changing a shared contract, list every caller: the website, n8n workflows, growth agents, smoke tests, and Stripe.

## Public health endpoint

`GET /api/health` returns component status and queue counts, and returns 503 when a critical component is unavailable. It must never include secret values, customer data, or vendor error text. Note that "ok" for AI, email, and Stripe means *configured*; it does not prove that the vendor is responding.
