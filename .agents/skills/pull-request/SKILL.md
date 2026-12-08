---
name: pull-request
description: Take a change from a branch to main. Covers the worktree and branch, the tests a change runs, commit messages, the pull request, one review, CI, the squash merge and cleaning up. Use when starting a change, committing, pushing, opening, reviewing or merging a pull request, or waiting for CI (開発を進めて、PRを出す、レビュー、CIを待つ、マージ、片づけ). Not for installing the application (release).
---

# From a branch to main

AGENTS.md's [Pull requests](../../../AGENTS.md#pull-requests) holds the rules. This skill holds the steps.

## 1. Start

- Give the work its issue before the first edit (`project-board`).
- Work in a worktree of its own, on a branch from `origin/main`:
  `git worktree add -b claude/<name> ../LSS-wt/<name> origin/main`. The publication gate takes a branch named
  `claude/…` or `codex/…`.
- Read the records in `docs/adr/` that cover the behavior you change.

## 2. Check and commit

- Run the tests the change touches, as AGENTS.md's [Build and test](../../../AGENTS.md#build-and-test) table names
  them. A defect fix comes with a test that fails before it.
- The commit's title is one English sentence in the imperative, without a prefix. The body says what changed and why,
  then the tests run and what they gave ("Checked: …").
- A new path goes into `.publish-allow.json` after it has been read for content, rights and privacy.

## 3. Open the pull request

Set `LSS_REPO_ROOT` to the worktree and `LSS_AGENT_BRANCH` to its branch, then run
`C:\ProgramData\DevEnv\gates\gated-gh.cmd push` and
`gated-gh.cmd pr-create --title "<one sentence>" --body-file <file>`. The body says what changed and why, any behavior
that changes for the owner, what was checked and what was not, following `.github/pull_request_template.md`, and ends
with `Closes #<issue>`.

## 4. One review

Have the branch read once by an AI other than the one that wrote it: Codex, and when it is unavailable whichever other
one is there (the local AI, Copilot, Claude in a fresh context). Read every finding and fix the real ones where their
cause is. Do not run the review again after fixing. The pull request names the AI that really reviewed it.

## 5. CI and merge

`gh pr merge --auto --squash <n>` merges once CI passes. A failure is read from its log
(`gh run view <run> --log-failed`) and fixed on the branch.

## 6. Clean up

Once merged: `git worktree remove <path>`, `git branch -D <branch>`, and bring the main checkout up to date with
`git pull --ff-only`.
