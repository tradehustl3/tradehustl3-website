# Cookie and Tracking Compliance

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md). "Cookies" here includes browser storage and tracking pixels, because privacy laws look at what is collected, not where it is kept.

## Our model

Optional tracking is **on until the visitor opts out**. Opting out or sending Global Privacy Control (GPC) stops Google Analytics, Meta, and Pinterest. This is an opt-out model for a US audience. It is not enough for places that require consent first, such as the EU and UK.

## Cookies we set

| Cookie | Purpose | Lasts | Type |
|---|---|---|---|
| `tradehustl3_resume_session` | Keeps the customer signed in | 14 days | Essential |
| `tradehustl3_sample_access` | Opens the requested guide | 7 days | Essential |
| `tradehustl3_book_sample_access` | Opens book samples from older email links | 7 days | Essential |

All three are `HttpOnly`, `Secure`, and `SameSite=Lax`. **CODE** `worker/index.ts`, `worker/resume-builder-base.ts`

## Browser storage we use

| Item | Purpose | Lasts | Type |
|---|---|---|---|
| `tradehustl3_optional_tracking` | Remembers the tracking choice | Until cleared | Essential |
| `tradehustl3_guest_intake_v1` | Holds unsaved guest answers; no contact details | 24 hours | Essential |
| `tradehustl3_intake_trade` | Remembers the chosen trade | 2 hours | Functional |
| `tradehustl3_lane_finder_v1` | Saves Lane Finder answers on the device | 30 days | Functional |
| `tradehustl3_campaign_attribution` | Which campaign brought the visitor | Until cleared | Measurement, first-party |
| `tradehustl3_funnel_anonymous_id` | Random ID for Resume Builder steps | Until cleared | Measurement, first-party |
| Session items for campaign values and event de-duplication | Avoid counting twice | Until the tab closes | Measurement, first-party |

First-party Resume Builder measurement is sent to our own server and is separate from the optional-tracking choice. It is forwarded to Google Analytics only when tracking is allowed. **CODE** `app/resume-builder/funnel-analytics.tsx`, `worker/ga4-measurement-protocol.ts`

## Third-party cookies and pixels

Names and lifetimes are set by the vendors and change. Confirm them with the quarterly scan. **CONFIRM**

| Vendor | Expected cookies | Purpose | Loads on |
|---|---|---|---|
| Google Analytics | `_ga`, `_ga_*` | Measurement | Public pages; not intake, review, sign-in confirmation, payment confirmation, or Lane Finder |
| Meta | `_fbp`, `_fbc` | Ad measurement | Approved public pages only |
| Pinterest | `_pin_unauth` and similar | Ad measurement | Approved public pages only |
| Cloudflare | `__cf_bm`, `cf_clearance` | Bot protection | When Cloudflare needs them; essential |
| Stripe | Set on Stripe's own page | Payment and fraud checks | Stripe Checkout |

**CODE** `app/marketing-pixels.tsx`, `app/google-analytics.tsx`

## Rules

1. Nothing optional loads after an opt-out or a GPC signal.
2. The choice shown to the visitor must match what the site is doing, including when GPC makes the choice.
3. Turning tracking off must be as easy as turning it on. No trick wording or colors.
4. Resume content, email addresses, and names never go to an analytics or ad tag.
5. Ad pixels never load on sign-in, intake, review, or payment pages.
6. Any new tag needs vendor review, an entry here, a Privacy Policy update, and a narrow CSP entry *before* it ships.
7. Never use cookie data to target people known to be under 18.

## Standard for the choice control

| Requirement | Where |
|---|---|
| Choice available on the Privacy page. **CODE** | `app/tracking-preference-controls.tsx` |
| GPC honored automatically in the browser and on the server. **CODE** | `app/marketing-pixels.tsx`, `worker/ga4-measurement-protocol.ts` |
| A "Your Privacy Choices" link in every page footer | Planned |
| GPC status shown to the visitor | Planned |
| Cookie list published in the Privacy Policy | Planned |
| Removal of existing optional cookies on opt-out | Planned |

## If we serve visitors who need opt-in

Before marketing to the EU, UK, or another opt-in region: block every optional tag until the visitor agrees, give Accept and Reject equal weight, keep a record of the choice, and ask an attorney to review it.

## Quarterly test

Use a clean browser profile. Save the results as evidence EV-19.

| Test | Expected |
|---|---|
| First visit to the home page | Only listed cookies appear |
| Opt out, then visit five public pages | No requests to Google Analytics, Meta, or Pinterest |
| Browser with GPC on | Same, without touching the control |
| Sign-in, intake, review, payment confirmation | No ad pixel on any of them |
| Opt back in | Tags load again |
| Compare cookies found with this page and the Privacy Policy | All three match |

Automated coverage: `tests/homepage-resource-consent.test.mjs`, `tests/ga4-measurement-protocol.test.ts`, `tests/content-security-policy.test.ts`.
