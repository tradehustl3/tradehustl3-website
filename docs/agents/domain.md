# Domain docs

How agents use this repo's domain documentation. Layout: **single-context**.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root.
- **`docs/adr/`**: read the ADRs that touch the area you are about to work in.

If a file is missing, carry on without it. `/domain-modeling` (reached through `/grill-with-docs`) creates them when a term or decision is settled.

## Use the glossary's vocabulary

When your output names a domain concept (an issue title, a test name, a variable, UI copy for staff), use the term as `GLOSSARY.md` defines it. Do not use the words it lists under _Avoid_.

If the concept you need is not in the glossary, either you are inventing language the project does not use (reconsider) or there is a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your work contradicts an existing ADR, say so explicitly rather than overriding it silently:

> _Contradicts ADR-0002 (the model only suggests), but worth reopening because…_
