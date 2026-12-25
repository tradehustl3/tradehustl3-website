# HUSTL3 BOT conversational chat

The floating HUSTL3 BOT can answer in conversation through `POST /api/help-chat`.
It is **off by default**. While off, the bot behaves exactly as before: chips and
typed questions show approved answers from `app/help/knowledge-base.ts`.

## How it works

| Piece | File |
|---|---|
| Route, input limits, scrubbing, rate limits, model calls, reply guard | `worker/help-chat.ts` |
| System prompt, built from the site's own source files | `worker/help-chat-prompt.ts` |
| Link rules shared by the route and the panel | `app/help/help-chat-links.ts` |
| Browser calls (switch check, send) | `app/help/help-chat-client.ts` |
| Panel | `app/help/help-bot.tsx` |
| Greetings and small talk | `app/help/help-small-talk.ts` |
| Tests | `tests/help-chat.test.ts`, `tests/help-small-talk.test.ts` |

- When the panel opens it asks `GET /api/help-chat` whether chat is on. The AI notice
  shows, and messages go to the model, only after the answer is yes.
- A visitor always gets an answer. If chat is off, rate-limited, over the daily cap,
  the model fails or times out (15 s), or a reply breaks a guard rule, the panel
  shows the approved FAQ answer for that chip or question instead.
- The bot has its own model settings, separate from the Resume Builder, because it
  covers the whole site (book, tools, Resume Builder, accounts, orders):
  - Claude first (`ANTHROPIC_API_KEY`), Gemini through the AI bridge as backup.
    `HELP_BOT_AI_PROVIDER=gemini` flips the order. A provider without its key or
    bridge settings is skipped. `RESUME_AI_PROVIDER` has no effect on the bot.
  - Model: `HELP_BOT_CLAUDE_MODEL` / `HELP_BOT_GEMINI_MODEL`, otherwise the shared
    `CLAUDE_MODEL` / `GEMINI_MODEL`, otherwise the code defaults.
  - The AI bridge needs a response schema and always returns JSON, so the Gemini call
    asks for `{"reply": "..."}` and only the reply text goes on to the guard. Anything
    else counts as a failure (`gemini_bad_output`) and the next provider is tried.
  - The bridge serves only its own `GEMINI_MODEL`. Setting `HELP_BOT_GEMINI_MODEL` to a
    different model makes every Gemini call fail.
  - The Claude system prompt is sent with prompt caching, so the repeated prompt
    costs less after the first message in a few minutes.
- The prompt includes a guide to every public page (built from the same list as the
  sitemap, plus the Start Here, career path, credential guide and trade page data)
  and every approved /help answer (`knowledge-base.ts`), so the bot can walk people
  through the whole site: the book, tools, Resume Builder, free guides, credentials,
  accounts and orders. A new page added to the sitemap shows up in the bot without
  editing the prompt; a test fails if any sitemap page is missing.
- Greetings and small talk ("hey", "what's up", "thanks", "are you a bot?", and the
  Spanish basics) are answered in the browser by `app/help/help-small-talk.ts`, chat
  on or off, without a model call. A message that also asks something ("hey, how
  much is the book?") goes to the normal answer.
- Prices, the 14 trade lanes, chip labels, the support email and whether the tool
  store is live are read from `editions.ts`, `site.ts`, `trade-content.ts`,
  `knowledge-base.ts` and `tool-catalog.ts`. Change those, not the prompt.

## Reply guard (every reply, before a visitor sees it)

A reply is dropped (and the FAQ answer shown) when it has:

- a dollar amount that isn't one of the site's real prices, or any monthly or yearly billing claim
- a wage or salary figure (`57,000`, `60k`, `/hr`)
- a link to any site but tradehustl3.com pages, bls.gov or careeronestop.org, or a tradehustl3.com page that isn't on the allowed list
- an email other than the support or partnerships address, or a long number (phone, order or card)
- banned phrases (including unsure wording like "I don't have an answer"), prompt text, more than 160 words, or anything the visitor typed that looks like an order or account number

## Privacy

- Nothing typed is stored or logged. The conversation lives in the browser and is
  sent with each message (last 12 turns, 400 characters a message).
- Emails, phone numbers, and card-like and SSN-like numbers are replaced with
  `[removed]` before anything reaches the model.
- Logs carry fixed reason codes only (`help_chat_fallback` with `reason`, plus
  `help_chat_rate_limited` and `help_chat_daily_cap`). Rate-limit buckets use a
  SHA-256 hash of the IP.
- Analytics events carry no typed text (see below).

## Cost controls

| Control | Default | Setting |
|---|---|---|
| Per visitor | 15 messages per 10 minutes, 60 a day | `HELP_CHAT_LIMITS` |
| Whole site | 400 model replies a day | `HELP_BOT_DAILY_LIMIT` |
| Reply length | 700 output tokens (Gemini), 400 (Claude) | `worker/help-chat.ts` |

Over a limit, visitors get the FAQ answers. The daily cap resets every 24 hours (fixed window).

## Before turning it on

1. **Privacy policy and AI disclosure.** `/privacy` (sections 2 to 5) and
   `/resume-builder/ai-disclosure#hustl3-bot-chat` describe the chat, worded "when
   chat is available" so they are accurate with the switch on or off. If the
   provider order, what is sent, or what is stored changes, update both first.
2. **Spend.** Set `HELP_BOT_DAILY_LIMIT` to a number you're comfortable paying for.
3. **GA4.** The new actions below use the existing `help_bot` event and dimensions.

## Turning it on and off

In Cloudflare: Workers & Pages, then `tradehustl3-website`, then Settings, then
Variables and Secrets. Set `HELP_BOT_AI_ENABLED` to `true` (plain text) and deploy.
To turn it off, delete the variable or set it to `false`. No code change is needed either way.

After turning it on, tap all six chips on a phone, ask one typed question, and
confirm `ai_reply` events in GA4 DebugView. Read the replies against
`tests/help-chat.test.ts` and the front-desk test cases.

## Events

All are `help_bot` events (see `docs/help-bot-chips.md` for the rest):

| `help_action` | When | `help_topic` |
|---|---|---|
| `ai_reply` | the model answered | the chip id, or `typed` |
| `ai_fallback` | the FAQ answer was shown instead | the reason: `ai_disabled`, `rate_limited`, `daily_cap`, `ai_unavailable`, `network`, `unavailable` |
