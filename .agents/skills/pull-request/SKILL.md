---
name: pull-request
description: Take a change from a branch to main. Covers the worktree and branch, the checks a change runs, commit messages, the pull request and how its body is written, one review, CI, the squash merge, stacked pull requests, cleaning up, and taking back another agent's branch. Use when starting a change, committing, pushing, opening, reviewing or merging a pull request, or waiting for CI (開発を進めて、PRを出す、レビュー、CIを待つ、マージ、PRを積む、片づけ). Not for installing the application (install-windows-app).
---

# From a branch to main

AGENTS.md's [Pull requests](../../../AGENTS.md#pull-requests) holds the rules: no commit on main, one coherent unit per
pull request, the form of a commit message, who merges, and small fixes found on the way. A unit may be large: a feature
with its screen and docs, a set of fixes in one area. This skill holds the steps.

## 1. Start

- Work in a worktree of its own, on a branch from `origin/main`:
  `git worktree add -b claude/<name> ../LSS-wt/<name> origin/main`. The publication gate takes a branch named
  `claude/…` or `codex/…`.
- Read the records that cover the behavior you change, as AGENTS.md's [Decisions](../../../AGENTS.md#decisions) says.

## 2. Check and commit

- Run the checks the change touches, as AGENTS.md's [Build and check](../../../AGENTS.md#build-and-check) table names
  them. A defect fix comes with a test that fails before it.
- A merge of `origin/main` that changes no file a check reads does not call for running that check again.
- Commit as each part works. After the one-sentence title, the body says what changed and why, then the checks run and
  what they gave ("Checked: …").
- A decision the code cannot show gets a record in `docs/adr/` in the same pull request (adr skill).
- A new path goes into `.publish-allow.json` after it has been read for content, rights and privacy.

## 3. Open the pull request

Set `LSS_REPO_ROOT` to the worktree and `LSS_AGENT_BRANCH` to its branch, then run
`C:\ProgramData\DevEnv\gates\gated-gh.cmd push` and
`gated-gh.cmd pr-create --title "<one sentence>" --body-file <file>`.

The title and the body become the squash commit, so they are written for someone reading `git log`. The body, in this
order:

1. What was wrong or wanted, with the real output or number that shows it, and what the change does about it.
2. `## What changed`: the behavior, a bullet each, and anything that changes for someone already using it.
3. `## Checked`: what ran, on what, and what it gave. A screen that changed is described as it was seen.
4. `Not run here:` and what nobody verified.

A small pull request needs no headings: the first part, then a paragraph that starts with "Checked:".

A pull request of an effort names its issue, and one that finishes the effort closes it.

## 4. One review

Have an AI other than the one that wrote the branch read it once: `codex review --base origin/main`, and when Codex is
unavailable whichever other one is there (the local AI, Copilot, Claude in a fresh context). A run that stops without a
review is run again, or given to another; that is not a second review. Read every finding; fix the real ones where their
cause is, each with a test that fails without the fix where one can be written. Do not run the review again after
fixing. The pull request says which AI reviewed it and what it found.

## 5. CI and merge

- `gh pr merge --auto --squash <n>` merges once CI passes. main takes only a branch that is up to date with it: when
  another pull request merged first, merge `origin/main` into this one and push.
- A failure is read from its log (`gh run view <run> --log-failed`) and fixed on the branch. A test that fails only
  sometimes is a defect and is fixed, not run until it passes.

## 6. Clean up

`git worktree remove <path>`, `git branch -D <branch>`, and bring the main checkout up to date with
`git pull --ff-only`. Confirm with `git worktree list`.

## 7. Stacked pull requests

A pull request may build on another's branch when it needs that change; its body says which. After the base merges with
a squash, its commits are not on main: `git fetch origin`, check that `origin/main` holds the squash, and take the
dependent over with `git rebase --onto origin/main <its base>` before its first push. Its base is the commit it was
built on, noted when the branch is made (`git merge-base <dependent> <base branch>`): after the base branch changes, its
tip is another commit. A pushed branch takes `git merge origin/main` instead.

## 8. Another agent's branch

The agent commits on its own branch, or leaves its changes uncommitted, and never pushes or merges. Read its report,
then its diff yourself, and check that the diff is what the report says before you push it.
