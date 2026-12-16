# Affiliate Compliance

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md). Working instructions for the store are in `docs/tool-store.md`.

## Program

| Program | Store ID | Standing |
|---|---|---|
| Amazon Associates | `tradehustl3-20` | Confirm current approval in Associates Central before relying on commission **CONFIRM** |

Amazon's program policies change. The version seen while preparing this document was updated April 14, 2026. Read the current one each quarter and save a dated copy.

## Rules the code enforces

| Rule | Where |
|---|---|
| Amazon links come from one function that adds the tracking tag. **CODE** | `app/tools/tool-catalog.ts` |
| Links are marked `sponsored nofollow noopener noreferrer`. **CODE** | `app/tools/tool-store.tsx` |
| Amazon's disclosure appears on store pages carrying product links. **CODE** | `app/tools/tool-store.tsx` |
| A pick without an owner approval date is not published. **CODE** | `app/tools/tool-catalog.ts` |
| Product photos need separate clearance before a trade list goes live. **CODE** | `app/tools/tool-catalog.ts` |
| Catalog problems fail the tests. **CODE** | `tests/tool-store-catalog.test.ts` |

## Rules people must follow

- **Disclose clearly and close to the link.** A footer link alone is not enough. On social media, put the disclosure in the post itself.
- Use this wording where Amazon links appear: "As an Amazon Associate, TRADE HUSTL3 LLC earns from qualifying purchases."
- Do not put Amazon links in email, PDFs, or printed material. Link to `/tools` instead.
- Do not show Amazon prices, star ratings, reviews, or "in stock" claims that we typed or copied.
- Do not copy Amazon product images or manufacturer photos without written permission.
- Do not buy through our own links or ask people to buy to support the site.
- Do not bid on Amazon's brand names in paid ads.
- Check program terms before using AI, a price feed, or a browser tool to collect Amazon data.

## Honest recommendations

- Say "I use this" only when Zachary has used that exact product.
- Commission never decides a pick. Say who it is for, and who should skip it.
- State safety limits. A tool link does not replace training, PPE, lockout/tagout, or a license.
- Do not imply that a manufacturer sponsors or endorses TRADE HUSTL3.

## Evidence for each pick

Keep the product ID, approval date, date last checked, specification source, photo source, and written photo permission. The first five belong in the catalog. Store permission emails privately and record only their date and source.

## Reviews and testimonials

- Publish only real customer feedback with permission to publish. Resume Builder reviews require a verified paid order, customer consent, and approval. **CODE** `worker/resume-builder-base.ts`
- Moderation may reject a review for a stated reason, but not simply because it is negative, and never rewrites it.
- If a reviewer received anything of value, say so next to the review.
- Keep proof and permission for testimonials that did not come through that system.

## Adding another program

Before joining Home Depot, Lowe's, or any other program: read the terms, record rules on disclosure, email, images, and coupons, get the owner's approval, add it to [VENDOR_MANAGEMENT.md](VENDOR_MANAGEMENT.md), and extend the catalog tests.

## Monthly check

Open every live link, confirm that it reaches the right product with our tag, remove discontinued or unsafe items, and update the last-checked date.
