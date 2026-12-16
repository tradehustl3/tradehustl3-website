# Governance

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

## Roles

| Role | Held by | Responsible for |
|---|---|---|
| Owner | Zachary Ellis | Final decision on product, pricing, policy, customer data, vendors, deployment, and accepting risk |
| Engineer | Person or AI assistant doing the work | Inspecting before changing, tests, honest status reports |
| Support | support@tradehustl3.com | Customer questions, data requests, refund requests |
| Outside advisers | Attorney, accountant (to be named) | Legal and tax interpretation |

One person currently holds most roles. Until that changes, the safeguard is written evidence: pull requests, CI results, and recorded approvals.

## Decisions that need the owner's explicit approval

- Merging to `main`. A merge starts a production deployment, so approving a merge is approving a deploy.
- Database migrations, deletions, or restores in production.
- Prices, refund terms, and what a purchase includes.
- Wording of any published policy.
- A new vendor, or sending a new kind of data to an existing one.
- Changing the AI provider or model, or loosening a resume-accuracy check.
- Publishing an affiliate product pick.
- Publishing a customer review.
- Accepting a risk instead of fixing it.

AI assistants and automated agents may prepare all of these. They may not approve them.

## Change process

1. Branch from `main`. One purpose per branch.
2. Open a pull request that states what changed, why, what was tested, and what was not.
3. CI must pass. **CODE** `.github/workflows/test.yml` runs the dependency audit, lint, type check, build, tests, and Worker size check.
4. The owner approves the merge. **PROCESS**
5. Cloudflare builds and deploys the merge commit.
6. Verify production using `docs/production-verification.md`. **PROCESS** A successful build is not proof that the site works.

Whether GitHub blocks merging without passing checks depends on branch protection settings. **CONFIRM**

## Status words

Use these exactly. They are not interchangeable.

| Word | Means |
|---|---|
| PLANNED | Agreed, not written |
| CODED | Written on a branch |
| TESTED | Checks named in the report passed |
| MERGED | On `main` |
| DEPLOYED | Cloudflare finished the build for that commit |
| PRODUCTION VERIFIED | Checked on the live site after that deploy |

## Adopting and changing these documents

1. The owner reviews each document and approves it in a pull request.
2. On approval, change its status line to `APPROVED by <name> on <date>`.
3. Code changes that alter a documented control update the document in the same pull request.
4. Review all documents quarterly and record the review in [AUDIT_EVIDENCE.md](AUDIT_EVIDENCE.md).

## Exceptions

An exception records what rule is being skipped, why, who approved it, and an end date. Record it in the pull request and in the risk register. An exception without an end date is not approved.
