# Career platform

TRADE HUSTL3 is growing from a book, resume, and resource site into a
skilled-trades career platform. Every page serves one stage of one career path:

| Brand word | Stage | Question |
| --- | --- | --- |
| ENTER | 1. Awareness | What are the trades, and is one right for me? |
| ENTER | 2. Exploration | Which lane fits me? |
| EARN | 3. Training & credentials | How do I get qualified? |
| EARN | 4. Job readiness | How do I prove I'm ready? |
| ELEVATE | 5. Employment | Where do I work, and how do I get in? |
| ELEVATE | 6. Advancement & ownership | How do I lead, earn more, or start my own shop? |

The stages live in `app/start-here/journeys.ts` (`CAREER_STAGES`).

## Phase 1: connect what exists

| Piece | Route | Source of truth |
| --- | --- | --- |
| Start Here index | `/start-here` | `app/start-here/page.tsx` |
| One hub per homepage path-selector choice | `/start-here/{in-school,new-to-the-trades,already-in-the-field,ready-to-lead,changing-careers}` | `JOURNEYS` in `app/start-here/journeys.ts` (labels and headlines come from `app/home-hub-stages-data.ts`) |
| Lane finder (no account) | `/start-here/lane-finder` | `app/start-here/lane-finder-data.ts` |
| Pathway maps | `/pathways/hvac-refrigeration`, `/pathways/facilities-maintenance` | `app/pathways/pathway-data.ts` |
| Educator page and curriculum map | `/educators` | `app/educators/curriculum-map.ts`, chapters in `app/book/chapters.ts` |
| Journey analytics | GA4 / Meta | `trackJourneyEvent` in `app/meta-pixel.ts`; see `docs/analytics-changes.md` (2026-12-11) |

### Rules the tests enforce

- Hub steps, pathway links, and curriculum links go only to live pages or to the
  official finders already cited on the site (Apprenticeship Job Finder,
  CareerOneStop License Finder).
- Pathway facts restate the BLS Occupational Outlook Handbook and carry the
  source and a check date (`PATHWAY_CHECKED_ON`). Credentials come from the
  Credential Library and must be mapped to the trade. Unsourced guidance is
  labeled "TRADE HUSTL3 advice". Entry routes the source doesn't name (military,
  Job Corps) stay out until a source is added.
- Pay is the BLS national median with its period. No promises of pay, jobs, or
  placement anywhere.
- Each hub offers the book and the Resume Builder at most once, after the free
  steps. Resume Builder price, checkout, and templates are untouched.
- Lane finder answers stay in the URL (`?a=`) and the visitor's browser
  (`localStorage`, key `tradehustl3_lane_finder_v1`). The quiz works without
  JavaScript as a GET form; with JavaScript it shows one question per screen and
  resumes after a closed tab.
- Curriculum-map learning objectives are the book's own "What You Will Learn"
  lists. They stay empty until supplied from the final interior.

### Adding a pathway map

1. Read the trade's BLS "How to Become One" and "Pay" sections.
2. Add a definition to `DEFINITIONS` in `app/pathways/pathway-data.ts`; credentials
   must already be mapped to the trade in the Credential Library.
3. Add `app/pathways/<slug>/page.tsx` (three lines, like the existing two).
4. Run the tests, then `npm run sitemap:refresh` and `npm run llms:generate` if
   help entries changed.

## Open decisions for the founder

- Name of this section. "Start Here" is the working name; it matches the
  homepage band's existing `#start-here` anchor. Renaming the label is a text
  change; renaming the `/start-here` route should happen before launch.
- Lane finder questions and weights are a draft for review.
- Learning objectives per chapter, from the book.
- Whether learners under 18 can make accounts (Phase 2), and the educator
  portal's pricing (Phase 3).
