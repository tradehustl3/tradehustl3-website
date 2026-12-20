# Interview Coach (`/api/resume-builder/interview/coach`)

The live AI coach behind the Interview session (spec #454, ticket #459). It takes one Interview step's answers and returns coaching plus wording Suggestions. Every Suggestion passes the Suggestion check before it is returned, so it can add no fact the Customer did not give (ADR-0002, ADR-0004).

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

**Before either flag is turned on for customers**, the privacy policy wording in #458 must be approved and published (ADR-0005).

## What it refuses

| Code | When |
|---|---|
| `consent_required` (403) | No "I'm 18 or older" and AI-notice tap. No model call happens. |
| `contact_not_accepted` (400) | Any contact field is sent. |
| `bad_session`, `bad_step`, `bad_request`, `trade_not_supported` (400) | Malformed request, a step without a Coach, or a trade outside the first slice. |
| `coach_disabled`, `ai_unavailable` (200) | The Coach is switched off, or every model failed, timed out or returned bad output. |
| `rate_limited`, `daily_cap` (429) | Per hashed IP (10 minutes, then a day), per session (40 a day), or the site-wide cap. |

Every refusal from the Coach itself answers `{ "ok": false, "coachUnavailable": true, "message": "Coach unavailable, retry." }`. Pre-written coaching is never returned (ADR-0003).

## Privacy

- Contact details are refused.
- Emails, phone, card-like and SSN-like numbers are removed before the model call.
- To-confirm items are never sent.
- Nothing is stored.
- Logs carry fixed reason codes only (`interview_coach_unavailable` with `reason` and `step`, `interview_coach_suggestions_dropped` with `count` and `step`, and the shared rate-limit events).
- The route never touches the database, so it never uses an AI correction.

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

2. Start the site with `npm run dev` and note the local address it prints.

3. In a second terminal, send one request. Replace `5173` with the port from step 2:

   ```bash
   curl -s http://localhost:5173/api/resume-builder/interview/coach -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' -d '{"consent":{"adult":true,"aiNotice":true},"sessionId":"owner-live-check-0001","step":"skills","facts":[{"kind":"trade","value":"HVAC & Refrigeration","provenance":"customer_stated"},{"kind":"experienceLevel","value":"1–2 years","provenance":"customer_stated"},{"kind":"equipment","value":"RTUs","provenance":"customer_stated"}],"answer":"I fixed stuff on rooftop units"}'
   ```

4. Expect `"ok": true`, a `coaching` sentence or three, and `suggestions` that use only your own words, such as "Repaired rooftop units". Paste the result on #459. Delete `.dev.vars` afterwards if you like.
