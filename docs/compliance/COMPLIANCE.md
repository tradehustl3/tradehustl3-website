# TH3-ECGF Phase 1

[Registry](controls.json) contains ten provisional work items with proposed role owners. The original assessment was absent from available GitHub, Drive and ClickUp searches. Map each ID and confirm ownership before certification. Partial means some evidence exists. Blocked means decisive evidence is unavailable.

Run from repository root with Python 3.11+.

    python3 -B -m unittest discover -s tools/ecgf -v
    python3 tools/ecgf/audit.py > /tmp/ecgf-public.json
    python3 tools/ecgf/reports.py 2026-12-06 2026-12-12 /tmp/new-private-directory

CI runs fixtures on pull requests and logs public scans on Monday or manual dispatch once installed on main. Preserve dated outputs and supersede earlier evidence by reference. Never commit private reports. Public scans prefer app/sitemap-lastmod.json and fall back to the captured baseline.

Use existing short-lived GSC_READ_TOKEN (webmasters.readonly), GA4_READ_TOKEN (analytics.readonly), GA4_PROPERTY_ID, GA4_TIMEZONE (IANA), CF_READ_TOKEN (zone analytics read) and CF_ZONE_ID via protected environment only. Supply --logs with trusted, period-filtered Cloudflare JSONL containing ClientIP, ClientRequestUserAgent and optional boolean synthetic. Use contemporaneous ranges only. Compare edge timestamps with test schedules. Never certify from user agent alone.

A02.json contains up to 25,000 query/page rows for a02-v1. Do not infer indexed pages. Merge A08-fragment.json into the same-window a08-v1 input in staging only. Preserve orders and Stripe. Coverage remains incomplete pending independent validation. The collector never invokes either workflow.

Rollback by reverting the additive compliance commit on its branch. Archive reports separately. Production configuration and application code are unchanged.
