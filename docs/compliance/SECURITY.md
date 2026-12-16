# Security

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

## Report a security problem

Email support@tradehustl3.com with the subject "Security report". Describe the problem and how to reproduce it. Do not include other people's data, and do not open a public GitHub issue.

Proposed response target: acknowledge within two business days. **PROCESS**

## Controls in place

### Accounts and sessions

| Control | Where |
|---|---|
| No passwords. Sign-in uses an emailed link (20 minutes) or 6-digit code (10 minutes), each single use. **CODE** | `worker/resume-builder-base.ts` |
| Only SHA-256 hashes of session tokens, links, and codes are stored. **CODE** | `worker/resume-builder-base.ts`, `db/schema.ts` |
| A code is discarded after repeated wrong guesses. **CODE** | `worker/resume-builder-base.ts` |
| Sign-in responses do not reveal whether an email has an account. **CODE** | `worker/resume-builder-base.ts` |
| Session cookie is `HttpOnly`, `Secure`, `SameSite=Lax`, and lasts 14 days. A new sign-in revokes older sessions. **CODE** | `worker/resume-builder-base.ts` |
| Review moderation is limited to named admin emails. **CODE** | `worker/resume-builder-base.ts` |

### Requests and pages

| Control | Where |
|---|---|
| State-changing browser routes check `Origin` and `Sec-Fetch-Site`. **CODE** | `worker/resume-builder-base.ts` |
| Request bodies have size limits. **CODE** | `worker/index.ts`, `worker/resume-builder-base.ts` |
| Rate limits use hashed emails and IP addresses, never raw values. **CODE** | `worker/rate-limit.ts` |
| Content Security Policy, HSTS, frame protection, and `nosniff` on responses. **CODE** | `worker/content-security-policy.ts`, `worker/frame-policy.ts`, `worker/index.ts` |
| Customers can open only their own resumes, and clean files require payment. **CODE** | `worker/resume-builder-base.ts` |
| Locked preview text is left out of the unpaid PDF, not just covered. **CODE** | `worker/resume-preview-lock.ts` |

### Logging

| Control | Where |
|---|---|
| Failure logs use fixed categories and a request ID, not URLs or bodies. **CODE** | `worker/request-telemetry.ts` |
| Resume and provider errors are logged by type only. **CODE** | `worker/resume-safe-log.ts` |

Never log resume text, emails, phone numbers, tokens, provider response bodies, or full URLs.

### Software supply chain

| Control | Where |
|---|---|
| High-severity production dependency findings fail CI. **CODE** | `.github/workflows/test.yml` |
| Weekly dependency update pull requests. **CODE** | `.github/dependabot.yml` |
| `pdfjs-dist` is held out of grouped updates because it parses customer files; it moves only in its own reviewed change. **CODE** | `.github/dependabot.yml` |
| Checkout and Node setup actions in the test workflow are pinned to commit hashes. **CODE** | `.github/workflows/test.yml` |

## Secrets

- Live values belong only in Cloudflare secrets, Google Secret Manager, n8n credentials, or GitHub Actions secrets. **PROCESS**
- `.env*` files are ignored by git; `.env.example` holds placeholders only. **CODE** `.gitignore`
- Never put a secret in chat, a screenshot, a ticket, a log, or a `NEXT_PUBLIC` variable.
- One secret per purpose. A vendor API key is never reused as a signing key.
- Rotate a secret immediately if it may have been exposed, and when a person or tool with access leaves. Proposed routine rotation: yearly. **PROCESS**

## Account access

| Account | Requirement |
|---|---|
| GitHub, Cloudflare, Stripe, Google Cloud, n8n, Brevo, Zoho, domain registrar | Multi-factor authentication on, recovery codes stored offline **CONFIRM** |
| All | Least access needed; review who and what has access each quarter **PROCESS** |

## Fix-time targets (proposed)

| Severity | Example | Target |
|---|---|---|
| Critical | Customer data or payments exposed | Contain the same day |
| High | Exploitable with effort | 7 days |
| Medium | Limited effect or strong barriers | 30 days |
| Low | Hardening | Next quarterly review |

## Before shipping a change

- No existing check is weakened to make a feature easier.
- New endpoints follow [API_STANDARDS.md](API_STANDARDS.md).
- New third-party script or host: reviewed as a vendor and added to the CSP narrowly.
- New personal data: [DATA_PRIVACY.md](DATA_PRIVACY.md) and [DATA_RETENTION.md](DATA_RETENTION.md) updated.
