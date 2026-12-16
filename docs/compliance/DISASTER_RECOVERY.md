# Disaster Recovery

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

**No restore drill is on record.** Treat the targets below as goals until one is completed.

## Proposed targets

| System | Longest outage | Most data lost |
|---|---|---|
| Website and Resume Builder | 4 hours | None (code is in GitHub) |
| Database (D1) | 8 hours | 1 hour |
| Customer files (R2) | 24 hours | To be set after a backup decision |
| Email automations | 24 hours | 24 hours |

## What we would restore from

| Asset | Recovery source | Standing |
|---|---|---|
| Website and Worker code | GitHub; earlier Worker versions in Cloudflare | Available |
| D1 `tradehustl3-db` | Cloudflare Time Travel: 30 days on Workers Paid, 7 days on Free | Database is on the supported version; confirm the plan **CONFIRM** |
| Customer PDFs and DOCX in R2 | No separate backup documented. Files can be re-created from saved resume data if D1 is intact | Needs a decision |
| eBook master file | The owner's business vault | Confirm the copy matches the live file **CONFIRM** |
| Cloudflare settings, DNS, secrets | Secret *names* in `.env.example` and `README.md`; values at each vendor | Export DNS and settings yearly **PROCESS** |
| n8n workflows | Exported workflow files | **CONFIRM** |
| Brevo lists and templates | Brevo export | **CONFIRM** |
| Payments | Stripe is the source of truth | Available |

Time Travel protects against mistakes, not against losing the Cloudflare account. For that, keep a monthly encrypted D1 export somewhere separate. Exports contain customer data: restrict access and delete them on schedule.

## Bad deploy

1. In Cloudflare, roll back to the last good Worker version.
2. Check whether the bad release included a database migration. Older code may not work with a changed database.
3. Revert the pull request so that the next deploy does not bring the problem back.
4. Run `docs/production-verification.md`.

## Database restore

A restore **overwrites the live database in place**. The owner must approve it.

1. Stop the cause and pause writes if possible.
2. Record the current bookmark. It is how you undo the restore:
   `npx wrangler d1 time-travel info tradehustl3-db`
3. Export the current database if it can still be read.
4. Choose the last good time, in UTC.
5. Restore:
   `npx wrangler d1 time-travel restore tradehustl3-db --timestamp=<time>`
6. Save the previous bookmark that the command prints.
7. Re-create what was lost after that time:
   - Compare Stripe with `resume_orders` and `ebook_orders`, then resend missing Stripe events.
   - Repeat completed customer deletions.
   - Recheck refunds and revoked access.
   - Check that emails will not be sent twice.
8. Confirm that the database matches the deployed code and migrations in `drizzle/`.
9. Test sign-in, an existing paid download, and `/api/health`.

## Customer files lost

1. List affected resumes from `resume_files`.
2. Rebuild from saved resume data using the existing renderers. No new AI run should be charged.
3. Compare a sample before telling customers that files are ready.

## Vendor or account loss

| Lost | First steps |
|---|---|
| Cloudflare account | Contact Cloudflare support; restore domain control through the registrar; redeploy from GitHub |
| GitHub | Push a local clone to a new private repository; reconnect deployment |
| Domain | Registrar support. Keep auto-renew, lock, and MFA on |
| Owner unavailable | A trusted person needs sealed access instructions. Not yet arranged **PROCESS** |

## Drill

Twice a year, restore an export into a separate test database. **Never drill against production.** Time each step, test sign-in and a paid download, and record the result in [AUDIT_EVIDENCE.md](AUDIT_EVIDENCE.md).
