# SEO and AEO Standards

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md). SEO is being found in search. AEO (answer engine optimization) is being quoted correctly by AI assistants.

## Truth first

- Every fact about pay, licensing, certification, or job demand names its source and date. Prefer the official issuer, BLS, or the state board.
- Structured data may state only what a visitor can see on the page.
- Never publish invented ratings, reviews, salaries, partnerships, or credentials.
- No hiring, pay, or ATS guarantees.
- License rules differ by state. Say which state a rule covers.

## Every indexable page

| Requirement | Check |
|---|---|
| One branded title and one description of 160 characters or fewer | `tests/search-discovery-rendered.test.mjs`, `tests/search-titles-rendered.test.mjs` |
| Correct canonical URL on `https://tradehustl3.com` | `tests/search-discovery-rendered.test.mjs` |
| One clear `h1` that matches what people search for | Review |
| A direct answer near the top, before the sales message | Review |
| Working internal links | `tests/internal-links-rendered.test.mjs` |
| Share preview image and text | `tests/share-previews-rendered.test.mjs` |
| Content that covers only its own topic. A trade page is about that trade | Review |

Missing pages must return a real 404 with `noindex`.

## Sitemap and crawling

- `app/sitemap.ts` lists public pages. `app/sitemap-lastmod.json` holds dates that change only when the page text changes. **CODE** `tests/sitemap-lastmod.test.mjs`
- After changing page text, run `npm run sitemap:refresh`. Never type dates by hand.
- `app/robots.ts` allows all crawlers, including AI crawlers. Blocking one is an owner decision.
- `robots.txt` is not security. Private pages need sign-in.
- Draft tool lists stay `noindex` and out of the sitemap until approved ([AFFILIATE_COMPLIANCE.md](AFFILIATE_COMPLIANCE.md)).

## AI answers

| Asset | Rule |
|---|---|
| `app/help/knowledge-base.ts` | The single source for common answers. Each entry restates a page on the site. |
| `public/llms.txt` | Generated from the knowledge base with `npm run llms:generate`; never edited by hand. **CODE** `tests/help-knowledge-base.test.ts` |
| FAQ structured data | Must match the visible questions and answers |
| Price, refund, and age answers | Must match the Terms and refund pages |

When a price, policy, or product changes, update the page, the knowledge base, and `llms.txt` in the same pull request.

## URLs

Public URLs are permanent by default. Moving one needs a permanent redirect, updated internal links, and an updated sitemap. See [DEPRECATION_POLICY.md](DEPRECATION_POLICY.md).

## Brand

Write **TRADE HUSTL3** exactly. Do not alter the published book title to match.

## Monthly check

1. Google Search Console: indexing errors, manual actions, and queries.
2. Ask two or three AI assistants what TRADE HUSTL3 is and what the Resume Builder costs. Correct our source pages if the answer is wrong.
3. Confirm dated facts are still current.
4. Test three top pages on a phone for speed and layout.

Compare analytics periods only after reading `docs/analytics-changes.md`; some event meanings have changed.
