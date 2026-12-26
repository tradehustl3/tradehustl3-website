# Analytics definition changes

Record every change to what a tracked event means, so reports never compare
periods with different definitions as if they were the same.

## GA4: production only, QA exclusion, unique leads, purchase ledger (draft, not released)

Draft for owner approval. Record the release date here; compare nothing across it.

**Production only.** Before: any copy of the site, including GitHub browser tests on
`127.0.0.1`, loaded the live GA4 tag (87 of 262 sessions, Dec 14-20). After: the tag and
server-sent events run only on `tradehustl3.com`. Automated browsers are excluded too.
Sessions will drop from the release date.

**QA exclusion.** Before: `?th3_qa=1` covered one tab, so a sign-in link that opened a new
tab was counted. After: it covers the whole browser for 12 hours through a first-party
`th3_qa` cookie, which the server also enforces. `?th3_qa=0` ends it. Unmarked human QA
still cannot be recognized.

**Leads.** New event `lead_v2`: the first accepted, consented request per person across the
book sample, Top 10 Trades, newsletter and program inquiries. `content_name` is the offer
that came first. It starts at release with no backfill, so someone who signed up earlier
counts once if they return. `generate_lead` and `book_sample_lead_v2` keep their meaning
as diagnostics: never add them to `lead_v2`.

**Purchases.** Every new paid order gets one row in `ga4_purchase_deliveries` saying whether
its GA4 event was accepted, rejected, failed or could not be sent. GA4 still receives no
refund events, and direct eBook sales are recorded as `no_ga_identity` because the Stripe
payment link carries no GA identity. Revenue comes from Stripe, not GA4.

Reconcile a complete window after release with
`node tools/ga4/reconcile-purchases.mjs stripe.json ledger.json ga4.json`. The ledger file is
the result rows of this read-only query:

```sql
SELECT order_ref, product, status FROM ga4_purchase_deliveries
WHERE created_at >= '<window start, UTC>' AND created_at < '<window end, UTC>';
```

**Release:** export a D1 restore point, apply migration 0016, confirm both tables exist, then
deploy. **Rollback:** roll back the code and leave both tables in place.

## HUSTL3 BOT small talk (December 2026)

**Before:** "hey", "what's up" or "thanks" typed into the bot usually found no
answer and sent `no_match`.

**After:** those messages get a greeting reply and send `help_bot` with
`help_action` = `small_talk` and `help_topic` = `greeting`, `how_are_you`,
`thanks`, `goodbye`, `who_are_you` or `acknowledge`, plus `help_chip` and
`help_chip_set`. Chat on or off.

**Reporting impact:** `no_match` drops from the release date; compare it across
that date only after adding `small_talk` back in.

## HUSTL3 BOT chat (December 2026, off by default)

**Before:** every bot answer came from the knowledge base.

**After:** with `HELP_BOT_AI_ENABLED=true`, chip taps and typed questions go to
the chat route first. Two `help_bot` actions are added: `ai_reply` (`help_topic`
= chip id or `typed`) and `ai_fallback` (`help_topic` = reason code). `chip_tap`
keeps its meaning. While chat is on, a typed question sends `ai_reply` or
`ai_fallback`, never `typed_match` or `no_match`; those two fire only while chat
is off.

**Reporting impact:** none until the switch is turned on. From that date, count
typed questions as `typed_match` + `no_match` + `ai_reply` (`help_topic` =
`typed`) + `ai_fallback` events that followed a typed question. See
`docs/help-bot-chat.md`.

## HUSTL3 BOT chip set v1 (December 2026)

**Before:** the bot opened with six quick picks. A tap sent `help_bot` with
`help_action` = `quick_pick` and `help_topic` = the answer id. "Related" taps
sent the same `quick_pick` action, so the two couldn't be told apart. Link clicks
and closing the panel weren't recorded as `help_bot` events.

