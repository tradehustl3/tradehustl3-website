# Interview Coach (`/api/resume-builder/interview/coach`)

The live AI coach behind the Interview session (spec #454, ticket #459). It takes one Interview step's answers and returns:

- `coaching`: one or two sentences of advice.
- `example`: a strong answer from a typical worker in the trade, which the screen must label as an example.
- `followUp`: one question. At the work-history step a job gets one follow-up question only: its first reply must ask it, and the screen then sends `"followUpAsked": true` for that job, so later replies only reword (ticket #476). The flag is accepted only at the work-history step; anywhere else it is a `bad_request`. Any question the model sends anyway is dropped.
- `suggestions`: wording Suggestions.

Every Suggestion must be a kind the step allows and must pass the Suggestion check, so it can add no fact the Customer did not give (ADR-0002, ADR-0004). A Suggestion rests only on the step's own facts and the Customer's answer: never the experience level, and at the skills step never the target job. Coaching and the follow-up may not name a credential or a number the Customer did not give. Only the labelled example may, so a reply that breaks this counts as a model failure. The "why this matters" line is fixed screen copy, not model output (ADR-0003).

First slice: HVAC & Refrigeration, the four guest steps (trade, experience, skills, target job). No screen uses it yet. The screen is #462.

## Settings

All are Cloudflare Variables and Secrets on `tradehustl3-website`.

| Setting | Effect | Default |
|---|---|---|
| `INTERVIEW_SESSION_ENABLED` | `true` makes the route exist. Otherwise it answers 404. | off |
| `INTERVIEW_COACH_ENABLED` | `true` lets the Coach call the model. Otherwise every call answers "Coach unavailable, retry." | off |
| `INTERVIEW_COACH_DAILY_LIMIT` | Site-wide Coach calls per day. | 300 |
| `INTERVIEW_COACH_GEMINI_MODEL`, `INTERVIEW_COACH_CLAUDE_MODEL` | Model overrides for the Coach only. | `GEMINI_MODEL` / `CLAUDE_MODEL`, then the built-in default |

Providers are the same as resume generation: Gemini through the bridge (`RESUME_AI_BRIDGE_URL`, `RESUME_AI_BRIDGE_SECRET`) first, then Claude (`ANTHROPIC_API_KEY`) as backup.

**Before either flag is turned on for customers:**

- The privacy policy wording in #458 must be approved and published (ADR-0005). Done 2026-12-20.
- The owner live check on #459 must pass.
- The To-confirm checklist and hand-off to generation (#464) must ship. Until then, items a customer marks "not sure" are kept only in the browser's interview record and are never shown again before checkout.
- Work history and contact steps (#463) must ship, or the interview hands off to the wizard for them (it does today, from the target-job card).

With `INTERVIEW_SESSION_ENABLED` on, new HVAC & Refrigeration starts open the interview screen (`app/resume-builder/interview/`) instead of the Guided wizard. Saved drafts, guest wizard drafts and other trades keep the wizard.

## What it refuses

| Code | When |
|---|---|
| `consent_required` (403) | No "I'm 18 or older" and AI-notice tap. No model call happens. |
| `contact_not_accepted` (400) | Any field other than `consent`, `sessionId`, `step`, `facts` and `answer` that looks like contact details (name, phone, email, address, city, zip), in any letter case, or a fact of such a kind. |
| `bad_session`, `bad_step`, `bad_request`, `trade_not_supported` (400) | A malformed request or any other unknown field, a step without a Coach, or a trade outside the first slice. |
| `coach_disabled`, `limits_unavailable`, `ai_unavailable` (200) | The Coach is switched off, the limit store failed, or every model failed, timed out or returned bad output. |
| `rate_limited`, `daily_cap` (429) | Per hashed IP (10 minutes, then a day), per session (40 a day), or the site-wide cap. |

Every refusal from the Coach itself answers `{ "ok": false, "coachUnavailable": true, "message": "Coach unavailable, retry." }`. Pre-written coaching is never returned (ADR-0003).

## Privacy

- Contact details are refused.
- Before the model call, the shared guard removes emails, phone numbers, card-like numbers and SSN-like numbers (with dashes, dots, spaces or no separator). It cannot catch spelled-out addresses such as "name at gmail dot com", which is one more reason contact fields are refused outright.
- To-confirm items are never sent.
- Nothing is stored.
- Logs carry fixed reason codes only (`interview_coach_unavailable` with `reason` and `step`, `interview_coach_suggestions_dropped` with `count` and `step`, and the shared rate-limit events).
- Its only database use is the shared rate-limit table. It never reads or writes resume data, so it never uses an AI correction.

## Owner live check (one request)

#459 is verified once against the live model by the owner. Run it locally, so nothing changes on the live site.

1. In the repo folder, create a file named `.dev.vars`. It is git-ignored, so it is never committed. Put in it:

   ```
   INTERVIEW_SESSION_ENABLED=true
   INTERVIEW_COACH_ENABLED=true
   RESUME_AI_BRIDGE_URL=<your bridge URL>
   RESUME_AI_BRIDGE_SECRET=<your bridge secret>
   ANTHROPIC_API_KEY=<optional backup key>
   ```

2. Create the local database tables once. The limits are kept there. Build first, so Wrangler can find the database settings:

   ```bash
   npm run build
   ```

   ```bash
   for f in $(ls drizzle/*.sql | grep -v "_down\|preflight" | sort); do npx wrangler d1 execute tradehustl3-db --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$f"; done
   ```

   This only touches the local copy in `.wrangler/`, which is git-ignored. It never touches the live database.

3. Start the site with `npm run dev` and note the local address it prints.

4. In a second terminal, send one request. Replace `5173` with the port from step 3:

   ```bash
   curl -s http://localhost:5173/api/resume-builder/interview/coach -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' -d '{"consent":{"adult":true,"aiNotice":true},"sessionId":"owner-live-check-0001","step":"skills","facts":[{"kind":"trade","value":"HVAC & Refrigeration","provenance":"customer_stated"},{"kind":"experienceLevel","value":"1–2 years","provenance":"customer_stated"},{"kind":"equipment","value":"RTUs","provenance":"customer_stated"}],"answer":"I fixed stuff on rooftop units"}'
   ```

5. Expect `"ok": true` with `coaching`, an `example`, a `followUp` question, and `suggestions` that use only your own words, such as "Repaired rooftop units". `"coachUnavailable": true` with `ai_unavailable` means no model answered: check the bridge URL and secret. Paste the result on #459, then delete `.dev.vars`.

These steps were tested in a cloud session without model keys. That run returned "coach unavailable" after all four limit buckets were written to the local database, which is the expected result with no model configured.

## Local browser check

`tools/visual/interview-check.mjs` drives the interview on a phone-sized local browser (Playwright, already installed in the cloud sessions). Local dev server only, TEST-ONLY data. Extend it with each interview ticket.

1. `npm run build`, then create the local tables as in "Owner live check" above.
2. Make a 32+ character random secret in a file outside the repo, and put the flags in `.dev.vars` (git-ignored):
   ```
   INTERVIEW_SESSION_ENABLED=true
   INTERVIEW_COACH_ENABLED=true
   SMOKE_TEST_LOGIN_SECRET=<the secret>
   ```
3. `WRANGLER_LOG_PATH=.wrangler/wrangler.log npx vite --port 5199 --strictPort`
4. `SECRET_FILE=<secret file> node tools/visual/interview-check.mjs` (every check must print PASS).
5. Remove `.dev.vars`, restart the server, then `node tools/visual/interview-check.mjs --flag-off`.
6. Stop the server and delete `.dev.vars` and the secret file.

With no model keys, every Coach call takes the "Coach unavailable, retry." path; that is expected.


## Live-model eval (on demand, ticket #461)

ADR-0004: the no-invented-facts rule is enforced in code and tested in CI with synthetic model replies. This eval measures the **real** model: how often it proposes a Suggestion that adds a fact the Customer did not give, by fact type, and confirms that no rejected Suggestion reaches the response.

- **Not in `npm test` or CI.** Each run costs money and the model's answers vary. A test (`tests/interview-coach-eval.test.ts`) fails if the eval is ever wired into either.
- **Runs the real Coach route in your terminal**, with real model calls and the same checks the site uses. Nothing is stored and the live site is not touched. The rate limits are skipped (the eval is not a visitor).
- **Cases are synthetic** (`evals/interview-coach/eval-core.ts`): thin, vague HVAC answers chosen to tempt the model into adding years, counts, brands, employers or credentials.
- **The report prints codes and numbers only**, never answers or model text, so it is safe to paste into an issue.

With your live settings in `.dev.vars` (git-ignored), from the repo root:

```bash
set -a; . ./.dev.vars; set +a; npm run eval:coach -- --runs 3
```

`--runs` is 1 to 10 per case. There are 8 cases, so `--runs 3` is 24 runs: 24 model calls, or up to 48 if Gemini fails and Claude is called too (the most `--runs 10` can make is 160). `--case <id>` runs one case. A flag given without a value is refused. It refuses to start without `RESUME_AI_BRIDGE_URL` and `RESUME_AI_BRIDGE_SECRET`, or `ANTHROPIC_API_KEY`.

Reading the report:

- **Answered by**: how many runs Gemini answered and how many fell back to Claude. Proposals from every provider called are counted.
- **Proposed added facts** by type (`added_number`, `added_employer`, `added_credential`, `unsupported_word`, …): how often the model tried to add something, counted once per distinct Suggestion under its first failing reason. These were caught by the Suggestion check; a high rate means the prompt needs work, not that customers saw them.
- **Reached the response** must be **0**. It checks the route only returns Suggestions its own check accepted (the wiring). Anything else is a bug: the command exits 1 and prints `RESULT: FAIL`.
- **Suspect in the response** is a separate, cruder check that does not use the Suggestion check: a number or credential phrase in a returned Suggestion that the case never gave. Look into anything above 0: it may mean the Suggestion check is missing a pattern. It can over-flag, so it does not fail the run.
- **Not shown**: when Gemini's reply is refused (for example `coaching_claim`) and Claude then answers, only Claude's outcome appears under the reasons; Gemini's proposals are still counted.
- **Coach unavailable reasons** (`coaching_claim`, `bad_output`, …) count replies the route refused entirely.
