# Coding standards

Read by `/code-review` (Standards axis) and by anyone changing the Resume Builder. The product rules in `AGENTS.md` come first; these are how we keep them in code.

## Checks that guard resume facts

Code that decides whether a resume fact is supported (the Suggestion check, credential grounding, extraction coverage) follows these rules.

- **Fail closed.** When the check cannot tell, it rejects. A rejected Suggestion only means one fewer suggestion; an accepted invented fact goes on a customer's resume.
- **Compare whole words.** Never match on a prefix or a fixed number of letters. Remove only listed endings (for example -s, -ed, -ing, -ation) and compare what is left as a whole word.
- **Every loose match needs a near-miss test.** When a rule accepts something other than an exact match (stems, plurals, number words, catalog names), add a test with a word that looks close but must be rejected. Example: "refrigerant" must not match "Refrigeration".
- **Short catalog fragments are not terms.** When a list is split into terms (for example "A/C" into "A" and "C"), drop fragments too short to mean anything on their own.
- **Never log the term that was rejected.** It is customer text.

## Tests

- **Test data is labelled TEST-ONLY.** Synthetic answers, model replies and customer details appear only in tests, and say so in a comment.
- **Do not change an expected value to make a test pass without saying why.** If reusing an existing rule changes what a test should expect, note the reason in the commit message and in the PR, so the reviewer can decide whether the rule or the test is wrong.
- **Write the failing test first** for every behaviour change and every bug found in review (`/tdd`).
- **Run `npm run typecheck` before trusting a test run.** Tests run through `tsx`, which does not type-check, so a missing name shows up only as wrong behaviour.
- **Say when a test guards existing behaviour.** A test that already passes before the change (a characterization test) is fine, but say so in its comment and the PR, and do not count it as the failing test for the change. In #464 the "unsure items never print" test passed before the checklist existed.

## Interview state

- The Interview state is plain JSON and plain functions (`app/resume-builder/interview/`). No screen code, no model calls, no clock reads: pass `today` in.
- Only Customer-stated and Customer-confirmed facts are evidence. To-confirm items and contact details never are.
- **The draft intake goes to the model whole.** Resume generation sends the entire saved intake as "ORIGINAL INTAKE" (`worker/resume-builder-base.ts`). Anything not yet confirmed (To-confirm items, open Suggestions) must never be written into it.
- **One code path writes a fact.** Every action that creates or changes a fact goes through the same check of its value and provenance. Two paths drift apart: that is how an edit once turned a To-confirm item into evidence.
- **A new way to add a fact keeps the existing answer rules.** One-answer kinds keep one answer, and a value the Customer already has is not added twice. In #464 settling a checklist item could list a certification twice.
- **A new interview step or stored value is a stored-format change.** Interview records and intakes outlive a deploy. Check that older records still load, and write in the PR what happens if the site is rolled back while pages are open.

## Customer-facing wording and flags

- **Wording about AI and personal data matches the published policy.** Any screen text that says what is sent to a model, kept or never sent must say the same thing as `/privacy` Section 5 and `/resume-builder/ai-disclosure`. If they differ, the screen text changes, or the policy change goes to the owner.
- **A new screen behind a flag keeps every way forward the old one offered.** When a flagged screen replaces an entry point (for example the interview in place of the wizard's start screen), list what the old screen let a customer do (upload, switch method, go back) and check the new screen still offers each, or hands off to where it is.

## Accessibility

- **Lists that lose items keep keyboard and screen-reader users oriented.** Errors use `role="alert"`, repeated buttons ("Yes, add it") name their item with `aria-describedby`, and when an item leaves the list, focus moves to a stable place instead of the page body.