**After:** the six chips are `build_resume`, `price`, `trust`,
`book_vs_builder`, `new_start` and `order_help` (see `docs/help-bot-chips.md`).
A chip tap sends `help_action` = `chip_tap` with `help_chip_id` and
`help_chip_position`. "Related" taps send `related_pick`. New actions are
`link_click` and `close`. Every `help_bot` event now carries `help_chip_set`
(`v1`), and every event after a tap carries `help_chip`, the last chip tapped.

**Reporting impact:** `quick_pick` stops at the deploy date. Don't compare it
with `chip_tap`, which doesn't include "Related" taps and covers a different set
of chips. `open`, `typed_match` and `no_match` keep their meaning.

## Trade pages release (December 2026) — every trade has its own page

**Before:** `/?trade=<slug>` rendered a resume-first homepage layout listing every
trade, and fired `resume_builder_start` on load. Trade-page buttons went there first.

**After:** `/?trade=<slug>` redirects to the trade's own page (campaign parameters
are kept) and trade-page buttons open `/resume-builder/intake?trade=<slug>` directly.
On a trade page `resume_builder_start` fires when the price and start card
(`#resume-start`) is at least 40% visible, the same rule as the homepage.

**Reporting impact:** do not compare `resume_builder_start` counts across the
deploy date. People who search straight into a trade page and see the start card now
count, and they did not before. `resume_guest_intake_started` keeps its meaning and
is the safer comparison. The locations `hero`, `hero_trade_picker`,
`jobsite_truths`, `homepage_catalog`, `guide_signup` and `footer_cta` from the old
layout stop; use each trade page's own `*_hero`, `*_header`, `*_pricing_card` and
`*_footer_cta` locations.

## 2026-12-14 — guest step views: which of the four guest steps a visitor reached

**Before:** a guest start (`resume_guest_intake_started`) and the "Save your
progress" step (`resume_save_prompt_shown`) were recorded, but nothing in
between, so a guest who left during trade, experience, skills or target job
could not be placed on a step.

**After:** while signed out, each of the four guest steps fires
`resume_guest_step_viewed` once per browser session, with `metadata.step` set to
`trade`, `experience`, `field-value` or `target-job` (any other value is
dropped by the Worker). It is stored in `funnel_events` only and is not
forwarded to GA4. The A01 snapshot (`counts`, `entrySteps`, `signInSteps`) is
unchanged; read the new event straight from `funnel_events`.

| Event | Fires when | GA4 |
|---|---|---|
| `resume_guest_step_viewed` | a signed-out visitor opens one of the four guest steps (once per step per session) | not forwarded |

No earlier event changes meaning. There is no per-step history before the
deploy date.

## 2026-12-12 — Lane Finder privacy guard

The Lane Finder no longer loads site analytics or sends quiz, suggestion, share,
or result-link events. Do not interpret their absence as zero participation.
Inbound clicks to the public Lane Finder can still be measured where already
configured. Scoring happens in the browser and new share links carry answers in
a fragment, not the HTTP URL. A legacy query link reaches the Worker once; the
Worker validates it and redirects before rendering a document with tags or
reporting it as a view. This does not erase historical URLs or access logs.

## 2026-12-12 — Start Here plans, lane finder, pathway maps and /educators

New pages, new events, and one new `placement` value. No existing event
changes meaning.

**New events** (GA4 and Meta custom events, through `safelyTrack`, so GPC and
the site opt-out still suppress them):

| Event | Fires | Parameters |
|---|---|---|
| `lane_finder_start` | first answer chosen on `/start-here/lane-finder`, once per browser session | `content_name: "lane_finder"` |
| `lane_finder_complete` | results shown | `content_name`, `families` (comma-joined trade-family slugs), `suggestion_count` |
| `lane_finder_share` | "Copy link" on the results | same as `lane_finder_complete` |

Those custom event payloads omitted the answer fields and share code. The original
GET form did put answers in the URL, which was outside those payload tests.

