# Controlled release review • 16 December 2026

**HOLD.** [PR 437](https://github.com/tradehustl3/tradehustl3-website/pull/437) is a draft. The application fix is validated on the candidate. Publishing the fix requires separate final review. Do not infer release approval from successful regression checks.

| Control | Production status | Evidence and outstanding decision |
|---|---|---|
| ECGF-SEO-001 | Partial | 61 public pages responded directly. Search Console visibility is unknown. |
| ECGF-SEO-002 | Pass | Sitemap matched the route inventory, with unique locations and valid nonfuture lastmod checks. |
| ECGF-SEO-003 | Partial | Public canonical, meta, X-Robots-Tag and crawler checks passed. Private exclusions remain outside the public scan. |
| ECGF-AEO-001 | Partial | Resource center, certification index and HVAC samples inspected. Complete editorial template review remains open. |
| ECGF-AEO-002 | Partial | 23 records reconcile. The reader returned content for 33 of 40 source URLs. Claim-level verification remains open. |
| ECGF-AEO-003 | Fail | 60 secondary pages inherited homepage schema. 34 had price flags. The candidate corrected scope and passed the same inventory. Require a post-release scan. |
| ECGF-AEO-004 | Blocked | No authenticated edge records. Synthetic requests cannot establish genuine access. |
| ECGF-AEO-005 | Blocked | Scorer and protocol ready. No independent engine transcripts. |
| ECGF-DAT-001 | Blocked | No trusted session, click, conversion or deduplication observations. |
| ECGF-DAT-002 | Partial | Local bridge and adapter tests passed. Live reporting and authenticated workflow evidence unavailable. |

## Evidence

[Production capture](production-2026-12-16.json) and [runner](https://github.com/tradehustl3/tradehustl3-website/actions/runs/49824935525/job/153517199776) cover robots, sitemap, resources, credential guides, tool hub, trade pathways and resume pages. [Candidate 9505258](https://github.com/tradehustl3/tradehustl3-website/actions/runs/49826841098/job/153524009327) returned 63 HTTP 200s and passed 1,209 tests, lint, typecheck, worker-size and the high-severity production dependency audit. [Source availability](sources-2026-12-16.json) and [audit history](AUDIT_EVIDENCE.md) retain the earlier findings. PR production comparison reports known issues explicitly. Its green result means no new findings. Manual and scheduled full scans still fail on any finding.

Bridge 321c906 ran under the existing Python 3.12 environment with Pydantic 2.14.1 and Vertex AI 2.2.0. A02 passed 45 tests and its production bridge passed 24 using the CI contract copy in a temporary checkout. A08 passed 36 and the analysis bridge passed 30 with A08 on PYTHONPATH. Both n8n test files and the offline handoff passed. Earlier missing dependency errors are resolved. No live execution, database write or email was requested from a workflow.

Windsor again rejected the December 6–12 GA4 and Search Console reads because three connected accounts exceed the free allowance of one. No accounts disconnected. Direct provider DNS and authenticated browser access were unavailable. Require scoped Google reads, dated Cloudflare edge exports and authenticated W02/W08 execution history. Reconcile aligned periods and distinguish clicks from sessions. Compare marked automation and duplicate transaction IDs before interpreting conversions. No rates are inferred.

## Changes and recovery

[Full file comparison](https://github.com/tradehustl3/tradehustl3-website/pull/437/files) includes the layout and home graph, website tests, workflows, compliance tooling and evidence. This review adds the benchmark scorer, test, live comparison, protocol, registry archive and readiness evidence. No runtime or customer data changes in this review.

Before release keep the branch and close the draft if withdrawn. Revert review commits newest first to return to 9505258. After any future authorized merge, revert the merged diff through review and restore the last known-good build through the existing release process. Repeat candidate, live and smoke checks. Preserve all dated evidence.
