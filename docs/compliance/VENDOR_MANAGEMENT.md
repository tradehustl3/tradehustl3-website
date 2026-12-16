# Vendor Management

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

## Vendor list

Criticality: **A** stops sales or exposes customer data. **B** degrades service. **C** is replaceable without customer impact.

| Vendor | Used for | Personal data | Level |
|---|---|---|---|
| Cloudflare | Hosting, security, D1 database, R2 file storage | All stored customer data | A |
| Stripe | Payments and refunds | Payment and contact details | A |
| Google Cloud (Gemini, Cloud Run) | Resume generation | Resume content | A |
| Anthropic | Rollback AI provider | Resume content, only when switched on | B |
| Zoho CPaaS | Transactional email | Email, message content | A |
| Zoho CRM | Customer and partner records, when switched on | Name, email, purchase or inquiry details | B |
| Brevo | Subscriber list, marketing, backup email | Email, interests, campaign source | A |
| n8n | Resume reminders, business automation | Email and resume ID | B |
| GitHub | Source code and CI | None intended | A |
| Google Analytics | Measurement | Browser and usage data | C |
| Meta, Pinterest | Ad measurement | Browser and usage data | C |
| Amazon Associates | Affiliate links | None sent by us beyond the visitor's click | C |

Website fonts are downloaded at build time and served from our own site, so visitors are not sent to Google Fonts.

Business tools outside this repository (accounting, domain registrar, task management, social scheduling, ad tools) should be added by the owner.

## Keep the public list accurate

Compare this table with section 4 of the Privacy Policy (`app/privacy/page.tsx`) every quarter. Any vendor that receives customer data belongs on both lists.

## Before adding a vendor

1. What problem does it solve, and can an existing vendor do it?
2. Exactly which data fields does it need? Remove the rest.
3. Are its security and data-processing terms acceptable? Save dated copies.
4. Where is data stored, how long is it kept, and can we delete it?
5. Does it use our data for AI training or advertising?
6. How does it notify us of a breach?
7. How do we leave: export, replacement, and cost?
8. Does it support MFA and limited-access keys?
9. Update the Privacy Policy *before* data flows.
10. The owner approves.

Adding a script to the website also needs a narrow CSP entry in `worker/content-security-policy.ts` and respect for opt-out choices.

## Vendor record

Keep this privately for each level A and B vendor:

| Field | Example |
|---|---|
| Account owner and recovery contact | Role, not a password |
| Plan and renewal date | Paid monthly |
| Agreement and data-processing terms, with date | Saved PDF |
| Security report or certification, with date | SOC 2, PCI |
| Data sent and deletion method | Field list |
| Secret names used | Names only, never values |
| Last access review | Date |

## Review schedule

| Level | Review |
|---|---|
| A | Every 6 months |
| B | Yearly |
| C | Yearly, or remove |

## If a vendor fails or is breached

Follow [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md). Known fallbacks:

| Failure | Fallback |
|---|---|
| Gemini or the bridge | Switch `RESUME_AI_PROVIDER` to `anthropic`, with owner approval |
| Zoho email | Brevo is used when the Zoho token is not set. It is chosen before sending, not after a failed send, so that customers do not get duplicates (`worker/transactional-email.ts`) |
| Brevo contacts or guide email | Jobs are queued and retried (`worker/delivery-queue.ts`) |
| Stripe | No fallback. Pause promotion; do not collect cards another way |
| Cloudflare | No live fallback. See [DISASTER_RECOVERY.md](DISASTER_RECOVERY.md) |

## Leaving a vendor

Export what we need, stop the data flow, revoke keys on both sides, request deletion and save the confirmation, remove scripts and CSP entries, then update the Privacy Policy and this list.