**Changed value:** `generate_lead` with `content_name: "school_program_inquiry"`
now carries `placement: "educators"` for requests sent from `/educators`.
Requests from `/book` keep `placement: "book_schools"`. The form also offers
"Teacher's Guide" and "Book + Teacher's Guide" formats.

**New click locations** (`select_content` / `cta_click`, existing events):

| `data-location` | Where |
|---|---|
| `hub_stage_<id>` with `data-item: "full_plan"` | "See the full free plan" in the homepage path selector |
| `start_here_index` | `/start-here` |
| `start_here_<hub id>` | steps on each plan page |
| `start_here_<hub id>_offer` | the single book / Resume Builder offer (`cta_click`, `data-item` `book` or `resume_builder`) |
| `start_here_<hub id>_switch` | "Not quite you?" cards |
| `lane_finder_results` | links on lane finder results |
| `pathway_<slug>`, `pathway_<slug>_next` | `/pathways/hvac`, `/pathways/facilities-maintenance` |
| `educators`, `educators_chapter_table` | `/educators` |

**Reporting impact:** count school leads from both placements together when
comparing with periods before this change. `cta_click` with `data-item`
`resume_builder` now also comes from plan pages; filter on `location` to keep
earlier Resume Builder click reports comparable.

## 2026-12-06 — guests answer four steps before the email code

**Before (from 2026-12-04):** a signed-out visitor answered trade and
experience level, then met the "Save your progress" email step. Guest answers
were kept in the browser for 2 hours.

**After:** the intake order is trade, experience, field value (skills, tools,
certifications), target job, then work history and contact, review, generate.
A guest works the first four steps in the browser (no contact details) and
meets "Save your progress" when continuing past target job, or when choosing to
upload a resume. Guest answers are kept in the browser for 24 hours.

| Event | Change |
|---|---|
| `resume_guest_intake_started` | unchanged |
| `resume_save_prompt_shown` | now fires after four steps instead of two, so fewer guests reach it for the same traffic |
| `resume_intake_started` (signed in) | unchanged meaning, but for guests it now comes after more questions |
| `resume_intake_complete` | unchanged (`lastStep` 6 is still the generate step) |

Saved drafts carry `meta.wizardVersion: 5`. Drafts from earlier versions are
mapped to their first unfinished step in the new order (`currentLastStep`).

**Reporting impact:** compare save-prompt and sign-in rates across 2026-12-06
only with this change marked; the Phase 1 entry points (above) shipped hours
earlier, so a before/after read cannot separate the two changes.

## 2026-12 — more hub entry points to the Resume Builder (no event definitions change)

**Before:** on the hub homepage the only links to `/resume-builder/start` were the
"Start Your Free Resume Preview" button in the resume section (several phone
screens down) and the in-page `#resume-start` links.

**After:** three more hub links go to `/resume-builder/start`, each tagged for
`cta_click`:

| Placement | `data-location` | Shown |
|---|---|---|
| "Resume Builder" header link | `header_nav` | all widths |
| Free-preview strip below the book hero | `homepage_resume_quick_start` (also a `cta_view` primary CTA) | all widths |
| Sticky "Free Resume Preview" button | `mobile_sticky` | phones, only between offer sections |

No event changes meaning. `resume_builder_start` still fires only when
`#resume-start` is 40% on screen, so it is unaffected by the new placements.

**Reporting impact:** `resume_start_click` and `resume_email_page_view` should
rise for the same traffic because the builder is easier to reach, and some
visitors will now skip the resume section, so `resume_builder_start` can fall.
That makes `startToIntake` (intake ÷ `resume_builder_start`) look better without
any change in the intake. Compare hub entry using `entrySteps.startClicked` and
`cta_click` by `data-location`, and mark the deploy date on charts.

## 2026-12-04 — guest start: email is asked after the first two intake questions

**Before:** every route into the guided intake went through the email box first.
A signed-out visit to `/resume-builder/intake` redirected to the email page, and
`resume_intake_started` fired on page mount, so it also counted signed-out
visits that were immediately redirected.

