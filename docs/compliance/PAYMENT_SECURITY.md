# Payment Security

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

## What is sold here

| Product | Price | How it is paid |
|---|---|---|
| Resume Builder package | $9.99 once | Stripe Checkout, created by our server |
| Direct eBook | $9.99 once | Stripe Payment Link |

Amazon, Google Play, and tool-store purchases are completed on those sites and are outside this document.

## Card data and PCI

Card details are entered on Stripe's page. TRADE HUSTL3 never receives, stores, or logs a card number.

Stripe lists Checkout under SAQ A, its lightest self-assessment, but the merchant still has PCI duties. Each year, the owner completes the questionnaire shown in the Stripe Dashboard and saves it as evidence. **PROCESS / CONFIRM**

Never accept card details by email, phone, chat, or a form. Moving to an embedded card form changes the PCI review and needs approval first.

## Controls

| Control | Where |
|---|---|
| Webhooks need a valid Stripe signature no more than five minutes old. **CODE** | `worker/resume-builder-base.ts`, `worker/ebook-stripe.ts` |
| Access is granted only from a verified webhook, never from the return page. **CODE** | `worker/resume-builder-base.ts` |
| The paid amount, currency, product, customer, and order must match our own record. **CODE** | `worker/resume-builder-base.ts` |
| Repeated Stripe events do not grant access twice or move the purchase date. **CODE** | `worker/resume-builder-base.ts` |
| A refund that arrives before its purchase event is still applied. **CODE** | `worker/resume-builder-base.ts`, `worker/ebook-stripe.ts` |
| A full refund ends access; a partial refund does not. **CODE** | `worker/resume-builder-base.ts`, `worker/ebook-stripe.ts` |
| Checkout attempts are rate limited. **CODE** | `worker/resume-builder-base.ts` |
| Clean files need an active entitlement and are private. **CODE** | `worker/resume-builder-base.ts` |

Tests: `tests/resume-builder-backend.test.ts`, `tests/resume-refund-ledger.test.ts`, `tests/ebook-stripe-webhook.test.ts`.

## Refunds

The published refund policies decide eligibility. The owner approves each refund and issues it in Stripe, which updates our records through the webhook. Do not mark an order refunded by editing the database.

## Disputes

Disputes are handled by hand. **PROCESS**

1. Respond in Stripe before its deadline.
2. Gather the order record, delivery time, download evidence, and the policy shown at purchase. Send only what is needed.
3. Do not also refund a disputed charge.
4. Decide on access after the result, and record the decision.

## Keys

- Use restricted Stripe keys where the integration allows it. **CONFIRM**
- The two webhooks use separate signing secrets.
- Live and test keys never mix.
- If a key may be exposed, roll it in Stripe, update the Cloudflare secret, and send a test event.

## Monthly reconciliation

1. Compare Stripe payments and refunds with D1 orders.
2. Investigate any paid order without an entitlement and any entitlement without a paid order.
3. Check Stripe for failed webhook deliveries.
4. Record the totals and any differences as evidence.

## Before changing checkout

Use Stripe test mode to check: success, cancel, duplicate event, partial refund, full refund, and refund-before-purchase. Change price and product wording together on the page, Terms, refund policy, knowledge base, Stripe, and the price constants in `worker/resume-builder-base.ts`.
