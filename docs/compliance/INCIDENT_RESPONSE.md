# Incident Response

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

**Keep incident details private.** This repository is public. Do not open a public issue, pull request, or commit message that describes a live problem or names a customer.

## Severity

| Level | Examples | Start |
|---|---|---|
| **1 Critical** | Customer data exposed, secret leaked, payments wrong at scale, site down | Immediately |
| **2 High** | Paid customers cannot download, sign-in broken, false claim in a resume, AI unavailable | Same day |
| **3 Medium** | Email delays, one page broken, analytics gap | 2 business days |
| **4 Low** | Cosmetic, no customer effect | Normal work |

If unsure, choose the higher level.

## How problems show up

| Signal | Where |
|---|---|
| `GET /api/health` is not 200 | Needs an outside uptime monitor **CONFIRM** |
| Failed CI or deploy | GitHub Actions, Cloudflare Workers Builds |
| Operational events | Cloudflare Worker logs, type `tradehustl3_operational_event` |
| Delivery jobs that ran out of retries | D1 `lead_delivery_jobs`; email alert only when Zoho agent mode is live |
| Failed webhooks or disputes | Stripe Dashboard |
| Customer report | support@tradehustl3.com |

A red "Smoke inconclusive - Cloudflare challenge" result means the site was not checked. It is neither an outage nor a pass. Run `docs/production-verification.md`.

## First hour

1. **Write down** the time, what is happening, and how you learned of it. Use UTC and local time.
2. **Set a severity.** One person leads, normally the owner.
3. **Contain it** with the smallest safe step from the table below.
4. **Preserve evidence.** Save logs, request IDs, and the current commit before changing things. Cloudflare keeps logs for a limited time.
5. **Estimate the effect:** which customers, what data, since when.
6. **Update affected customers** when there is something true and useful to say. Do not guess at causes.

| Problem | Containment |
|---|---|
| Bad deploy | Roll back the Worker version in Cloudflare, then revert the pull request |
| Leaked secret | Revoke it at the vendor first, then replace it in Cloudflare |
| AI writing false claims | Disable generation or switch provider; keep downloads working |
| AI cost spike | Lower `RESUME_AI_DAILY_ATTEMPT_LIMIT` |
| Payment error | Pause checkout links; keep webhooks running so paid orders still record |
| Wrong email sends | Pause the Brevo, Zoho, or n8n automation |
| Stolen account at a vendor | Reset access, end sessions, review recent changes |
| Damaged database | Stop writes if possible, then follow [DISASTER_RECOVERY.md](DISASTER_RECOVERY.md) |

Never delete logs, hide a problem, or turn off security controls to restore service faster.

## Notification

Contact an attorney as soon as personal data may have been exposed. Breach laws depend on where each affected person lives, not only on where the company is.

| Who | When |
|---|---|
| Attorney | Immediately on suspected exposure |
| Cyber insurer, if there is one | As the policy requires, often before hiring help |
| Stripe | Suspected card or Stripe account compromise |
| Affected customers | As the law requires, and without unreasonable delay |
| State regulators | Attorney decides by state |
| Vendors involved | Promptly |

Georgia's statute (O.C.G.A. 10-1-910 to 10-1-912) is written for "information brokers" and "data collectors". Whether TRADE HUSTL3 falls under it is an attorney question. Other states' laws may apply either way.

A customer notice says what happened, what information was involved, what we did, what they can do, and how to reach us. Plain words. No minimizing.

## Recovery and close

1. Fix the cause, with a test that would have caught it.
2. Verify production.
3. Help affected customers: restore access, correct documents, or refund.
4. Within five business days, write a private review: timeline, cause, effect, what worked, what did not, and actions with owners and dates.
5. Update the risk register and any document that was wrong.

## Private incident record

| Field | |
|---|---|
| Incident ID and severity | |
| Detected / contained / resolved | |
| Summary and cause | |
| Customers and data affected | |
| Decisions and who made them | |
| Notices sent | |
| Follow-up actions | |

## Practice

Walk through one scenario every six months. Start with a leaked secret, then a bad deploy that blocks downloads. Record the date and what changed. **PROCESS**