**After:** `/resume-builder/start` and the campaign homepage offer "Pick your
trade and start" next to the email form. A signed-out visitor answers trade and
experience level in the browser (nothing is sent to the server, no personal
details are kept), then sees a "Save your progress" step that uses the same
6-digit email code. Verifying the code creates the server draft, which is what
calls the resume recovery webhook.

| Event | Fires when | GA4 |
|---|---|---|
| `resume_guest_intake_started` | a signed-out visitor opens the intake (once per session) | not forwarded |
| `resume_save_prompt_shown` | the "Save your progress" step opens (once per session) | not forwarded |
| `resume_intake_started` | **changed:** fires only once the visitor is signed in (on load, or right after saving with the code) | forwarded, unchanged |

`resume_intake_started` can read lower than before for the same traffic because
redirected signed-out loads no longer count. The A01 snapshot adds
`guestStarted` and `savePromptShown` to `entrySteps`; `counts` and
`signInSteps` keys are unchanged.

## 2026-11-11 — entry steps between a start and the email box are tracked

**Before:** on the hub homepage, `resume_builder_start` fires when the
"Start Your Free Resume Preview" area (`#resume-start`) is at least 40% on
screen. Since the 2026-11-10 restructure that section sits high on the page, so
most hub visitors trigger a start just by scrolling. Nothing recorded whether
anyone then clicked through to the email page (`/resume-builder/start`) or
typed in the email box. The start page's own `resume_builder_start` is usually
already used up for the session by the homepage, so it could not show the
arrival either.

**After:** three new first-party events, each once per browser session, with
no email address or other identifier in metadata:

| Event | Fires when | GA4 |
|---|---|---|
| `resume_start_click` | a link to `/resume-builder/start` on the homepage is clicked | not forwarded |
| `resume_email_page_view` | `/resume-builder/start` loads, from any link | not forwarded |
| `resume_email_entered` | the first character is typed or autofilled into the email box (start page or campaign homepage) | not forwarded |

Submitting the email is still `resume_auth_requested`.

The A01 funnel snapshot reports these under a new `entrySteps` object
(`startClicked`, `emailPageViewed`, `emailEntered`), separate from `counts` and
`signInSteps`, whose keys are unchanged.

**Reporting impact:** `resume_builder_start` keeps its current meaning; do not
read it as intent on the hub. Use `entrySteps.startClicked` as the real
hub-to-builder click. There is no earlier data for these steps; treat
2026-11-11 (the deploy date) as their start.

## 2026-11-10 — Hub homepage restructured around trade discovery

**Before:** the hub homepage (no `?trade=`) ran storefront → story → stage band →
the full Resume Builder sales page (hero, promises, steps, jobsite truths, catalog
proof, `#resume-start`, cover letter, Know Your Trade, outlook, guide CTA, final CTA).

**After:** storefront → story → stage band → Find Your Lane (`#trade-guides`) →
BLS outlook → Your First Steps → Know Your Trade → Free Guides (inline Top 10 and
book-sample signups) → Turn Skills Into Opportunity → purchase promises →
`#resume-start` → Built by a Tradesman. Campaign and trade-landing visits
(`?trade=`) keep the resume-first page unchanged.

- New `data-location` values on the hub: `find_your_lane`, `find_your_lane_credential`,
  `find_your_lane_trade_page`, `first_steps`, `first_steps_credential`,
  `opportunity_resume`, `opportunity_book`, `opportunity_book_kindle`,
  `built_by_a_tradesman`. Signup forms report `data-cta-location="homepage_free_guides"`.
- `hero`, `hero_trade_picker`, `jobsite_truths`, `homepage_catalog`,
  `cover_letter_proof`, `guide_signup` and `footer_cta` now fire only on `?trade=` visits.

**Reporting impact:** `resume_builder_start` on hub visits still fires when
`#resume-start` is 40% on screen, but that section now sits further down the page,
so hub start counts are expected to fall even if intent does not. Compare hub
starts before and after 2026-11-10 as different definitions; campaign starts
(`trigger="mount"`) are unaffected. Free-guide signups from the homepage are new
`generate_lead` sources, not a change to the existing pages' counts.

