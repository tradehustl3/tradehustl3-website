# Risk Register

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

**Public summary only.** Causes, affected code, and remediation details for open items are kept in the owner's private register under the same IDs. An item listed here does not mean that an incident has happened.

## Scoring

Likelihood and impact run from 1 (low) to 3 (high). Score is one times the other.

| Score | Action |
|---|---|
| 6-9 | Assign a fix and a date now |
| 3-4 | Plan it this quarter |
| 1-2 | Watch, or accept with a reason |

Scores are first estimates for the owner to confirm.

## Register

Owner for every item is Zachary Ellis until someone else is assigned.

| ID | Risk | L | I | Score | Main controls | Status |
|---|---|---|---|---|---|---|
| RR-01 | A generated resume states something untrue | 2 | 3 | 6 | [AI_GOVERNANCE.md](AI_GOVERNANCE.md) | Controlled, monitor |
| RR-02 | Customer document versions are not removed completely | 3 | 3 | 9 | [DATA_RETENTION.md](DATA_RETENTION.md) | Open |
| RR-03 | A data request misses a system because it is handled by hand | 2 | 3 | 6 | [DATA_PRIVACY.md](DATA_PRIVACY.md) | Open |
| RR-04 | Published vendor list falls out of date | 3 | 2 | 6 | [VENDOR_MANAGEMENT.md](VENDOR_MANAGEMENT.md) | Open |
| RR-05 | Some records have no automatic end date | 3 | 2 | 6 | [DATA_RETENTION.md](DATA_RETENTION.md) | Open |
| RR-06 | Payment disputes depend on manual handling | 2 | 2 | 4 | [PAYMENT_SECURITY.md](PAYMENT_SECURITY.md) | Open |
| RR-07 | A bad deploy is not noticed because live checks are manual | 2 | 3 | 6 | `docs/production-verification.md` | Open |
| RR-08 | Recovery has not been proven by a drill | 2 | 3 | 6 | [DISASTER_RECOVERY.md](DISASTER_RECOVERY.md) | Open |
| RR-09 | Affiliate account or product-photo rules are not met | 2 | 2 | 4 | [AFFILIATE_COMPLIANCE.md](AFFILIATE_COMPLIANCE.md) | Open |
| RR-10 | Under-18 audience conflicts with an 18+ product | 2 | 3 | 6 | [DATA_PRIVACY.md](DATA_PRIVACY.md#age) | Open |
| RR-11 | One person holds all access and knowledge | 2 | 3 | 6 | [GOVERNANCE.md](GOVERNANCE.md) | Open |
| RR-12 | A third-party script misbehaves | 1 | 3 | 3 | [SECURITY.md](SECURITY.md) | Controlled, monitor |
| RR-13 | AI abuse or runaway cost | 1 | 2 | 2 | [AI_GOVERNANCE.md](AI_GOVERNANCE.md) | Controlled, monitor |
| RR-14 | Sensitive information is committed to this public repository | 2 | 3 | 6 | [SECURITY.md](SECURITY.md) | Open |
| RR-15 | An email opt-out is not honored in every system | 2 | 2 | 4 | [DATA_PRIVACY.md](DATA_PRIVACY.md#email) | Open |
| RR-16 | An alert is missed | 2 | 2 | 4 | [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md) | Open |
| RR-17 | Accessibility barriers have not been fully assessed | 2 | 2 | 4 | [ACCESSIBILITY.md](ACCESSIBILITY.md) | Open |
| RR-18 | Cookie disclosures and choice controls are incomplete | 3 | 2 | 6 | [COOKIE_COMPLIANCE.md](COOKIE_COMPLIANCE.md) | Open |

## Keeping it useful

- Review monthly while any item scores 6 or more, otherwise quarterly.
- Add a risk when an incident, audit, vendor change, or new product reveals one.
- Close an item only with evidence, and note the pull request or evidence ID.
- Only the owner can accept a risk. Record the reason and an expiry date.
- Never delete an ID or reuse it.

## Accepted risks

| ID | Reason | Approved by | Expires |
|---|---|---|---|
| | | | |

## Closed risks

| ID | Closed | Evidence |
|---|---|---|
| | | |
