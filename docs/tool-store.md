# Tool Store (affiliate tool lists)

The tool store earns through Amazon Associates links (store ID `tradehustl3-20`).
There is no inventory and no checkout on tradehustl3.com.

## Where things live

| What | File |
| --- | --- |
| Picks, tiers, trades, link builder, launch rules | `app/tools/tool-catalog.ts` |
| /tools hub and per-trade pages | `app/tools/tool-store.tsx`, `app/tools/*/page.tsx` |
| Homepage "Gear up" card | `app/home-tool-store.tsx` (after the Resume Builder section) |
| Sitemap entries | `app/sitemap.ts` |
| Tests | `tests/tool-store-catalog.test.ts` |

## Launch gating

Nothing is public until it is ready:

- A pick without `approvedOn` is a draft and is never rendered. (Owner held the RIDGID pipe wrench, Milton gauge, and Keson wheel on 2026-12-22.)
- Approved picks publish with the original TRADE HUSTL3 silhouette image; a manufacturer photograph is shown only when cleared (`image.publicationApprovedOn` + `permissionSource`). Owner decision 2026-12-22.
- A trade list goes live when every tier (Enter, Earn, Elevate) has at least one approved pick.
- Until a list is live, its page is `noindex`, stays out of the sitemap, and the homepage card and footer link do not render.

## Adding a pick (owner approval required)

1. Find the product on Amazon and copy its ASIN (the 10 characters after `/dp/` in the URL).
2. Add an entry to `TOOL_PICKS` with `why` and `whoFor` in Zachary's own words. No prices, specs or claims he has not verified.
3. Set `approvedOn` to the date he approved it and `lastCheckedOn` to the date the listing was checked.
4. Run `npm test`. `catalogProblems()` must return no problems.

## Amazon rules this code enforces

- Every link goes through `amazonProductUrl()`, so each one carries a tracking tag.
- Links use `rel="sponsored nofollow noopener noreferrer"`.
- The disclosure is shown on every page that carries links.
- No prices and no copied Amazon product images (cards use the original TRADE HUSTL3 tool silhouettes).
- Not enforced by code: never put Amazon links in emails (Brevo) or printed material. Link to `/tools` instead.

## Per-placement tracking IDs

`AMAZON_TRACKING_IDS` maps each placement to a tag. All placements use `tradehustl3-20` for now.
After the extra IDs are created in Associates Central (Account settings → Manage tracking IDs),
change the map so Amazon's reports show which placement sells. A tag that does not exist in the account loses the sale.
