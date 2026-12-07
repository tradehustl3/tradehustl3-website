# TRADE HUSTL3 store

The `/shop` route brings together the existing book purchase paths, the free
Resume Builder entry, and seven physical tool collections organized by trade
or use. Books and the teaching companion stay first in the unfiltered catalog.
The home navigation and public footers link to the store; the mobile header
keeps Book, Shop, and Resume Builder visible and puts the discovery links in
an accessible native More menu.

## Purchase model

- The paperback and printed teaching companion use their existing Amazon links.
- The direct PDF uses the existing Stripe Payment Link and fulfillment path.
- Resume Builder still starts with its free preview and existing unlock flow.
- Physical tools open verified Home Depot collection pages. Customers select
  individual products and check out with that retailer. TRADE HUSTL3 does not
  charge for, stock, or ship these tool orders.
- There is no combined cart, fabricated inventory, or stored retailer pricing.

The store adds no new payment handlers, customer tables, subscriptions, or
changes to book/resume fulfillment. Outbound store clicks use the existing
consent-aware CTA analytics. A retailer click is not recorded as a paid order.

## Maintaining the catalog

`app/shop/catalog.ts` holds the store items, search terms, and destinations.
Book identifiers, prices, and purchase links come from `app/book/editions.ts`.
Tool collection URLs and descriptions were checked against the retailer's
public pages on December 7, 2026. Recheck them when updating the catalog.

No affiliate account or commission tracking is configured. After the owner is
approved for a retailer's affiliate program, replace only the relevant tool
destination with its approved tracking link and set `affiliate: true`. That
enables an adjacent commission disclosure and `rel="sponsored"` automatically.
The current links are ordinary retailer links.

The catalog is a useful future data source for a sales assistant. This change
does not claim to install an AI assistant or enable outbound follow-up.
