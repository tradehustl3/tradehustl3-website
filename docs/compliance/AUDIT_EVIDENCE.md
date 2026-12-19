# Evidence collected 2026-12-16 UTC

Website source at [9e98f2e](https://github.com/tradehustl3/tradehustl3-website/tree/9e98f2e2c022a1e1747d7ef2da91182d8df4dfe9). Local main snapshot 585f5c8 predates the resource library. No root AGENTS.md found. Reviewed README, app/site.ts, robots.ts, sitemap.ts, sitemap-lastmod.json, credential-library.ts, layout, analytics and visual review configuration. Registry times mark assessment recording. HTTP capture has its own start time.

## HTTP
app/robots.ts allows all and declares the HTTPS sitemap. The lastmod inventory yielded 61 paths including six pathways. [Direct run](http-2026-12-16.json) recorded 63 URL errors including robots and sitemap. Shell DNS resolution failed. No status, header, canonical, rendered schema or Google indexing result can be inferred.

## Pages
The web reader returned [resources](https://tradehustl3.com/resources) with 14 families, 207 titles and 23 credentials. [Certifications](https://tradehustl3.com/resources/certifications) grouped 12 certifications, four licenses, one training card and six qualifications. It attributed review to Zachary Ellis and showed October 21 on the first entry. Source had 23 source lists and verification dates of October 21 (16) and December 14 (7), 2026. [Source checks](sources-2026-12-16.json) record reader content availability for 33 of 40 distinct URLs including [EPA 608](https://www.epa.gov/section608/section-608-technician-certification-requirements). This does not authenticate every claim, review or date.

HVAC and electrical family links resolved to the [resume catalog](https://tradehustl3.com/resume-examples) in the reader, which may omit fragments. The [HVAC landing page](https://tradehustl3.com/resume-builder/hvac) returned trade-specific text. The reader followed /resume-builder to /. It could not retrieve /tools, /pathways/hvac or /resources/certifications/epa-608. These are unknowns, not confirmed outages.

## Reports
Windsor listed the domain property and website GA4 account but paused reads for Dec 6–12 because three accounts exceeded the free allowance of one. No account changes. Direct collector lacked configured read tokens and DNS for provider hosts. No trusted edge logs. The [prefix feed](https://openai.com/searchbot.json) was readable. No authenticated crawl observations.

Layout mounts GoogleAnalytics. app/google-analytics.tsx falls back to a default ID, excludes private prefixes and checks tracking consent. A configured local browser with consent could send events. No evidence quantifies that risk or establishes duplicate firing. Review channel/source/medium by hostname, compare test windows, and compare purchase IDs in restricted event exports to paid orders. Aggregate totals cannot establish duplicate identity.

## Benchmark
benchmarks.json defines two prompts per cohort. No independent answer-engine runs available. No score recorded.

## Bridge
Bridge 321c906, docs/AGENT_ROLE_MAP.md and both contract.py files corroborate [W02](https://app.clickup.com/t/86bcp9dac) search intelligence and [W08](https://app.clickup.com/t/86bcprw0p) measurement and cost. Native validators accepted synthetic A02 search evidence and a missing-data GA4 fragment merged into A08 test_contract.payload(). Current n8n publication and execution remain unverified. No invocation, email or database write.

## HTTP follow-up
[GitHub runner 153517199776](https://github.com/tradehustl3/tradehustl3-website/actions/runs/49824935525/job/153517199776) overcame [local DNS failure](http-retry-2026-12-16.json). The [extracted report](production-2026-12-16.json) contains public results only. At 14:51 UTC all 61 inventory pages plus robots and sitemap returned direct 200. The scanner found no robots, canonical, indexing, sitemap format, inventory or lastmod violations. This covers public entries only. The scan does not establish Google index inclusion, private-route exclusion or actual crawler traffic.

All 60 secondary pages inherited the root WebPage URL. On 34 the shared offer price was absent from extracted text. /help also triggered FAQ comparisons. Source inspection found the help graph and HTML share HELP_ENTRIES. Inline brand formatting splits text tokens. The revised comparator tests concatenated and spaced text. The candidate moves WebApplication and WebPage into app/page.tsx, leaving organization, person and website in the layout. Production remains unchanged.

## Bridge follow-up
Local native tests passed for 11 A02 and 33 A08 contract cases plus both n8n/w04-w08 test files. check_bridge.py exercised the A02 catalog and A08 absent, zero and positive observations. Broader bridge discovery hit import errors including pydantic and vertexai. The repository contains a W08 SDK export. No live n8n session or verified W02 export was available. No live agents were triggered.

## Reports follow-up
Both Dec 6–12 Windsor reads remained paused on retry. No trusted Cloudflare request logs were available. A TH3-ECGF/1.0 request is a synthetic probe. A successful fetch cannot be counted as OAI-SearchBot evidence. No production rate or reconciliation conclusion is supported.

## Candidate regression
The first schema-scoped website run passed 1,208 of 1,209 tests. The book price assertion had relied on an unrelated global dollar amount. The replacement checks the direct eBook offer's span and strong elements after removing React text separators. No product price changed.

## Release readiness
[December 16 review](READINESS-2026-12-16.md) supersedes the earlier missing-library limitation. Registry reviewed_at records this reassessment separately from the underlying observation timestamp. The prior [registry](archive/controls-9505258.json) remains archived.

## Post-release
Founder approved the limited website remediation on 2026-12-19. PR #437 was squash-merged to main as [bd76780](https://github.com/tradehustl3/tradehustl3-website/commit/bd7678040f5821e6e35c6fa2e3f1d4fd01b2df2f). Cloudflare Workers Builds succeeded, and the active production deployment became version da52f1c4 at 21:46:20 UTC with 100% traffic. The prior known-good version is c6bde46b (main 8488010, #450), the recorded rollback target. Website tests and both Production smoke jobs passed on bd76780.

A dispatched [ECGF run](https://github.com/tradehustl3/tradehustl3-website/actions/runs/50544421941) passed 15/15 tests. Its [production scan](production-2026-12-19.json) at 21:53:33 UTC returned 63/63 direct HTTP 200s with no page or inventory issues. This replaces the 60 schema URL mismatches and 34 price flags recorded before release. A browser check of the live homepage found the layout graph limited to Organization, Person and WebSite. The homepage graph carries the WebApplication with the $9.99 offer and the WebPage, and $9.99 is visible on the page. /book keeps its Book graph and the visible DIRECT eBOOK $9.99 offer.

Scope: ECGF-AEO-003 passes for the automated public-route audit only. Google Rich Results validation, Search Console enhancement reports and independent answer-engine checks were not run. Analytics, crawler-log, benchmark and live n8n controls remain as recorded. This is not enterprise compliance certification.
