# Data Retention

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

## Automatic today

The cleanup job `runResumeBuilderRetention` in `worker/resume-builder-base.ts` runs on the five-minute schedule set in `vite.config.ts`.

| Data | Kept | Notes |
|---|---|---|
| Unpaid resumes, their current files, and generation logs | 37 days after the last change | Matches the published 7 + 30 days |
| Uploaded resume text on paid resumes | 90 days after the last generation or edit | The finished resume is kept |
| Generation logs | 37 days | Matches the Privacy Policy |
| Sign-in links and codes | 7 days after they expire | Hashes only |
| Sessions | 30 days after they expire | Hashes only |
| Rate-limit records | 2 days | Hashed keys |
| Delivery jobs | Removed on success | Failed jobs stay for review |

## Kept until someone acts

These have no automatic end date today. The periods are **proposals** for the owner and attorney.

| Data | Proposed period |
|---|---|
| Paid resumes and files | While the account is active; review after 2 years without activity |
| Accounts with no purchase | 2 years after the last sign-in |
| Orders, refunds, and Stripe event IDs | 7 years |
| Subscribers | Until they opt out; then keep only what is needed to honor the opt-out |
| Failed delivery jobs | 90 days after review |
| Funnel events | 14 months, then totals only |
| School and program inquiries | 2 years after the last contact |
| Reviews | While published; remove on request |
| Unused review invitations | 90 days after the link expires |
| Support email | 2 years |
| n8n execution history that contains an email | 30 days |
| Database exports | 90 days |

The Privacy Policy says inactive account information "may be deleted or anonymized after two years" and that transaction records may be kept up to seven years or longer when required. Keep this table and that page consistent.

## Rules

1. **Delete everywhere.** A database row, its files, its vendor copies, and its exports are one record. Removing the row alone is not deletion.
2. **Files count.** Every replaced version of a customer document must be removed or listed for removal. Tracked as RR-02 in [RISK_REGISTER.md](RISK_REGISTER.md).
3. **Backups expire.** Deleted data can remain in Cloudflare Time Travel for up to 30 days. Tell customers so when it matters.
4. **No quiet extensions.** Keeping data longer than published needs a policy update first.
5. **New table, new rule.** A pull request that adds stored personal data adds its retention period here.

## Legal hold

If there is a lawsuit, dispute, investigation, or credible threat of one, stop deletion of the related records. The owner or attorney starts and ends a hold in writing. The automatic job has no hold switch, so copy the affected records securely before they age out.

## Quarterly check

1. Count records past their limit in each table. Use counts, not customer details.
2. Compare stored customer files with `resume_files` and look for files that no record points to.
3. Confirm that deletion requests were completed in every system.
4. Record the counts and the date as evidence.

Deleting production data needs a reviewed query, a count first, a recorded recovery point, and the owner's approval.
