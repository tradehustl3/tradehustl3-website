# Data Privacy

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md). The customer-facing promise is the published Privacy Policy (`app/privacy/page.tsx`); this document explains how it is carried out.

## Principles

1. Collect only what the service needs.
2. Say what happens to data, and do exactly that.
3. Never sell personal information for money.
4. Never send resume content to advertising or analytics tools.
5. Keep data only as long as [DATA_RETENTION.md](DATA_RETENTION.md) allows.

## Data inventory

Database tables are defined in `db/schema.ts`.

| Data | Purpose | Stored in |
|---|---|---|
| Name, email, last sign-in | Account | D1 `users` |
| Sign-in hashes and sessions | Security | D1 `auth_tokens`, `sessions` |
| Resume intake: contact details, work history, education, credentials, target job | Build the resume | D1 `resumes` |
| Text extracted from an uploaded resume | Check the result against the original | D1 `resumes` (inside the intake) |
| Generated resumes and cover letters | Delivery | D1 `resumes`, private R2 storage |
| Resume and eBook orders, refunds, Stripe IDs | Fulfilment, refunds, accounting | D1 order and refund tables |
| Review text, rating, consent choices | Verified reviews | D1 `review_requests`, `customer_reviews` |
| Email and interest | Guides, samples, updates | D1 `subscribers`, Brevo |
| School and program inquiries | Respond to book requests | D1 `book_program_inquiries` |
| Funnel events with internal IDs | Improve the product | D1 `funnel_events` |
| Delivery jobs waiting for retry, including email | Reliable delivery | D1 `lead_delivery_jobs` |

The original uploaded PDF or DOCX is read in the browser and is not stored; its extracted text is. Card numbers never reach our servers ([PAYMENT_SECURITY.md](PAYMENT_SECURITY.md)).

**Do not collect:** Social Security numbers, bank or card numbers, medical records, passwords, or immigration documents. If a customer sends one, delete it and tell them.

Who receives data is listed in [VENDOR_MANAGEMENT.md](VENDOR_MANAGEMENT.md).

## Tracking choices

The full cookie and tracker list is in [COOKIE_COMPLIANCE.md](COOKIE_COMPLIANCE.md).

| Rule | Where |
|---|---|
| Google Analytics, Meta, and Pinterest do not load when the visitor opts out or sends Global Privacy Control. **CODE** | `app/marketing-pixels.tsx`, `app/google-analytics.tsx` |
| Meta and Pinterest load only on a fixed list of public pages. **CODE** | `app/marketing-pixels.tsx` |
| Google Analytics does not load on intake, review, sign-in confirmation, payment confirmation, or Lane Finder pages. **CODE** | `app/google-analytics.tsx` |
| Server-side analytics needs the browser's consent signal and no GPC, and sends only approved events and fields. **CODE** | `worker/ga4-measurement-protocol.ts` |
| Visitors can change the choice on the Privacy page. **CODE** | `app/tracking-preference-controls.tsx` |

Optional tracking is on until someone opts out. Offering the site to people in places that require opt-in consent, such as the EU or UK, needs legal review first.

## Email

| Type | Examples | Rule |
|---|---|---|
| Transactional | Sign-in codes, purchase delivery, a requested guide | Keep the main purpose transactional |
| Marketing | Newsletter, nurture series, unfinished-resume reminders, promotions | Treat as commercial: working opt-out, honest subject, postal address |

Review invitations ask for feedback after a purchase. Treat them as marketing unless the attorney says otherwise.

- Website signups join the Brevo list only after confirming by email when `BREVO_DOI_TEMPLATE_ID` is set. **CODE** `worker/index.ts`
- The FTC's CAN-SPAM guide requires a valid postal address (a registered PO box qualifies) and a clear way to opt out. Opt-outs must be honored within 10 business days.
- An opt-out applies everywhere we send marketing from: Brevo, Zoho, and n8n. Check all three before adding a new campaign. **PROCESS**
- Never load a purchased or scraped list.

## Age

The Terms require users to be 18 or older to create a Resume Builder account or buy a digital product, and the intake asks the customer to confirm it (`app/resume-builder/intake/wizard.tsx`). The site is not directed at children under 13.

Some TRADE HUSTL3 audiences include people under 18, such as high school students. Before offering accounts, codes, or purchases to schools or minors, change the Terms with legal advice and complete a student-privacy review.

## Data requests

Published promise: acknowledge within two business days and finish within 30 days (`app/data-deletion/page.tsx`).

1. Log the date, request type, and a case number. Do not copy personal details into GitHub.
2. Verify control of the account email. Never ask for a password, SSN, or full card number.
3. Find the person in every system: D1, R2, Brevo, Zoho, n8n execution history, Stripe, and support email.
4. **Access:** send a copy of their data securely.
5. **Correction:** fix it and confirm.
6. **Deletion:** remove database rows *and* every stored file under the customer's private storage path, not only the files listed in `resume_files`. Keep only what [DATA_RETENTION.md](DATA_RETENTION.md) requires.
7. Have a second check confirm the result. A production deletion needs the owner's approval.
8. Tell the customer what was deleted and what was kept, and why.
9. Record the case number and completion date as evidence.
10. If the database is later restored to an earlier time, repeat completed deletions ([DISASTER_RECOVERY.md](DISASTER_RECOVERY.md)).

Deletion is a manual procedure today; there is no self-service delete button. **PROCESS**

## When adding a feature

Answer these in the pull request: What new personal data? Why is it needed? Who receives it? How long is it kept? Does the Privacy Policy already say so? Does a deletion request cover it?
