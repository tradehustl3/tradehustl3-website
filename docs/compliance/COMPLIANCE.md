# TH3-ECGF Phase 1

[Registry](controls.json) records the ten confirmed v1.0 IDs. The [historical registry](archive/controls-provisional.json) is deprecated. Legacy IDs preserve the many-to-many mapping. The original dated assessment is retained as a snapshot. See the [follow-up](FOLLOWUP-2026-12-16.md) for current findings.

No root AGENTS.md was found at b72d87f or in the local bridge checkout. Role routing follows bridge 321c906 docs/AGENT_ROLE_MAP.md. A02 handles search evidence and visibility, A03 handles published content and source integrity, A07 handles access incidents and A08 handles attribution and reporting. These assignments are inferred from documented duties. Engineering owns code fixes, editorial review stays human, and agents have no new publication rights.

A pass covers the stated method and observation window only. Partial means evidence is incomplete. Blocked means necessary access or samples are missing. Fail means an observed defect remains in production.

Run from repository root with Python 3.11+.

    python3 -B -m unittest discover -s tools/ecgf -v
    python3 tools/ecgf/audit.py > /tmp/ecgf-public.json
    python3 tools/ecgf/reports.py 2026-12-06 2026-12-12 /tmp/new-private-directory

CI runs fixtures on pull requests and logs public scans on Monday or manual dispatch once installed on main. Preserve dated outputs and supersede earlier evidence by reference. Never commit private reports. Public scans prefer app/sitemap-lastmod.json and fall back to the captured baseline.

Use existing short-lived GSC_READ_TOKEN (webmasters.readonly), GA4_READ_TOKEN (analytics.readonly), GA4_PROPERTY_ID, GA4_TIMEZONE (IANA), CF_READ_TOKEN (zone analytics read) and CF_ZONE_ID via protected environment only. Supply --logs with trusted, period-filtered Cloudflare JSONL containing ClientIP, ClientRequestUserAgent and optional boolean synthetic. Use contemporaneous ranges only. Compare edge timestamps with test schedules. Never certify from user agent alone.

A02.json contains up to 25,000 query/page rows for a02-v1. Do not infer indexed pages. Merge A08-fragment.json into the same-window a08-v1 input in staging only. Preserve orders and Stripe. Coverage remains incomplete pending independent validation. The collector never invokes either workflow.

Run the offline bridge check with python3 -B tools/ecgf/check_bridge.py /path/to/th3-bridge-deploy. It reads trusted fixture code only. PR tests also run the scanner in --candidate mode against the built review server. Production scans remain separate on manual dispatch and schedule.

Rollback before merge by closing the draft. To restore b72d87f on a shared branch, revert subsequent commits newest first without resetting history. After a squash merge revert the merge result through a reviewed PR. Archive reports separately. Production configuration and application code are unchanged.

For restricted attribution review run python3 tools/ecgf/reconcile.py /private/channels.json /private/events.jsonl with a matching, prefiltered event export containing event_name, stable event_id and an optional trusted synthetic boolean. Only aggregates are emitted. Session counts grouped by hostname may overlap. Treat weighted rows as diagnostic observations, never unique property totals. Missing IDs prevent deduplication. Investigate repeat candidates against authoritative transactions before changing instrumentation.
