# Tools catalog release scope — 2026-12-24

The founder authorized implementation, CI, merge and production deployment of the existing #443 catalog. The owner subsequently approved the explicit exception below: **26 authorized product photos; all 55 existing placement cards; withhold the one mismatched Fiskars photo**. Production publication and smoke evidence must be recorded separately after CI passes.

## Asset integrity and product identity

- Original 27 selections, 55 placements, 14 trades and Enter/Earn/Elevate preserved. No new or substituted product image. All 27 existing WebP files match the SHA-256 values in `app/tools/tool-photo-authorizations.json` (founder-attested website-only authorization, not independent inspection of every license). The photo renderer checks the exact approved paths and dimensions; tests check bytes and model hold.
- Informational display is independent of editorial and affiliate approval. The 27 product cards are visible with 26 photographs; 54/55 trade placements have an authorized photo and one has "Exact model photo pending". No new paid link is shown until exact retailer destination, account/tag and editorial evidence pass. The already-live homepage Malco card retains its original scope.
- **Fiskars hold:** the archived authorized file for `B00002N66H` visibly says P90, but the original selection is 91095935J. The [manufacturer's 2026 catalogue](https://www.fiskars.com/-/media/fiskars/documents/catalogues/english/2026/2026-fiskars-gardening-catalogue.pdf#page=14) identifies P90 as 1001530; [model/ASIN record](https://device.report/fiskars/91095935j) associates 91095935J with B00002N66H. The original evidence and file are preserved, not assigned to the wrong model. No alternative exact authorized photo was found in the existing accessible archive/Vault. Do not remove the hold until the exact selected model photo and its authorization/hash are recorded.
- Amazon destination verification: 27 valid ASIN/tag constructions, 0 new exact live destinations independently verified; public retailer retrieval blocked. Keep all new links inactive, retain legal disclosure and `tradehustl3-20`. Milton single-item vs pack evidence conflicts; do not assert retailer pack quantity. No invented ratings, scores, prices, approval or availability.

## Release gates

ECGF-AEO-003 was previously resolved by #437 and recorded as passing on current main. Reconcile with current main, preserve ResourceFooter, existing homepage and trade noindex/sitemap gates, refresh rendered fingerprints only where content actually changed. Require full candidate Test, ECGF and browser CI, then exact commit Cloudflare deployment and production smoke. Production-mode tests (not the private review flag) assert 27 hub cards, 55 placements, 26 and 54 respective photos, exact source, no incorrect Fiskars photo, and no new unverified links.

The owner-approved partial release can pass its modified 26-photo scope, but the original 27/27 acceptance remains HOLD until the correct Fiskars asset is cleared and verified.
