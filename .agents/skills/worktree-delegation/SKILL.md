---
name: worktree-delegation
description: Hand part of the work to another agent (the local AI, Codex or a subagent) in a git worktree of its own, and take the result back. Covers what to hand over, the brief, reading the diff, checking that its tests fail without the fix, and removing the worktree. Use when splitting work, when the owner asks to delegate (ローカルAIに任せて、並行して、別のAgentに), before the owner leaves the PC, and when an agent's branch or report is waiting. Not for a quick search you can run yourself.
---

# Handing work to another agent

An agent works best on a task whose files do not overlap with yours. What reaches your branch is something you have
read.

## 1. Decide what to hand over

- Hand over a task whose files you will not touch while it runs. Keep one that needs decisions you are still making.
- The local AI comes first: it uses no allowance and works while the owner is away. It reads, writes code and runs tests
  in a sandbox without a network. Codex and then Claude take what it cannot do.

## 2. Write the brief

The agent sees nothing of the conversation, so anything left out is guessed. In this order:

```text
Read AGENTS.md at the repository root first and follow it. Work only in this worktree.
## Background   What is wanted and why, and what is already decided.
## Task         What to change, as outcomes. What "done" looks like.
## Scope        The files it may touch, and those another agent is changing.
## Verify       The commands from AGENTS.md's table that the change needs.
## How to work  Do all of it yourself; start no other agents. If a command is refused, do not rephrase it to get around
                the refusal: say so in the report. Do not use git stash, git checkout -- <path> or git reset.
## Finish       Commit on the branch; do not push, merge, or open issues. (The local AI cannot write .git: it leaves its
                changes uncommitted.)
## Report       The files changed with one line each, the cause of each problem, the tests added, the results, what was
                not checked and what was refused.
```

- **The local AI:** save it as `local-ai/briefs/<name>.md` under `LSS_WORK_ROOT`, with `repo: <checkout path>` as the
  first line. Briefs run in the order of their names the next time the owner is away. The report comes to
  `local-ai/done/<name>.report.md` and the changes to the worktree `local-ai/wt/<name>` on `claude/<name>`. A brief that
  fails twice goes to `local-ai/failed/`.
- **Codex or a subagent:** make the worktree as the `pull-request` skill does and give the agent its path.

## 3. Take the result back

1. Read the report, then the diff. Check that the diff is what the report says; do not pass a report on unread.
2. For a fix, check that its tests fail without it.
3. Commit what the agent could not, and take the branch to main with the `pull-request` skill.
4. Remove the worktree and the branch, also when you decide not to use it.
