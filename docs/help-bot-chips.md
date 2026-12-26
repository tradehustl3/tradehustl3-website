# HUSTL3 BOT chips: set, tracking and review rule

The floating HUSTL3 BOT (`app/help/help-bot.tsx`) opens with a set of chips.
Each chip opens an approved answer from `app/help/knowledge-base.ts`. The bot
never generates text.

## Chip set v1 (`HELP_CHIP_SET_VERSION = "v1"`)

| Position | `help_chip_id` | Label | Answer entry |
|---|---|---|---|
| 1 | `build_resume` | Build my resume | `what-is-resume-builder` |
| 2 | `price` | What does $9.99 get me? (price from `RESUME_BUILDER_PRICE`) | `resume-what-you-get` |
| 3 | `trust` | Will it invent experience? | `resume-no-made-up-facts` |
| 4 | `book_vs_builder` | Book or builder: which do I need? | `book-or-builder` |
| 5 | `new_start` | I'm new. Where do I start? | `new-to-the-trades` |
| 6 | `order_help` | Help with an order | `contact-support` |

Retired from the previous set: "Read the free book sample" and "Book formats and
prices" (both covered by `book-or-builder`), and "I'm a school or program"
(`/educators` has its own page). Their answers can still be reached by typing.

## Events

All events are GA4 `help_bot` events. No event carries typed text, email
addresses or query strings.

| `help_action` | Fires when | Parameters |
|---|---|---|
| `open` | the panel opens (`help_topic` = `launcher` or `homepage`) | `help_chip_set` |
| `chip_tap` | a chip is tapped | `help_topic` (answer id), `help_chip_id`, `help_chip_position` (1–6), `help_chip` (chip tapped before this one, or `none`), `help_chip_set` |
| `typed_match` / `no_match` | the visitor types a question | `help_topic`, `help_chip` (last chip tapped, or `none`), `help_chip_set` |
| `small_talk` | the visitor types a greeting or small talk ("hey", "thanks") | `help_topic` (intent), `help_chip`, `help_chip_set` |
| `related_pick` | a "Related" answer is tapped | `help_topic`, `help_chip`, `help_chip_set` |
| `link_click` | a link inside an answer is clicked | `help_topic` = destination path (`/resume-builder/start`), `mailto` or `external`; `help_chip`; `help_chip_set` |
| `close` | the panel is closed with the close button, the launcher or Escape | `help_chip`, `help_chip_set` |

`help_chip` resets to `none` each time the panel opens.

GA4 setup: register `help_chip_id`, `help_chip_position`, `help_chip` and
`help_chip_set` as event-scoped custom dimensions. Until they are registered,
they are collected but can't be used in standard reports.

## Metrics per chip

- **Tap rate** = `chip_tap` events with that `help_chip_id` ÷ `open` events. Count unique sessions where you can.
- **Click-through** = `link_click` events with `help_chip` = that chip ÷ taps of that chip.
- **Kept going** = `typed_match` + `no_match` + `related_pick` + later `chip_tap` events with `help_chip` = that chip ÷ taps of that chip.
- **Money door** = `link_click` with `help_topic` = `/resume-builder/start`, split by `help_chip`.

## Review rule (after about 100 `open` events on `help_chip_set` = `v1`)

1. Replace any chip with 0 taps.
2. Flag a chip under 3% tap rate as a candidate. Confirm at 300 opens before swapping; 100 opens finds dead chips but is too noisy to rank the rest.
3. Good tap rate but low click-through or low "kept going" means the answer needs work, not the chip.
4. Chips 1–2 get taps for being first. Compare chips 5–6 with each other.
5. Look at `no_match` volume and which answers typed questions open to find replacement candidates.
6. Any swap: new chip `id`, bump `HELP_CHIP_SET_VERSION`, update the test in `tests/help-knowledge-base.test.ts`, add a row to `docs/analytics-changes.md`.
