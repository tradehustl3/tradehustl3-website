# ECGF-AEO-003 — route reconciliation (2026-12-16)

**HOLD.** PR #437 remains draft. This report is based on runner evidence at `df8ca478c7cd3863ee6202982e04546521858496`, not a new rendered-node validation. Production read-only; no deployment authorized.

- [Production runner](https://github.com/tradehustl3/tradehustl3-website/actions/runs/49832508547/job/153544007045), 2026-12-16T15:25:58.496093+00:00
- [Candidate runner](https://github.com/tradehustl3/tradehustl3-website/actions/runs/49832508749/job/153544006990), 2026-12-16T15:31:01.755420+00:00
- Production: 60 schema URL route flags and 34 price route flags; candidate: 0 flagged routes. Historical regression: 1,209/1,209 passing. This is not a new test run.

## Classification

U: production schema-url finding; root layout contains homepage WebPage on secondary routes; candidate moves it to homepage. P: additional price flag; source indicates inherited Resume Builder USD 9.99 offer as likely cause; **offer-level attribution remains provisional** because the runner only retained deduplicated labels, not raw JSON-LD or failing node identities. Do not classify a legitimate product price as incorrect on this evidence. Unflagged pages can also contain the incorrectly scoped offer if 9.99 appears somewhere in body text. Candidate clean means scanner passed, not full semantic validation. Raw JSON-LD and visible offer verification remain required. No findings waived.

| URL | Production issues | Candidate issues | JSON-LD blocks (before → after) | Classification |
|---|---|---|---|---|
| https://tradehustl3.com/robots.txt | none | none | — → — | control |
| https://tradehustl3.com/sitemap.xml | none | none | — → — | control |
| https://tradehustl3.com/ | none | none | 1 → 2 | control |
| https://tradehustl3.com/book | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/book/refund-policy | price, schema-url | none | 1 → 1 | U + P |
| https://tradehustl3.com/book/sample | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/contact | price, schema-url | none | 1 → 1 | U + P |
| https://tradehustl3.com/data-deletion | price, schema-url | none | 1 → 1 | U + P |
| https://tradehustl3.com/educators | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/help | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/join | price, schema-url | none | 1 → 1 | U + P |
| https://tradehustl3.com/pathways/construction | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/pathways/electrical | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/pathways/facilities-maintenance | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/pathways/hvac | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/pathways/plumbing | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/pathways/welding | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/privacy | price, schema-url | none | 1 → 1 | U + P |
| https://tradehustl3.com/resources | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resources/certifications | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resources/certifications/aerial-lift-operator | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/aws-certified-welder | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/camt | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/cco-rigger | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/cdl | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/confined-space-entry | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/epa-608 | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/epa-609 | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/first-aid-cpr | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/forklift-operator | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/georgia-trade-licenses | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/nate | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/nccer | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resources/certifications/osha-outreach-10-30 | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/resume-builder/ai-disclosure | price, schema-url | none | 1 → 1 | U + P |
| https://tradehustl3.com/resume-builder/automotive-diesel-fleet-maintenance | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/commercial-driving-transportation | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/construction-carpentry | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/electrician | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/facilities-maintenance | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/general-labor | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/heavy-equipment-operator | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/hvac | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/industrial-warehouse-maintenance | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/landscaping-grounds-maintenance | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/plumbing | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/refund-policy | schema-url | none | 1 → 1 | U |
| https://tradehustl3.com/resume-builder/roofing-exterior-trades | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/warehouse-logistics-material-handling | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-builder/welding-fabrication | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-examples | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-examples/maintenance-resume-tips | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/resume-examples/skilled-trades | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/start-here | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/start-here/already-in-the-field | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/start-here/changing-careers | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/start-here/in-school | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/start-here/lane-finder | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/start-here/new-to-the-trades | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/start-here/ready-to-lead | price, schema-url | none | 2 → 2 | U + P |
| https://tradehustl3.com/terms | schema-url | none | 1 → 1 | U |
| https://tradehustl3.com/tools | schema-url | none | 2 → 2 | U |
| https://tradehustl3.com/top-10-trades | price, schema-url | none | 2 → 2 | U + P |

## Source verification

The base layout at 9e98f2e defines Organization, Person, WebSite, homepage WebPage and Resume Builder WebApplication globally. At df8ca47 the shared Organization, Person, WebSite remain in app/layout.tsx. The WebPage and WebApplication move unchanged to app/page.tsx, retaining #website, #organization and #resume-start references. Book edition data is unchanged in this PR. The existing rendered tests verify direct eBook $9.99 and Resume Builder $9.99 one-time unlock (free build and preview), but do not establish all live offer-to-visible-content relationships. The Google Play edition is visible in the book source but is not a workExample in the inspected Book graph; absence alone is not an invalid schema finding, and this report does not remove or modify any edition.

## Open release requirements

Capture raw JSON-LD for every route from both origins; compare shared, scoped and route-local nodes; record each individual flagged Offer and associated visible content; validate the canonical and all entity references and checkout terms; rerun full regressions on final HEAD. Preserve the original dated files and runner logs. Keep ECGF-AEO-003 open until independently verified. Roll back only candidate evidence changes with normal git revert if necessary; never rewrite historical evidence or deploy from this task.
