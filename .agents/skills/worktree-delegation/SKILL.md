---
name: worktree-delegation
description: Hand part of the work to another agent (the local AI, Codex or a subagent) in a git worktree of its own, and take the result back. Covers what to hand over, the brief, reading the diff, checking that its tests fail without the fix, and removing the worktree. Use when splitting work, when the owner asks to delegate (ローカルAIに任せて、並行して、別のAgentに), before the owner leaves the PC, and when an agent's branch or report is waiting. Not for a quick search you can run yourself.
---

# Handing work to another agent

An agent works best on a task whose files do not overlap with yours. Everything below exists to keep two sets of changes
from colliding, and to make sure what reaches your branch is something you have read.

## 1. Decide whether to hand it over

- Hand over a task whose files you will not touch while it runs. Keep one that edits the files you are editing now, or
  that cannot be described without the decisions you are still making.
- The local AI comes first: it uses no allowance and works while the owner is away. It reads, writes code and runs tests
  in a sandbox without a network. Codex and then Claude take what it cannot do.

## 2. Write the brief

The agent sees nothing of the conversation, so anything left out is guessed. Fill in every part:

```text
Read AGENTS.md at the repository root first and follow it. Work only in this worktree.

## Background
What the owner wants and why. What has already been decided.

## Task
What to change, as outcomes rather than steps. What "done" looks like.

## Scope
You may touch: <files>. Do not touch: <files another agent is changing>.

## Verify
The commands from AGENTS.md's Build and check table that the change needs.

## How to work
Do all of the work yourself; start no other agents or background tasks. If a command is refused, do not rephrase it to
get around the refusal: stop that step and say so in the report. Do not use git stash, git checkout -- <path> or
git reset.

## Finish
Commit on the branch. Do not push, merge, or open issues. (The local AI cannot write .git: it leaves its changes
uncommitted.)

## Report
The files changed with one line each, the root cause of each problem, the tests added, the results, what you did not
check and any command that was refused.
```

- **The local AI:** save it as `local-ai/briefs/<name>.md` under `LSS_WORK_ROOT`, with `repo: <checkout path>` as the
  first line. Briefs run in the order of their names the next time the owner is away. The report comes to
  `local-ai/done/<name>.report.md` and the changes to the worktree `local-ai/wt/<name>` on `claude/<name>`. A brief that
  fails twice goes to `local-ai/failed/`.
- **Codex or a subagent:** make the worktree as the pull-request skill does and give the agent its path.

## 3. Take the result back

1. Read the report, then the diff. Check that the diff is what the report says; do not pass a report on unread.
2. For a fix, check that its tests fail without it.
3. Send what is missing back to the same agent. Commit what it could not, run the checks on your branch, and take it to
   main with the pull-request skill.
4. Remove the worktree and the branch, also when you decide not to use it.
