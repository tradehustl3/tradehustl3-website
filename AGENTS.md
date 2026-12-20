# TRADE HUSTL3 website

Read [README.md](README.md) for the stack, commands and deployment, [CODING_STANDARDS.md](CODING_STANDARDS.md) for how code is written, and [docs/agents/git.md](docs/agents/git.md) for branches, pull requests and merging. Run `npm run lint`, `npm run typecheck` and `npm test` before calling work done.

## Resume Builder rules

- Never invent resume facts: employers, job titles, dates, certifications, licenses, tools, duties, metrics or education. Every one comes from the customer, in their words or confirmed by them. See `GLOSSARY.md` and `docs/adr/`.
- Career track and template are separate. Changing the template never uses an AI correction.
- Keep PDF and DOCX output matching, keep every template readable by ATS software, and keep legacy resumes rendering.
- Do not change Stripe checkout or the $9.99 unlock without an approved spec.
- No personal information in logs.
- No merge or deploy without the owner's explicit go-ahead.

## Agent skills

The workflow follows Matt Pocock's skills, kept in `knowledge/aihero/`. Start at [knowledge/aihero/INDEX.md](knowledge/aihero/INDEX.md).

### Issue tracker

GitHub Issues on `tradehustl3/tradehustl3-website`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
