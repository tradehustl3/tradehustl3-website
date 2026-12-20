# Issue tracker: GitHub

Specs and tickets for this repo live as GitHub issues on `tradehustl3/tradehustl3-website`.

## Two ways to call GitHub

- **Local machine:** the `gh` CLI commands below.
- **Claude Code cloud sessions:** GitHub's GraphQL API is blocked there, and `gh issue create/view/list/edit` use it. Use the REST form given after each command (`gh api repos/tradehustl3/tradehustl3-website/...`).

## Conventions

- **Create an issue**: `gh issue create --title "..." --body-file body.md`. REST: `gh api repos/tradehustl3/tradehustl3-website/issues -f title='...' -F body=@body.md`.
- **Read an issue**: `gh issue view <n> --comments`. REST: `gh api repos/tradehustl3/tradehustl3-website/issues/<n>` and `.../issues/<n>/comments`.
- **List issues**: `gh issue list --state open`. REST: `gh api 'repos/tradehustl3/tradehustl3-website/issues?state=open&per_page=100'` (the result also contains pull requests; drop entries that have `pull_request`).
- **Sub-issue of a spec**: `gh api --method POST repos/tradehustl3/tradehustl3-website/issues/<parent>/sub_issues -F sub_issue_id=<child-id>`, where `<child-id>` is the child's numeric `id` from the API (not its `#number`). If that fails, put `Part of #<parent>` at the top of the child's body.
- **Blocking**: `gh api --method POST repos/tradehustl3/tradehustl3-website/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-id>`, with the blocker's numeric `id`. If that fails, put `Blocked by: #<n>, #<n>` at the top of the child's body. A ticket is unblocked when every blocker is closed.
- **Comment**: `gh issue comment <n> --body "..."`. REST: `gh api repos/tradehustl3/tradehustl3-website/issues/<n>/comments -f body='...'`.
- **Close**: comment with the reason first, then `gh issue close <n>`. REST: `gh api --method PATCH repos/tradehustl3/tradehustl3-website/issues/<n> -f state=closed`.

## Labels

This repo has no triage labels, because the `triage` skill is not used. When a skill says to apply `ready-for-agent` or another triage label, skip that step.

## Pull requests as a triage surface

**PRs as a request surface: no.**

## When a skill says "publish to the issue tracker"

Create a GitHub issue. Never file issues in `mattpocock/skills`.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above, including its comments.
