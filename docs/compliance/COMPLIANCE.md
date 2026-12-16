# Compliance Overview

| | |
|---|---|
| Status | DRAFT. In force only after the owner approves it (see [GOVERNANCE.md](GOVERNANCE.md)) |
| Owner | Zachary Ellis, TRADE HUSTL3 LLC |
| Applies to | tradehustl3.com, the Resume Builder, direct eBook sales, the tool store, and the services behind them |
| Baseline | `main` at `0b57481`, December 14, 2026 |
| Review | Quarterly, and after any incident or major change |

This is the starting point for the TRADE HUSTL3 compliance documents. It is an internal working set, not legal advice and not a certification. A qualified attorney should confirm how any law applies.

## How to read these documents

Each control carries one label:

| Label | Meaning |
|---|---|
| **CODE** | Enforced by code in this repository. The file is named. |
| **PROCESS** | A person has to do it. It works only if it is done and recorded. |
| **CONFIRM** | Depends on an outside account or setting that has not been verified for this document. |

**This repository is public.** Never put secrets, customer data, incident details, or step-by-step weaknesses in these files. Open-gap details belong in the private register described in [RISK_REGISTER.md](RISK_REGISTER.md).

## Documents

| Document | Answers |
|---|---|
| [GOVERNANCE.md](GOVERNANCE.md) | Who decides, who approves, how changes ship |
| [SECURITY.md](SECURITY.md) | How accounts, data, and endpoints are protected; how to report a problem |
| [DATA_PRIVACY.md](DATA_PRIVACY.md) | What personal data we hold, why, and how people exercise their choices |
| [COOKIE_COMPLIANCE.md](COOKIE_COMPLIANCE.md) | Every cookie and tracker, and how visitors opt out |
| [AI_GOVERNANCE.md](AI_GOVERNANCE.md) | How AI is allowed to write resumes and what stops false claims |
| [API_STANDARDS.md](API_STANDARDS.md) | Rules every endpoint follows |
| [SEO_AEO_STANDARDS.md](SEO_AEO_STANDARDS.md) | Rules for search and AI-answer visibility |
| [ACCESSIBILITY.md](ACCESSIBILITY.md) | Accessibility target and checks |
| [PAYMENT_SECURITY.md](PAYMENT_SECURITY.md) | Stripe, refunds, entitlements, PCI scope |
| [AFFILIATE_COMPLIANCE.md](AFFILIATE_COMPLIANCE.md) | Amazon Associates links, disclosures, product photos |
| [VENDOR_MANAGEMENT.md](VENDOR_MANAGEMENT.md) | Who we share data with and how vendors are reviewed |
| [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md) | What to do when something goes wrong |
| [DISASTER_RECOVERY.md](DISASTER_RECOVERY.md) | How to restore the site and data |
| [DATA_RETENTION.md](DATA_RETENTION.md) | How long each record is kept |
| [DEPRECATION_POLICY.md](DEPRECATION_POLICY.md) | How URLs, APIs, templates, and features are retired |
| [AUDIT_EVIDENCE.md](AUDIT_EVIDENCE.md) | Where the proof for each control lives |
| [RISK_REGISTER.md](RISK_REGISTER.md) | Known risks, their owners, and their status |

## Obligations map

"Likely applies" is an engineering reading for the attorney to confirm.

| Obligation | Why it matters here | Where it is handled |
|---|---|---|
| FTC Act Section 5 (deceptive practices) | Published policies must match what the system does | [DATA_PRIVACY.md](DATA_PRIVACY.md), [DATA_RETENTION.md](DATA_RETENTION.md) |
| FTC endorsement and review rules | Affiliate links and published customer reviews | [AFFILIATE_COMPLIANCE.md](AFFILIATE_COMPLIANCE.md) |
| CAN-SPAM | Marketing email, including reminder and nurture email | [DATA_PRIVACY.md](DATA_PRIVACY.md#email) |
| PCI DSS | Card payments through Stripe | [PAYMENT_SECURITY.md](PAYMENT_SECURITY.md) |
| State breach-notification laws | Customers can live in any state; Georgia's is O.C.G.A. 10-1-910 to 10-1-912 | [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md#notification) |
| State consumer-privacy laws | Many have size thresholds; whether any applies is an attorney question | [DATA_PRIVACY.md](DATA_PRIVACY.md), [COOKIE_COMPLIANCE.md](COOKIE_COMPLIANCE.md) |
| COPPA (children under 13) | Career content can attract younger readers | [DATA_PRIVACY.md](DATA_PRIVACY.md#age) |
| ADA / WCAG | Public website and a paid product | [ACCESSIBILITY.md](ACCESSIBILITY.md) |
| Amazon Associates agreement | Tool store links | [AFFILIATE_COMPLIANCE.md](AFFILIATE_COMPLIANCE.md) |

## Published policies these documents must match

| Page | Source |
|---|---|
| `/privacy` | `app/privacy/page.tsx` |
| `/terms` | `app/terms/page.tsx` |
| `/data-deletion` | `app/data-deletion/page.tsx` |
| `/resume-builder/ai-disclosure` | `app/resume-builder/ai-disclosure/page.tsx` |
| `/resume-builder/refund-policy` | `app/resume-builder/refund-policy/page.tsx` |
| `/book/refund-policy` | `app/book/refund-policy/page.tsx` |

If a published page and the system disagree, treat it as a defect: fix the system or correct the page, and record it. All policy pages share one revision date, `LEGAL_UPDATED` in `app/policy-page.tsx`; update it in the same change that edits policy wording.
