# TRADE HUSTL3

Official website for TRADE HUSTL3 — BUILT BY HUSTL3. BACKED BY TRADES.

## Local development

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open the local address printed by the development server.

## Analytics

GA4 is optional and loads only when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set. For local development, add the variable to your local environment. For the live site, add `NEXT_PUBLIC_GA_MEASUREMENT_ID` as a Cloudflare build environment variable in the project dashboard, using the real GA4 Measurement ID for the property, then redeploy.

Standard page views include the current URL and its normal UTM parameters (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `utm_term`). Signup submissions preserve those values during the visit and send source, medium, and campaign attribution to Brevo.

## Email signup integration

The `/api/subscribe` endpoint stores normalized signups in D1 and creates or updates the matching Brevo contact. Configure these Cloudflare runtime values for production:

- `BREVO_API_KEY` as an encrypted secret.
- `BREVO_LIST_ID` as a regular variable containing the numeric website-subscriber list ID.

Brevo must contain the text attributes `INTEREST`, `SIGNUP_SOURCE`, `UTM_SOURCE`, `UTM_MEDIUM`, and `UTM_CAMPAIGN`.

### Double opt-in (email confirmation)

Set `BREVO_DOI_TEMPLATE_ID` (regular variable) to the ID of an **active** Brevo template tagged `optin` whose button links to `{{ doubleoptin }}` (template #18, "Website signup confirmation (double opt-in)"). With it set, website signups call `/v3/contacts/doubleOptinConfirmation`: Brevo emails the confirmation, and the contact joins `BREVO_LIST_ID` (starting the nurture automations) only after clicking Confirm, which redirects to `/subscribed`. Free guide and book-sample delivery stay immediate. Leave the variable unset to keep direct list adds. Book program inquiries always use direct adds.

Book sample requests open the seven-page reader at `/book/sample/read`. The signup confirmation and delivery email both use that link. Previously issued book-sample PDF links remain valid until they expire.

Top 10 Trades requests still receive the guide preview PDF from `worker/assets/trade-hustl3-free-sample.pdf` through `/api/free-sample`. Direct public asset requests redirect to the email signup.

## Production Brevo nurture automations

As of August 29, 2026, the two primary lead-magnet nurture paths are live in Brevo and tested before activation. Both start when a contact is added to the website subscriber list (`identified_contacts`, list #4), then use the `INTEREST` contact attribute to keep the funnels separated.

- **Top 10 Trades follow-up:** `INTEREST = Top 10 Trades` → wait 1 day → send the branded Top 10 Trades follow-up email → exit. The message links back to the free guide experience and presents the TRADE HUSTL3 Resume Builder as the next-step offer.
- **Book 7-Page Sample follow-up:** `INTEREST = Book 7-Page Sample` → wait 1 day → send the branded book-sample follow-up email → exit. The message links to `https://tradehustl3.com/book/sample/read` for the reader and `https://tradehustl3.com/book` for the full-book offer.
- Contacts that do not match the target `INTEREST` value exit the corresponding automation without receiving the wrong nurture message.
- Re-entry after exit is disabled for the book-sample automation to prevent repeat delivery of the same follow-up.
- Immediate resource delivery remains handled by the website flow; these Brevo workflows are the one-day nurture follow-ups, not the initial delivery mechanism.

Sender identity for these automations is `TRADE HUSTL3 <updates@tradehustl3.com>`.

Next measurement milestone: connect email-link clicks and downstream purchases to the originating funnel so guide-to-resume and sample-to-book conversion rates can be compared directly.

## Secure eBook preorder fulfillment

The $9.99 direct eBook preorder is charged at checkout and delivered on September 15, 2026. Stripe fulfillment is handled by the Cloudflare Worker, and the full book is never exposed through public site assets.

Production setup:

- Create the private R2 bucket `tradehustl3books` and bind it to the Worker as `BOOKS`.
- Upload the customer PDF with the exact object key `TRADE-HUSTL3-COMPLETE-EBOOK.pdf`.
- Apply every numbered D1 migration through `drizzle/0006_verified_customer_reviews.sql` in order before deploying the Worker. Keep each matching `_down.sql` file as a reviewed rollback procedure; do not run rollback files during normal deployment.
- Add `STRIPE_WEBHOOK_SECRET` as an encrypted runtime secret.
- Add `STRIPE_EBOOK_PAYMENT_LINK_ID` as a regular runtime variable.
- Create one Stripe webhook at `https://tradehustl3.com/api/stripe/webhook` subscribed to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `charge.refunded`.
- Set the Payment Link post-payment redirect to `https://tradehustl3.com/book/order-confirmed?session_id={CHECKOUT_SESSION_ID}`.
- Confirm the deployed Worker has the `*/5 * * * *` Cron Trigger from `vite.config.ts`.

The webhook accepts only paid USD sessions for the configured Payment Link at exactly $9.99. Successful preorder customers are recorded in D1 and receive an immediate confirmation through Brevo. The release sweep sends a private download link only to orders that remain fully paid. A full refund revokes pending delivery and download access; a partial refund records the refunded amount while leaving access active. Refund events are stored separately so a refund delivered before its matching checkout event is still reconciled safely.

Before enabling the public preorder button, run a Stripe test-mode checkout, delayed-payment success, full-refund, partial-refund, duplicate-event, and simulated release test. Check for older rows that cannot yet be correlated to refunds with:

```sql
SELECT stripe_session_id, email
FROM ebook_orders
WHERE stripe_payment_intent_id IS NULL;
```

## Production health and lead-delivery recovery

- Monitor `GET https://tradehustl3.com/api/health`; alert on non-200 responses.
- The existing five-minute Cron Trigger retries failed Brevo contact syncs and guide/sample emails from `lead_delivery_jobs`.
- Retries use bounded exponential backoff. After six failed attempts, a job moves to `dead_letter` and requires operator review.
- Alert on any dead-letter row and inspect it without copying the subscriber email into logs:

```sql
SELECT job_id, kind, attempts, last_error, updated_at
FROM lead_delivery_jobs
WHERE status = 'dead_letter'
ORDER BY updated_at DESC;
```

- After correcting the provider/configuration problem, requeue a reviewed job with:

```sql
UPDATE lead_delivery_jobs
SET status = 'pending', attempts = 0, next_attempt_at = unixepoch(), updated_at = CURRENT_TIMESTAMP
WHERE job_id = ?;
```

## n8n resume recovery

When a signed-in customer saves a new resume draft, the Worker posts `{resumeId, email, emailEligible}` to the n8n recovery webhook. n8n later checks `/api/resume-builder/internal/n8n/purchase-status` before any reminder is sent.

- `N8N_RESUME_RECOVERY_WEBHOOK_URL` (regular variable): the n8n production webhook URL.
- `N8N_RESUME_RECOVERY_WEBHOOK_SECRET` (encrypted secret, 32+ characters): sent as `Authorization: Bearer <secret>`. The n8n Webhook node must use Header Auth with the same value. Without it the Worker never calls the webhook.
- `N8N_RESUME_STATUS_SECRET` (encrypted secret, 32+ characters): the bearer secret n8n sends to the purchase-status endpoint. Store it in n8n as its own Header Auth credential; never reuse an agent bridge credential.

Purchase-status returns `404` for an unknown or deleted resume, `{ok: true, paid: true}` once Stripe has confirmed payment (even if later refunded), and `{ok: true, paid: false}` otherwise. n8n must send a reminder only on `ok === true && paid === false`.

- A call n8n rejects or that times out is queued as a `resume_recovery_webhook` job in `lead_delivery_jobs` and retried by the cron with the same backoff, dead-letter and alert rules as lead deliveries. n8n still re-checks purchase and opt-out before any email, so a late delivery is safe.

## API conventions (from the Dec 2026 API audit)

- Every `/api/` response carries `X-Request-Id`. A caller's well-formed ID (8-128 of `A-Z a-z 0-9 . _ : -`) is kept; otherwise one is created. The Worker forwards it to n8n and the Resume AI bridge, and logs it on 5xx.
- JSON errors keep `ok` and `message` and add `error: {code, message}` and `requestId`. Webhook replies to Stripe are unchanged.
- Versioned aliases (the old paths keep working; move callers to these):
  - `/api/internal/v1/funnel-snapshot` -> `/api/resume-builder/internal/agent1/funnel-snapshot`
  - `/api/internal/v1/purchase-status` -> `/api/resume-builder/internal/n8n/purchase-status`
  - `/api/internal/v1/smoke/session` -> `/api/resume-builder/internal/smoke/session`
  - `/api/webhooks/stripe/ebook` -> `/api/stripe/webhook`
  - `/api/webhooks/stripe/resume-builder` -> `/api/resume-builder/stripe/webhook`
- State-changing browser routes need a trusted `Origin` or, when a browser omits it, `Sec-Fetch-Site: same-origin`.
- All rate limits use `worker/rate-limit.ts`.

## Zoho CRM sync

Off by default. When on, the Worker queues (never calls Zoho during a customer request):
- opted-in website sign-ups and book program inquiries as Leads, matched by email (an existing Lead is never renamed);
- the first confirmed payment of each Resume Builder package and eBook order as a Contact (matched by email) plus one `Closed Won` Deal.

The cron delivers queued `zoho_crm_sync` jobs with retries, dead-lettering and an operations alert. Settings, all in Cloudflare (never in code):
- `ZOHO_CRM_SYNC_MODE` (variable): `live` to turn it on.
- `ZOHO_CRM_CLIENT_ID`, `ZOHO_CRM_CLIENT_SECRET`, `ZOHO_CRM_REFRESH_TOKEN` (encrypted secrets): a Zoho API Console client and a refresh token with scopes `ZohoCRM.modules.leads.ALL,ZohoCRM.modules.contacts.ALL,ZohoCRM.modules.deals.CREATE`.
- `ZOHO_CRM_ACCOUNTS_URL`, `ZOHO_CRM_API_DOMAIN` (variables, optional): defaults `https://accounts.zoho.com` and `https://www.zohoapis.com`; set the `.eu`, `.in`, `.com.au` (etc.) hosts if the CRM account is in another data center. Only Zoho-owned hosts are accepted.

Refunds are not yet mirrored to CRM.

## Verified customer reviews

The Resume Builder review pipeline is limited to verified paid orders. A review invitation is queued after a successful Resume Builder checkout and becomes eligible for email delivery three days later. The existing scheduled Worker sends a private 30-day review link through Brevo.

- `drizzle/0006_verified_customer_reviews.sql` remains the canonical schema migration. The Worker also performs the same idempotent `CREATE TABLE IF NOT EXISTS` bootstrap (tables and indexes only, never invitations) so the review feature can come online safely even when Cloudflare deploys before an operator runs the migration.
- The migration seeds one review invitation for each existing paid Resume Builder order, due three days after that order's payment (or immediately for older orders). Re-running it is harmless: `ON CONFLICT(order_id) DO NOTHING` prevents a second invitation for any order.

### Book schools & programs inquiries

- `/book#schools` posts to `/api/book/program-inquiry` (`worker/book-program-inquiry.ts`). Each inquiry is stored in D1 table `book_program_inquiries` first, then emailed to `partners@tradehustl3.com` (reply-to is the requester) and synced to Brevo with `INTEREST = School / Workforce Partnership` and `SIGNUP_SOURCE = book_program_inquiry`.
- `drizzle/0013_book_program_inquiries.sql` is the canonical migration; the Worker runs the same idempotent `CREATE TABLE IF NOT EXISTS` bootstrap, so the form works if the Worker deploys first.
- If the partners email fails, the row keeps `notified_at IS NULL`. Check for missed notifications with `SELECT inquiry_id, organization, created_at FROM book_program_inquiries WHERE notified_at IS NULL ORDER BY created_at DESC;`.
- Each invitation is claimed before its email is sent, so overlapping scheduler runs cannot email a customer twice, and it is skipped if the order was refunded. Review links store only a SHA-256 token hash, work once, and expire 30 days after sending.
- Customers may submit private feedback without publication permission.
- Public reviews require both explicit customer publication consent and internal approval.
- The public homepage feed excludes refunded orders automatically.
- Review wording and customer-reported job-search results are stored as submitted; moderation must not rewrite them into stronger claims.
- Review moderation is available at `/admin/reviews` to authenticated `founder@tradehustl3.com`, `support@tradehustl3.com`, or addresses listed in `REVIEW_ADMIN_EMAILS`.

## Resume Builder refund ledger

Every Resume Builder refund is recorded, partial and full, so the order source can report a complete refund ledger to Agent A08.

- `drizzle/0011_resume_refund_ledger.sql` adds `resume_orders.amount_refunded`, `refunded_at` and `stripe_charge_id`, plus a `resume_refund_events` table (one row per Stripe `charge.refunded` event). It backfills existing full refunds at the full amount; their refund time and charge ID were never stored and stay empty.
- **Apply 0011 before deploying the Worker that ships it.** The refund webhook and the Agent funnel snapshot read the new columns. Export a D1 restore point first. `0011_resume_refund_ledger_down.sql` is the reviewed rollback (it discards refund amounts recorded after 0011; order status and access are unaffected).
- Stripe's `charge.refunded` amount is cumulative, so the webhook stores the highest total seen. Replayed and out-of-order events cannot lower it. Refunds that arrive before the checkout event are kept and applied when checkout completes.
- Access rules are unchanged: a partial refund keeps the order paid and downloads active; access is revoked only when the full $9.99 has been refunded.
- The funnel snapshot adds `orderLedger` (orders paid in the window including later refunds, refunded orders and cents, payment intent IDs and refunded charge IDs). `complete` is true only when every identifier is present. Existing `counts` and `revenue` fields are unchanged.
- The snapshot also accepts `window=month` with explicit `start`/`end` covering exactly one completed calendar month in America/New_York (midnight on the 1st to midnight on the next 1st, up to about 13 months back). Agent A08's monthly cost report uses it; `24h` and `7d` behave as before.

## Resume file cleanup

- A design change deletes the files it replaces once the new package is saved, as the other resume updates do.
- Expired unpaid drafts (37 idle days) are removed files first: the draft is hidden, everything under `resume-builder/{userId}/{resumeId}/` is deleted, and the rows go only after that folder lists empty. A storage failure leaves the hidden row, logs `resume_retention_delete_failed`, and is retried on the next run. A draft with a checkout opened in the last 25 hours is kept.

### One-time audit of unreferenced files

Design changes made before this fix left old files that no `resume_files` row points to. `worker/resume-file-audit.ts` counts them, and removes them only after approval. It has no HTTP route. Set the Cloudflare variable `RESUME_FILE_AUDIT`; the five-minute cron runs each value once and logs totals only (event `resume_file_audit`).

1. Count, read-only: `count-dec-2026`. Read `unreferenced`, `unreferencedBytes` and `complete` in the Worker log.
2. The owner approves that number.
3. Delete: `delete-dec-2026-max-<approved number>`. It recounts first and refuses if it finds more than that. **Deletion is permanent.**
4. Count again with a new value (`count-dec-2026-after`), then remove the variable.

Files under 24 hours old are never counted as unreferenced or deleted. The eBook and other objects outside `resume-builder/` are never listed.

## Resume generation with Gemini

The Resume Builder uses Gemini through Google Cloud's Agent Platform API. Because production runs on Cloudflare and the Google Cloud organization disables long-lived Google API and service-account keys, the Worker calls the authenticated Cloud Run bridge in `services/resume-ai-bridge`. Cloud Run uses its attached service account through Application Default Credentials; no Google private key is stored in Cloudflare.

Generation stays deliberately bounded to one structured response per run: one candidate, low thinking, a 2,200-token output ceiling, and a JSON schema matching the resume document renderer. The bridge re-enforces those limits before calling Agent Platform. The existing deterministic validation rejects incomplete output and numeric claims that are not present in the customer's intake or correction request.

Configure these Cloudflare Worker runtime values:

- `RESUME_AI_PROVIDER=gemini` as a regular variable.
- `RESUME_AI_BRIDGE_URL` as a regular variable containing the deployed Cloud Run service URL.
- `GEMINI_MODEL=gemini-3.8-flash` as a regular variable.
- `RESUME_AI_BRIDGE_SECRET` as an encrypted secret containing the same high-entropy value configured on Cloud Run. Never create a `NEXT_PUBLIC` version or place it in browser code.

Deploy the bridge with the dedicated `TRADE HUSTL3 Resume Worker` service account attached. Configure `GOOGLE_CLOUD_PROJECT_ID=trade-hustl3-resume-ai`, `GOOGLE_CLOUD_LOCATION=global`, `GEMINI_MODEL=gemini-3.8-flash`, and `RESUME_AI_BRIDGE_SECRET` on Cloud Run. The service must allow network invocation so Cloudflare can reach it; requests without the shared bearer secret are rejected before Cloud Run requests a Google access token or invokes Gemini. Keep the service account limited to the Agent Platform User role.

`ANTHROPIC_API_KEY` and `CLAUDE_MODEL` remain available as a temporary rollback path. Set `RESUME_AI_PROVIDER=anthropic` only if a staged rollback is required.

## Production build

```bash
npm run build
```