## 2026-11-03 — GA4 delivery outcome is recorded for every eligible funnel event

**Before:** when a Resume Builder funnel event was not forwarded to GA4, nothing
recorded why. D1 showed far more builder events than GA4 (for example, 114 starts
in D1 vs 0 in GA4 for Oct 19–25) with no way to explain the gap.

**After:** each GA4-eligible funnel event (`GA4_FUNNEL_EVENTS`) writes one row to
`ga4_delivery_outcomes` (migration 0012) with its event name, server time and
one fixed outcome:

- `sent`: forwarded to GA4;
- `no_consent`: the visitor opted out, sent no consent, or sent Global Privacy Control;
- `no_ga_cookie`: no GA cookies at all (tag blocked, bot, or a visit that never
  loaded a public page);
- `no_ga_session`: a GA client cookie but no live GA session cookie;
- `not_configured`: the Measurement Protocol API secret is missing.

No identifiers, cookies or request data are stored. The A01 funnel snapshot
reports these as `ga4Delivery` (`total`, `byOutcome`, `byEvent`), separate from
`counts`, and `null` until the migration is applied.

**Reporting impact:** none on existing counts or on what reaches GA4: the
forwarding rules are unchanged. Outcome data starts with this release; there is
no backfill. Expect `ga4Delivery.byOutcome.sent` to roughly match GA4's counts for
the same events and window.

## 2026-10-29 — sign-in steps are tracked; `sign_up` is stored first-party

**Before:** nothing between `resume_builder_start` and `resume_intake_started`
was recorded first-party. `sign_up` went to GA4 only (method always
`magic_link`). A visitor who typed an email but never signed in was invisible.

**After:** three first-party events cover the sign-in step, all once per
browser session and with no email address or other identifier in metadata:

| Event | Fires when | GA4 |
|---|---|---|
| `resume_auth_requested` | the sign-in email (code + link) was sent | not forwarded |
| `resume_auth_link_opened` | the confirmation page opened from the email link | not forwarded |
| `sign_up` | sign-in completed, by code or link; `metadata.auth_method` is `code` or `magic_link` | forwarded, `method` = `code` or `magic_link` |

The same release adds the 6-digit sign-in code, so `resume_auth_link_opened`
will be low by design: most visitors are expected to type the code instead.

The A01 funnel snapshot reports these under `signInSteps`
(`codeOrLinkRequested`, `linkOpened`, `signedIn`), separate from `counts`.

**Reporting impact:** there is no earlier data for these steps; treat
2026-10-29 as their start. GA4 `sign_up` with `method=code` first appears with
this release.

## 2026-10-21 — `resume_builder_start` no longer counts every homepage view

**Before (through 2026-10-21):** the homepage was the Resume Builder sales page,
and `resume_builder_start` fired on every homepage load (once per browser session).

**After:** the homepage is the TRADE HUSTL3 hub, and many visitors only read the
free resources. `resume_builder_start` now fires:

- on load, for campaign and trade-landing visits (`/?trade=<slug>`), which render
  the resume-first layout; and
- on hub visits, only when the Resume Builder account-start section
  (`#resume-start`) is at least 40% visible.

Deduplication (once per session) and the consent rules are unchanged: the event
still goes only to the first-party endpoint, which forwards to GA4 only when the
visitor allows optional tracking.

**Reporting impact:** expect fewer `resume_builder_start` events and a higher
start-to-intake rate after this release. Do not compare start counts or
start-based conversion rates across 2026-10-21 without noting this change.
Overall hub traffic is available from GA4 page views (for visitors who allow
optional tracking).

## Book-led homepage redesign

The hub homepage labels book preview, Top 10 Trades preview, Resume Builder, and newsletter interactions with an offer and placement. Resource forms emit `generate_lead` once per accepted request during the form instance. Acceptance can precede email delivery or mailing-list confirmation. The `resource_open` event measures a click on the PDF or browser reader, using a fixed destination label. Form event payloads contain no email address, signup fields, or resource tokens.

