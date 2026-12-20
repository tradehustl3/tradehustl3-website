# AI Hero skills: index

The engineering workflow for this repo follows Matt Pocock's skills. This folder is where agents read them.

## What is here

`skills/` holds copies of the skills we use, unchanged, from [mattpocock/skills](https://github.com/mattpocock/skills) at commit `6634aff`. They are MIT-licensed; the notice is in [LICENSE](./LICENSE). To update them, copy the same folders again from a newer commit and change the commit above.

They are reference files, not installed commands. When a step below says "run `/grilling`", read that skill's `SKILL.md` and follow it.

The aihero.dev articles are not copied here, because this repo is public and the articles are not under the MIT license. Links to the ones that matter are below. A full copy of the site, taken 2026-12-20, is kept in the private `tradehustl3/th3-catalog` repo under `knowledge/aihero/` (on branch `knowledge/aihero-site-copy` until that is merged).

## How we build Resume Builder features

| Step | Skill | What it does here |
| --- | --- | --- |
| Once per repo | [setup-matt-pocock-skills](./skills/setup-matt-pocock-skills/SKILL.md) | Done. The output is in `docs/agents/` and the `## Agent skills` block in `AGENTS.md`. |
| 1. Design | [grill-with-docs](./skills/grill-with-docs/SKILL.md) = [grilling](./skills/grilling/SKILL.md) + [domain-modeling](./skills/domain-modeling/SKILL.md) | Interviews the owner in rounds until the design is agreed; records terms in `GLOSSARY.md` and decisions in `docs/adr/`. |
| 1a. Questions talk can't settle | [prototype](./skills/prototype/SKILL.md) | Throwaway code to answer "does this feel right?". Kept on a branch, never merged. |
| 2. Spec | [to-spec](./skills/to-spec/SKILL.md) | Writes the agreed design up as a GitHub issue. |
| 3. Tickets | [to-tickets](./skills/to-tickets/SKILL.md) | Splits the spec into small end-to-end (tracer-bullet) tickets with blocking links. |
| 4. Build | [implement](./skills/implement/SKILL.md) using [tdd](./skills/tdd/SKILL.md) | Test first, at seams agreed up front. |
| 5. Review | [code-review](./skills/code-review/SKILL.md) | Checks the diff against the spec and our written standards. |
| 6. After each session | [retro](./skills/retro/SKILL.md) | Suggests changes to docs, checks and tooling so the next session goes better. |

Supporting skills that the ones above call: [codebase-design](./skills/codebase-design/SKILL.md) (used by `tdd`) and [writing-for-agents](./skills/writing-for-agents/SKILL.md) (used by `retro`). [teach](./skills/teach/SKILL.md) is here as the model for how the interview session coaches customers; we do not run it on this repo.

## Readings on aihero.dev

Skill pages (each explains when to use the skill and answers common questions):
[all skills](https://www.aihero.dev/skills) ·
[setup](https://www.aihero.dev/skills-setup-matt-pocock-skills) ·
[grill-with-docs](https://www.aihero.dev/skills-grill-with-docs) ·
[grilling](https://www.aihero.dev/skills-grilling) ·
[domain-modeling](https://www.aihero.dev/skills-domain-modeling) ·
[prototype](https://www.aihero.dev/skills-prototype) ·
[to-spec](https://www.aihero.dev/skills-to-spec) ·
[to-tickets](https://www.aihero.dev/skills-to-tickets) ·
[tdd](https://www.aihero.dev/skills-tdd) ·
[implement](https://www.aihero.dev/skills-implement) ·
[code-review](https://www.aihero.dev/skills-code-review) ·
[retro](https://www.aihero.dev/skills-retro) ·
[teach](https://www.aihero.dev/skills-teach)

Articles, with why each one matters to us:

- [9 things people get wrong with grill-me and grill-with-docs](https://www.aihero.dev/things-people-get-wrong-with-grill-me-and-grill-with-docs): keep each design session small, and send "how should it feel" questions to a prototype instead of more questions.
- [Tracer bullets](https://www.aihero.dev/tracer-bullets): build one thin end-to-end slice and test it before widening. This is how our tickets are cut.
- [Learn anything with the teach skill](https://www.aihero.dev/learn-anything-with-my-teach-skill): tie every lesson to the learner's goal. For our customers the goal is getting hired in their trade.
- [Securing your AI app with guardrails](https://www.aihero.dev/securing-your-ai-app-with-guardrails) and [the three types of evals](https://www.aihero.dev/three-types-of-evals): pass/fail checks in code are the most useful kind; that is why the no-invented-facts rule is a code check, not a prompt instruction.
- [How to improve your LLM-powered app](https://www.aihero.dev/how-to-improve-your-llm-powered-app): measuring a live model with evals.
- [A complete guide to AGENTS.md](https://www.aihero.dev/a-complete-guide-to-agents-md): keep `AGENTS.md` short and use it for pointers.
- [AI coding dictionary](https://www.aihero.dev/ai-coding-dictionary): definitions of the workflow terms, including [hallucination](https://www.aihero.dev/ai-coding-dictionary/hallucination) and [sycophancy](https://www.aihero.dev/ai-coding-dictionary/sycophancy), the two model habits our fact rules guard against.
