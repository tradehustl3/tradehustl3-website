# Resume model benchmark

Compares AI models on seven fictional customers: entry-level and experienced HVAC, facilities maintenance, electrician, plumber, welder and maintenance supervisor. Each one goes through the real Resume Builder code (draft, fact checks, independent review, cover letter, PDF and DOCX), using an in-memory database. It never touches the live site or a real customer.

## Free estimate

```bash
npm run eval:resume
```

This uses scripted replies. It shows the expected cost and that the benchmark works. It says nothing about quality.

## Paid run

Set keys in your own terminal, never in chat or a committed file:

- `ANTHROPIC_API_KEY`
- `OPENAI_API_KEY`
- `RESUME_AI_BRIDGE_URL` and `RESUME_AI_BRIDGE_SECRET` for Gemini

```bash
npm run eval:resume -- --budget 15
```

A model without a key is skipped. `--budget` is a hard cap in dollars at list prices: every call reserves its highest possible cost before it is sent. A run stopped by the cap makes no recommendation. `--runs 2` repeats every customer, `--profile welder` runs one, and `--models` picks the models.

Results go to `outputs/resume-benchmark/`, which git ignores: a report, the scores and every finished document.

## Scoring

| Part | Points | Measured by |
| --- | --- | --- |
| Accuracy | 25 | Judges |
| No invented claims | 20 | Judges list each unsupported claim |
| Writing | 15 | Judges |
| Trade terms | 10 | Judges |
| ATS read-back | 10 | Code reads required facts back from the PDF and DOCX |
| Cover letter | 10 | Judges |
| Reliability | 10 | Share of packages completed |

Cost and time are reported beside the score. There are two judges, one from Anthropic and one from OpenAI, and neither is told who wrote the document.

Each customer also has traps: things the job posting asks for that the customer never said they had, such as NATE or a 6G weld test. A model is ruled out if one reaches a finished resume, if it completes fewer than 90% of packages, or if any completed package could not be judged. Models within 3 points count as a tie and the cheaper one wins. The suggested fallback comes from a different provider.

One run is seven packages per model, so small differences are not meaningful. Read the documents before choosing.