The hub's Resume Builder entry moved higher on the page. Its existing `resume_builder_start` event now explicitly checks for at least 40% visibility. Compare hub start rates across this change with the placement and threshold in mind. The campaign page continues to record the builder entry on mount. Amazon and direct eBook CTA clicks remain separate from verified purchases.
## 2026-12-06 — Resume conversion follow-through (review branch)

The existing organic header link, outlined quick-start offer after the book and
Teacher's Guide, hub sticky and guest-first intake from PRs #375–#378 remain.
Sticky visibility additionally checks actual control rectangles in its bottom
96px safety area, including path links and controls outside the named offers.
No funnel events or prices change. Account stays pending until `/me` succeeds.

`/api/health` now reads `ga4_delivery_outcomes` and `ga4_delivery_results` for
the last 24 hours. The analytics component degrades on rejected/network-failed
deliveries, send decisions without results after 60 seconds, missing telemetry
tables, a missing secret, or no recent acceptance. No consent and absent GA
cookies are not transport failures. It does not send a synthetic event, reveal
identifiers or secrets, or cause a 503 by itself. HTTP acceptance is explicitly
separate from GA4 report ingestion, which remains unverified. The smoke advisory
reports this reason instead of incorrectly assuming every degradation means a
missing secret. Existing 0012/0014 migrations are required; no new migration.

`FUNNEL_REPORTING_EXCLUDED_EVENT_IDS` is a server-only JSON array of exact,
audited event UUIDs. Agent 1 behavioral totals omit those IDs with bound SQL
parameters; the raw records, verified order revenue, consent rules and GA4
transport diagnostics remain intact. The authenticated report exposes only the
configured exclusion count, not the identifiers. Invalid configuration produces
a 503 report rather than silently counting the test events. Remove the setting
to reverse the exclusion. This does not retroactively remove events from GA4.

**Pending:** the three historical test event identifiers were not present in the
repository or retrieved context. No IDs are guessed or configured in this
branch, and no production records have been modified. Supply and verify those
three exact IDs before applying the production reporting configuration.


## Candidate: verified Google performance event contract (2026-12-23)

**Not deployed. No historical rewrite or backfill.** Compare only complete, audited post-cutover reporting windows; preserve historical raw D1, Stripe and GA4 data.

| Metric | Canonical definition after approval/deployment | Exclude |
| --- | --- | --- |
| registrations | GA4 `account_registered`: server-only first successful verified account access, atomically claimed with existing nullable `users.last_login_at` in session issuance; consent/GPC/GA session required | Newsletter subscriptions; subsequent code or magic-link sign-ins; public funnel submissions; known smoke account |
| resume_starts | GA4 `resume_start_v2`: actual guest or signed-in intake opened, at most once per browser session shared across the transition; first-party atomic claim before GA delivery | Homepage/trade marketing visibility and dedicated marketing page mount; legacy `resume_builder_start` is not intent |
| leads | GA4 `book_sample_lead_v2` for actual seven-page sample acceptance, server-only claim per subscriber; other `generate_lead` resource/program events remain legacy diagnostics until their own durable dedupe is verified. General interest emits `newsletter_signup` not registration | Historical duplicate count, mere impressions, and unverified attribution; never call this unique customers. **HOLD:** per-instance browser dedupe does not prove durable server dedupe across reload/replay/new instances. |
| sessions | GA4 production sessions with confirmed QA exclusion | Unassigned/internal imports or any cohort whose test exclusions are not proven |
| purchase_events | GA4 `purchase` for first verified, settled paid Resume Builder Stripe webhook; existing order ID and consented checkout identity unchanged | Browser success page, synthetic purchase, refunded/failed order; GA4 event counts are not Stripe paid orders or revenue |

