# Resume model benchmark

Compares AI models on seven fictional customers: entry-level and experienced HVAC, facilities maintenance, electrician, plumber, welder and maintenance supervisor. Each one goes through the real Resume Builder code (draft, fact checks, independent review, cover letter, PDF and DOCX), using an in-memory database. It never touches the live site or a real customer.

## Free estimate

```bash
npm run eval:resume
```

This uses scripted replies. It shows the expected cost and that the benchmark works. It says nothing about quality.

## Paid run

### Where to run it

Run anything that needs a Claude key in a terminal on a computer you control. Do not add a Claude key to a Claude Code cloud environment: network secrets are refused for Anthropic's hosts, and an environment variable there can be read by everyone and every command using that environment. OpenAI alone can run in the cloud with its key saved as a network secret.

Use separate keys made for the benchmark, with a low spending limit, and delete them afterwards. Never use the production keys, and never put a key in chat or a committed file.

| Setting | Needed for |
| --- | --- |
| `ANTHROPIC_API_KEY` | Claude models and the Claude judge |
| `OPENAI_API_KEY` | OpenAI models and the OpenAI judge |
| `RESUME_AI_BRIDGE_URL`, `RESUME_AI_BRIDGE_SECRET` | Gemini |

This asks for each key without showing it or saving it to the terminal history (bash or zsh). The keys last until the terminal closes.

Easiest: `bash evals/resume-builder/run-with-keys.sh` asks for both keys (hidden, line breaks removed), checks them for free, then asks before the paid run. By hand:

```bash
printf 'Claude key: '; read -rs ANTHROPIC_API_KEY; echo; export ANTHROPIC_API_KEY
```

```bash
printf 'OpenAI key: '; read -rs OPENAI_API_KEY; echo; export OPENAI_API_KEY
```

Test the keys first. This is free and sends no resume data:

```bash
npm run eval:resume -- --check
```

### Run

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

Each customer also has traps: things the job posting asks for that the customer never said they had, such as NATE or a 6G weld test. A model is ruled out if one reaches a finished resume, if it completes fewer than 90% of packages, or if any completed package could not be judged. A run with one provider, or with only one judge, makes no recommendation. Models within 3 points count as a tie and the cheaper one wins. The suggested fallback comes from a different provider.

One run is seven packages per model, so small differences are not meaningful. Read the documents before choosing.

## Before the production model changes

A benchmark never changes the live model. That needs the owner's go-ahead after all of these hold:

- A complete run with at least two providers and both judges names the model, and someone has read its documents.
- No trap reached a finished resume, and at least 90% of packages completed.
- The average cost per completed package is $0.10 or less, or the owner accepts a higher figure.
- The code fact checks still run on every draft and pass in CI ([ADR-0004](adr/0004-fact-guard-is-code-tested-in-ci.md)). A model's score or an AI review never replaces them.
- The owner has approved the provider receiving customer data and the matching privacy wording.
