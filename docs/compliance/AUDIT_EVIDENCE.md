# Audit Evidence

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

This index says where proof lives. **It does not hold the proof.** This repository is public, so store reports, screenshots, agreements, and customer cases in a private folder in the business vault and record only the ID, date, and result here.

A control with no evidence is a claim, not a control.

## Evidence in this repository

| Control | Evidence |
|---|---|
| Changes are reviewed and tested | Pull requests and `.github/workflows/test.yml` runs |
| Production checks after deploy | `docs/production-verification.md`, plus each recorded result |
| Account and session security | `tests/resume-login-code.test.ts`, `tests/resume-guest-auth-boundary.test.ts` |
| API behavior | `tests/api-contract.test.ts`, `tests/api-error-json.test.ts` |
| Security headers | `tests/content-security-policy.test.ts` |
| Payments and refunds | `tests/ebook-stripe-webhook.test.ts`, `tests/resume-refund-ledger.test.ts`, `tests/resume-builder-backend.test.ts` |
| Resume accuracy | `tests/resume-experience-claims.test.ts`, `tests/resume-quality-hard-gate.test.ts`, `tests/resume-upload-source-preservation.test.ts` |
| Unpaid content protection | `tests/resume-preview-lock.test.ts` |
| Tracking choices | `tests/ga4-measurement-protocol.test.ts` |
| Resource requests without marketing consent | `tests/homepage-resource-consent.test.mjs` |
| Review integrity | `tests/verified-customer-reviews-flow.test.ts` |
| Affiliate rules | `tests/tool-store-catalog.test.ts`, `docs/tools-product-review.md` |
| Search and AI answers | `tests/search-discovery-rendered.test.mjs`, `tests/help-knowledge-base.test.ts` |
| Meaning of analytics events | `docs/analytics-changes.md` |

A passing test proves the case it covers. It does not prove production settings.

## Evidence to collect privately

| ID | Evidence | How often | Last collected |
|---|---|---|---|
| EV-01 | MFA on for every critical account | Quarterly | Not on record |
| EV-02 | Access review: people, keys, apps | Quarterly | Not on record |
| EV-03 | GitHub branch protection settings | Quarterly | Not on record |
| EV-04 | PCI self-assessment from Stripe | Yearly | Not on record |
| EV-05 | Stripe and database reconciliation | Monthly | Not on record |
| EV-06 | Restore drill | Twice a year | Not on record |
| EV-07 | Incident practice | Twice a year | Not on record |
| EV-08 | Vendor terms and security reports | By vendor level | Not on record |
| EV-09 | AI provider data-use terms | Yearly | Not on record |
| EV-10 | Data request log: case number and dates | Every request | Not on record |
| EV-11 | Retention counts | Quarterly | Not on record |
| EV-12 | Manual accessibility test | Twice a year | Not on record |
| EV-13 | Amazon Associates standing and dated terms | Quarterly | Not on record |
| EV-14 | Product photo permissions | Every photo | Not on record |
| EV-15 | Testimonial proof and consent | Every testimonial | Not on record |
| EV-16 | Email test: postal address and working opt-out in each marketing flow | Quarterly | Not on record |
| EV-17 | Attorney review of policies | Yearly | Not on record |
| EV-18 | Owner approval of these documents | Every change | Not on record |
| EV-19 | Cookie scan and opt-out test | Quarterly | Not on record |

"Not on record" means that this index has no entry. It does not mean the work was never done.

## A good evidence record

Name it `EV-05_2026-12-31_stripe-reconciliation` and include:

- What was checked, when, by whom, and against which commit or account
- The result: pass, fail, or could not verify
- What was not checked
- Any follow-up, with an owner and date

Remove customer names, emails, resume text, and secret values. Keep records for at least three years, or longer where [DATA_RETENTION.md](DATA_RETENTION.md) says so. Never backdate or recreate evidence; record the gap instead.

## Review log

| Date | Scope | Reviewer | Result |
|---|---|---|---|
| | | | |
