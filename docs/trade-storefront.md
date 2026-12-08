# TRADE HUSTL3 store and tool guides

The `/shop` route brings together the book, Teacher’s Guide, digital book,
Resume Builder, and seven tool-planning guides. Books and the teaching
companion stay first in the unfiltered catalog. The existing homepage book
hero and free sample remain in place.

## Purchase model

- Paperback and Teacher’s Guide use their existing Amazon destinations.
- The PDF uses its existing Stripe Payment Link and fulfillment path.
- Resume Builder starts with its free preview and existing unlock flow.
- Tool cards link to `/tools` section anchors. No unpaid retailer category
  links, tool checkouts, tool inventory, prices, or shipping claims are added.
- The three kit stages are planning checklists, not purchasable bundles.

## Public pages and discovery

`/tools` has original starter-kit guidance and checklists for HVAC, electrical,
plumbing, welding, construction, facilities maintenance, and safety gear.
`/affiliate-disclosure` explains commissions, future link labels, sponsorships,
retailer fulfillment and tracking, and the distinction between third-party
affiliate income and sales of TRADE HUSTL3’s own products.

Both pages are in the sitemap and linked in public footers. Tools also appears
in desktop navigation and the phone’s More menu. Book, Shop, and Resume Builder
remain visible in the phone header. Store and tools headers link to each other.

## Editorial data and future affiliate setup

`app/tools/catalog.ts` holds guide text and anchors. The store maps this same
data into internal guide cards. `app/shop/catalog.ts` holds the existing paid
book and career offerings. Book links and prices use `app/book/editions.ts`.

No affiliate program enrollment, tracking ID, retailer sponsorship, or tool
commission is assumed. Before introducing tool shopping links:

1. Obtain actual program approval and its approved tracking destinations.
2. Check the program’s product-content, trademark, and required wording rules.
3. Add a clear commission explanation beside each monetized recommendation and
   set `affiliate: true` for any applicable external store cards. Existing store
   rendering adds the adjacent commission notice and `rel="sponsored"`.
4. Update the Tools page’s link-status notice and the disclosure’s current-status
   section together so neither describes an obsolete pre-launch state.
5. Check the links and attribution before treating tool clicks as revenue.

This change adds no new payment handlers, customer tables, tracking cookies,
subscriptions, or changes to book/resume fulfillment. Existing consent-aware
CTA analytics continues to distinguish clicks from paid orders.

## Review before merging

The visual snapshot workflow includes `/shop`, `/tools`, and
`/affiliate-disclosure` at desktop and phone sizes, alongside existing pages.
This remains a draft PR for the owner’s requested review before merging.

Disclosure reference: FTC Endorsement Guides FAQ, affiliate/network marketing
section, and Disclosures 101, checked December 7, 2026. Safety resource:
https://www.osha.gov/hand-power-tools. There are no invented product reviews,
ratings, bestseller claims, or statements of hands-on product testing.
