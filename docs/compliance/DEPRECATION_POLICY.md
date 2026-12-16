# Deprecation Policy

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

**Deprecated** means it still works but should not be used for anything new. **Removed** means it is gone. Nothing goes straight from working to removed except to stop a security problem.

## Notice periods (proposed)

| What | Minimum notice | Must keep working |
|---|---|---|
| Public page URL | None, if redirected | Permanent redirect (308), no end date |
| API or webhook path | 90 days after the last known caller has moved | The old path, as an alias |
| API field | 90 days | Old field beside the new one |
| Resume template or font | 90 days for new resumes | Existing resumes keep rendering and downloading |
| Paid feature or product | 30 days, by email | Everything already bought |
| Environment variable | One release | Old name read as a fallback |
| Database column or table | Two releases after the last read and write | Backup before the drop |
| AI model | Before the vendor's end date | A tested replacement |

## Promises to customers

- A purchased resume, cover letter, or eBook stays available as the policy at purchase described.
- Retiring a template never changes a finished resume.
- A price change never applies to an order already paid.

## Steps

1. Find every user: search the code, tests, n8n workflows, growth agents, emails, printed material, QR codes, the book, and analytics.
2. Write down the replacement and the removal date in the table below.
3. Mark it in code with `@deprecated`, the replacement, and the date.
4. Move internal callers first.
5. Measure remaining use. Do not assume that it is zero.
6. Remove it in its own pull request with a rollback plan.
7. Verify production and close the entry.

Links printed in the book or on a QR code cannot be recalled. Treat them as permanent.

## Database changes

- Add first, move data, switch reads, and only then remove. Never do all of it in one release.
- Migrations are numbered files in `drizzle/`. Keep a matching `_down.sql` where rollback is possible.
- Apply new columns **before** deploying code that needs them.

## Register

| Item | Replacement | Status | Remove after |
|---|---|---|---|
| `/api/resume-builder/internal/agent1/funnel-snapshot` | `/api/internal/v1/funnel-snapshot` | Both work | Callers confirmed moved, plus 90 days |
| `/api/resume-builder/internal/n8n/purchase-status` | `/api/internal/v1/purchase-status` | Both work | Same |
| `/api/resume-builder/internal/smoke/session` | `/api/internal/v1/smoke/session` | Both work | Same |
| `/api/stripe/webhook` | `/api/webhooks/stripe/ebook` | Both work | Stripe endpoint moved, plus 90 days |
| `/api/resume-builder/stripe/webhook` | `/api/webhooks/stripe/resume-builder` | Both work | Stripe endpoint moved, plus 90 days |
| `/api/book-sample` PDF links | `/book/sample/read` | Serves unexpired old links only | Confirm that no valid links remain |
| Resume template version 1 | Version 2 | Existing resumes only | No removal planned |
| Anthropic rollback provider | Gemini | Standby | Owner decision |

The path aliases are defined in `worker/api-contract.ts`.

## Emergency removal

If something is actively harmful, disable it first, then tell affected users, then record what happened under [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md).
