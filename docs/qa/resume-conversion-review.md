# Resume Builder conversion review — December 6, 2026

Review branch: `feat/resume-conversion-completion`. Audited base: `7d62232`.
Production deployment is not authorized by this change request. Do not merge or
deploy until the user reviews the screenshots, checks and remaining issue.

## Audit and implementation

The current main branch already contains PRs #375, #377 and #378. The audit
covered homepage ordering, navigation, sticky visibility, the start page,
wizard step order and draft migration, API authentication, entitlement checks,
funnel ingestion, Agent 1 reporting, GA4 delivery recording and health/smoke.
The baseline build and 26 targeted tests passed before implementation.

| Requirement | Audited state and result |
| --- | --- |
| 1. Mobile navigation | Already links directly to `/resume-builder/start`; retained and browser-tested. |
| 2. Early preview CTA | Existing outlined gold strip follows the book and Teacher's Guide; retained. The book keeps the solid red hero CTA. |
| 3. Organic sticky | Already enabled after the book; added rectangle checks to avoid covering any interactive control, including controls outside the named exclusions. Starts hidden and unfocusable. |
| 4. Guest scratch first | Already ahead of the authentication-required upload option; retained. |
| 5. Account status | Removed the initial false completed state during server render and account loading. Only a verified account changes it to completed. |
| 6. Sample visibility | Added an accessible native dialog with the exact fictional Field Pro sample rendered as 16px wrapping text and a matching PDF. Close, Escape and focus return are browser-managed. |
| 7. Free Preview CTAs | Existing hub labels already communicate free preview; retained. Guest start, sample and email now share visual and keyboard order. |
| 8. Guest order | Already Trade → Experience → Skills/tools/certifications → Target job, then verification; retained with versioned draft migration. |
| 9. Authentication | Upload, contact, work history, persistence and generation still require verified authentication. Added API regression for guest, forged and expired sessions. |
| 10. Analytics health | Uses observed outcomes/results over 24 hours; catches failed/rejected sends, missing results, unavailable monitoring and no delivery evidence. Separate from GA4 report ingestion. Remains advisory for site availability. |
| 11. Test exclusions | Added exact-ID server configuration with bound SQL. Does not delete rows or change paid-order revenue. Three historical IDs still needed; no guessed IDs applied. |

No image, brand color, book offer, $9.99 one-time price, purchase entitlement,
verified Stripe webhook or consent behavior was changed. Sample data is
fictional and shared with the existing template thumbnail source.

## Validation and visual evidence

The `Resume conversion browser review` workflow builds the audited base and
candidate independently, then tests a local SQLite-backed app without production
secrets, outbound email, AI or Stripe. It captures 320, 360, 390, 430 and 1440px
home/start views, full mobile homepage, guest intake, expanded sample, target
job and verification. The `resume-conversion-review` artifact holds the before
and after images and results JSON. Browser assertions cover overflow, visible
navigation, book placement, sticky appearance/obstruction/jump-to-top, sample
Escape/focus return and guest API boundaries.

The workspace's Vite development preview failed at `os.networkInterfaces`; its
Chromium launcher points to an absent executable. The cloud browser could not
reach the isolated local server. Therefore screenshots and browser validation
run in GitHub's CI runner, using its installed Chrome. These limitations are not
interpreted as failures of the website or proof of a successful browser run.

Final local and CI results will be appended after completion.

## Remaining issue and deployment readiness

The three test event IDs were not in the repository or retrieved prior context.
The user has been asked for exact IDs/timestamps. The exclusion mechanism is
tested using local fixtures only. Before production configuration, verify the
three exact `funnel_events.event_id` values and set
`FUNNEL_REPORTING_EXCLUDED_EVENT_IDS` to that JSON array. Reversing the setting
restores the records to reporting. Raw rows are always kept. GA4 historical
reports and delivery diagnostics cannot be retroactively linked to these IDs.

Google's Measurement Protocol can return 2xx even when it later discards an
event. This health change reports HTTP acceptance, not confirmed GA4 reporting;
verify consented real events in GA4 after an approved deployment. Reference:
https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference

Existing telemetry migrations 0012 and 0014 must be applied for analytics
monitoring. Missing tables are reported as degraded instead of a false green.
There is no new database migration or live database change in this branch.

Readiness: pending successful regression/CI/mobile review, exact historical
test identifiers, and the user's production approval. Production is untouched.

## Modified files

- `.env.example`
- `.github/workflows/resume-conversion-review.yml`
- `app/cta-analytics.tsx`
- `app/page.tsx`
- `app/resume-builder/account-start.tsx`
- `app/resume-builder/intake/intake-shell.tsx`
- `app/resume-builder/intake/wizard.tsx`
- `app/resume-builder/resume-builder.css`
- `app/resume-builder/sample-resume.tsx`
- `app/resume-builder/start/page.tsx`
- `docs/analytics-changes.md`
- `docs/qa/resume-conversion-review.md`
- `public/resume-templates/plain-sample.pdf`
- `tests/analytics-health.test.ts`
- `tests/deployment-discipline.test.mjs`
- `tests/funnel-reporting-exclusions.test.ts`
- `tests/operations-health-route.test.ts`
- `tests/operations-monitoring.test.ts`
- `tests/resume-guest-auth-boundary.test.ts`
- `tools/smoke/resume-builder-smoke.mjs`
- `tools/visual/resume-conversion-check.mjs`
- `tools/visual/screenshot.mjs`
- `tools/visual/serve-review.mjs`
- `worker/analytics-health.ts`
- `worker/funnel-reporting-exclusions.ts`
- `worker/index.ts`
- `worker/operations-monitoring.ts`
- `worker/resume-builder-base.ts`
