# Student-facing /tools catalog

This change belongs to tradehustl3.com/tools, using the existing public page scaffold and catalog. The separate private Sites Tool Room remains a standalone workspace; no synchronization is claimed.

- Search all publication-cleared products by name, model, purpose or audience.
- Filter by trade, career stage and independently reviewed tool grade.
- Select up to three products for an accessible comparison table.
- Put the catalog before the trade guides, while preserving checklists, book and Resume Builder links, canonical metadata and affiliate tracking.
- Retain all 27 historical product selections and 55 placements. No product, grade, affiliate-account eligibility or photo rights are newly approved.
- Grades follow the G1/G2/G3 vocabulary proposed in #443, not the unrelated prototype’s Professional/Specialist labels. No existing product is automatically graded based on its stage. Assign toolGrade only with evidence and founder approval. Until then the UI says Grade under review.
- Existing publishablePicks gate remains authoritative. At this baseline zero photos are publication-cleared for /tools, so the public catalog shows a useful empty state and the trade guides remain available. Local/CI review can display the historical selected catalog, but the new browser still omits uncleared photos. Do not enable review mode in production.
- Product management is performed in the shared source catalog; no public editing controls or client-local record persistence are introduced. Social publishing and automatic synchronization with the separate Site are outside this change.

Validation: three local filter tests passed (same-placement trade/stage matching, unknown grades and independent grade/stage matching, trimmed/case-insensitive model/task search). Full build, typecheck, lint, website regression and visual workflows must pass on the candidate PR; local environment has no complete repository/dependency installation. No production modification.

Release: draft until ECGF-AEO-003/#437 is resolved, the current student-first pilot dispositions in #443 are implemented, product/photo/affiliate evidence is complete, and the candidate passes full checks. Do not merge or deploy this PR to work around the release hold.
