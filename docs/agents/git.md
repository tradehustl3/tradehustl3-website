# Git and pull requests for agents

## Branches

- One branch per ticket, named `claude/<ticket>-<topic>`, started from the current `origin/main`.
- This repo squash-merges. A branch built on another branch that has since been squash-merged has commits that `main` no longer recognises. Start the next ticket from `main` after the earlier merge. If a branch must be moved onto the new `main`, rebase it and push it under a new branch name rather than force-pushing over the old one (force-push is blocked in agent sessions). Check the new branch matches the tested commit with `git diff <tested-sha> HEAD`.
- Do not delete remote branches without the owner's go-ahead.

## Pull requests

`gh pr` needs GitHub's GraphQL API, which agent sessions cannot reach. Use the REST API:

```bash
gh api repos/tradehustl3/tradehustl3-website/pulls -f title='…' -f head='<branch>' -f base='main' -F body=@body.md
```

```bash
gh api repos/tradehustl3/tradehustl3-website/commits/<sha>/check-runs --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'
```

```bash
gh api -X PUT repos/tradehustl3/tradehustl3-website/pulls/<number>/merge -f merge_method=squash
```

## Merging deploys

A push to `main` deploys to production through Cloudflare and runs the Production smoke workflow. Merge only with the owner's explicit go-ahead, then check that the deploy and the smoke test passed for the merge commit.

## Local checks

`npm test` runs the build first. `tools/pr186/check-worker-size.mjs` rewrites the tracked `docs/pr186/worker-size.json`; restore that file unless the size change is the point of the PR.