Legacy A01 first-party `resume_builder_start` and `sign_up` rows keep their existing meanings. Going forward, the Worker forwards their optional analytics equivalents as `resume_entry_view` and `login` diagnostics. Do not combine old and new events to inflate the metric. Both diagnostics maintain legacy D1 delivery-outcome/result names for A01. The public funnel rejects server-only `account_registered`. All registration telemetry is optional and does not alter authentication success.

### Required QA and production validation before numeric dashboard inclusion

Native internal-traffic settings remain untouched. A private operator audit is required before declaring production-only reporting; a network-based internal traffic filter by itself is not evidence that every QA visit, other employee network, automation or untagged historical session is excluded.

Candidate marks authorized QA on a dedicated browser tab opened from `?th3_qa=1` **before** the first page loads; it suppresses GA tag loads, direct GA event calls and browser-reported consent for Measurement Protocol and checkout attribution, and persists for that tab. Start a completely separate clean tab for other traffic; do not reuse a running analytics-enabled tab for QA. A native test property/stream is preferred for intentional end-to-end GA event verification. Never send test conversions into the production property. First-party records are retained for operational evidence (existing known smoke-account guards remain); this marker does not prove exclusion of unmarked sessions or retrospective GA data.

The `/api/subscribe` handler still upserts subscribers by email and repeat accepted submissions still deliver normally. Migration 0015 adds only a nullable consented-analytics claim timestamp on the existing subscriber row. The actual seven-page sample branch claims once atomically and emits `book_sample_lead_v2` via consented GA identity; no raw email leaves the Worker. An opt-out, no GA session or smoke account does not consume the claim. A failed/ambiguous network send is not replayed, so the metric remains best-effort GA event count; verify native ingestion. Browser Meta lead behavior remains while browser GA lead emission is suppressed for this exact offer; no delivery, marketing or CRM workflow changes. Other offers/program requests still lack durable acceptance claims. **Keep dashboard `leads` unknown** until the agreed broader metric's remaining offers and native ingestion/exclusion gates are proven, or approve a narrower explicitly labeled book sample lead count.

Collector must independently verify native filters and test procedure, compare audited GA4 event definitions with current code and 7/30-day complete property-timezone source rows, confirm matching native reporting and witnessed exclusions, and leave unknown when proof is missing. Exclude pre-cutover windows and no mixed legacy/canonical events. No fabricated zero. Existing historical dataset and QA IDs are retained. Purchase metrics require distinct transaction ID/reconciliation and no test orders; compare Stripe paid order ledger separately. The integration must remain HOLD for unverified counts; deployment approval and live verification are separate.

### Additive schema release/rollback (owner approval only)

Before deploy, verify the current D1 migration inventory and make a schema/backup evidence record. Apply only forward migration 0015 using the repository's normal migration procedure; verify the nullable column exists and all existing rows and delivery data remain intact (for example PRAGMA table_info and pre/post record counts). A code rollback to the preceding commit must leave this nullable column and claims in place: the old code ignores it. Never drop the column, reset its values or backfill old rows merely to retry an uncertain analytics delivery. Missing migration is fail-closed for the new canonical event only; fulfillment remains unchanged. Test against the isolated database and verify native GA ingestion without creating a real customer conversion.


### Candidate: identify marked checkout QA without changing financial truth

A marked browser checkout now carries the review hint `th3_qa_marker=browser_requested`
on the Stripe Checkout Session and Payment Intent; the server-protected smoke
identity is marked `verified_smoke`. The cookie is public and self-reported, not
an account authorization. The marker is not used to grant access, skip payment,
or exclude any verified charge/refund. Review marked records individually against
the owner's test account and run evidence before claiming real customer results.
Agent 1 behavioral exclusions remain exact owner-audited event UUIDs using
`FUNNEL_REPORTING_EXCLUDED_EVENT_IDS`; no event is deleted and no payment is excluded
from the financial ledger. GA4 suppression for marked browsers is unchanged.
No migration or payment price setting changes are needed. Stripe Product descriptions
are controlled by the configured Price's Product and are not in this checkout source.
