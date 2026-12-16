# AI Governance

Status: DRAFT for owner approval. Labels are defined in [COMPLIANCE.md](COMPLIANCE.md).

## The rule

**A generated resume may contain only facts the customer supplied.** Never invent employers, titles, dates, licenses, certifications, tools, duties, results, numbers, or education. A resume that reads better but is not true is a failed resume.

## Where AI is used

| Use | Model path | Customer sees |
|---|---|---|
| Read an uploaded resume into the intake | Gemini through our Cloud Run bridge | Pre-filled fields to check |
| Write the resume and corrections | Same | Preview before payment |
| Write the cover letter | Same | Preview |
| Rollback provider | Anthropic, only when switched on | Same screens |

Configuration: `RESUME_AI_PROVIDER`, `GEMINI_MODEL`, `CLAUDE_MODEL`. Bridge code: `services/resume-ai-bridge/app.mjs`.

AI assistants also help write code, social posts, and reports. Their work follows [GOVERNANCE.md](GOVERNANCE.md): they prepare, the owner approves.

## Accuracy safeguards

| Safeguard | Where |
|---|---|
| Numbers must appear in the customer's own information. **CODE** | `worker/resume-builder-base.ts` |
| Years of experience and people-leadership claims need support. A target job is not evidence. **CODE** | `worker/resume-experience-claims.ts` |
| Employers, titles, dates, credentials, and education read from an upload must appear in the source text. **CODE** | `worker/resume-extraction-grounding.ts` |
| Missed work history is detected and repaired from the source. **CODE** | `worker/resume-extraction-coverage.ts` |
| A final quality gate checks critical facts. Its structure repair removes or moves content; it does not write new claims. **CODE** | `worker/resume-quality-hard-gate.ts` |
| Output must match a fixed structure. **CODE** | `services/resume-ai-bridge/app.mjs` |
| The customer reviews and corrects before using it. **PROCESS** | Terms, AI disclosure |

These lower risk. They do not prove that every sentence is right, so never advertise "guaranteed accurate" or "guaranteed ATS approval".

## Fairness to the customer

- The preview comes before payment. **CODE**
- A failed attempt does not use a correction. **CODE** `worker/resume-builder-base.ts`
- Changing the look does not use a correction. **CODE** `worker/resume-customization.ts`
- AI use is disclosed at `/resume-builder/ai-disclosure`, and the intake asks for agreement to it.

## Cost and abuse limits

| Limit | Value | Where |
|---|---|---|
| All AI attempts | 250 per day by default (`RESUME_AI_DAILY_ATTEMPT_LIMIT`) | `worker/resume-builder-base.ts` |
| Per customer | 10 per day; 3 before paying | `worker/resume-builder-base.ts` |
| Per IP address | 20 per day; 6 before paying | `worker/resume-builder-base.ts` |
| Output length | 8,000 tokens per response | `services/resume-ai-bridge/app.mjs` |

## Data sent to AI providers

Send only what the task needs: intake, extracted resume text, existing draft, target job posting, and correction notes. Never send payment details, sign-in tokens, or another customer's data.

Confirm in each provider's current terms that our API traffic is not used to train their models, and save the dated terms as evidence. **CONFIRM**

## Changing a model, prompt, or check

1. State why in the pull request.
2. Run the resume tests, including `tests/resume-experience-claims.test.ts`, `tests/resume-quality-hard-gate.test.ts`, and `tests/resume-generation-dual-source.test.ts`.
3. Compare old and new output on fictional samples from several trades, including an entry-level worker, a long work history, and a messy upload.
4. Check every claim against its source. One invented fact blocks the change.
5. Confirm PDF and DOCX still match.
6. Get the owner's approval and keep a rollback path.
7. Update the AI disclosure if the provider or the data sent changes.

Never use real customer resumes as test samples without their written permission.

## If a resume contains a false claim

Treat it as at least a Severity 2 incident ([INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md)). Correct the customer's resume without charging a correction, find out whether others are affected, and add a test that would have caught it.

## The site assistant

The help assistant answers from the approved knowledge base in `app/help/knowledge-base.ts`. It must not give legal, licensing, safety-critical, or hiring guarantees. Adding a generative model to it needs a review under this document first.
