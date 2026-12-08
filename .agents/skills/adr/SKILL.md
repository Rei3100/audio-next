---
name: adr
description: Write, rewrite or clean up the decision records in docs/adr, one short English file per decision, named by what it decides. Use when a choice between designs is settled (「AとBどっちにする?」→「Bで」), when an approach is turned down for a lasting reason (「それはやめよう」), when a change would contradict a record, and when asked to record or tidy decisions (ADRにして、記録して、ADRの整理). Not for the reason behind one piece of code (a comment), a rule a test can enforce (the test), a procedure (a skill) or a rule for every task (AGENTS.md).
---

# Decision records

A record keeps what the code cannot show: why the project does something one way and not another. It is read only when
its file name covers the behavior about to change, so it is short, found by its name, and true today.

## Whether it is a record

Write one only when all three hold: it is hard to reverse, a capable agent reading the code would be tempted to "fix"
it, and other designs were really weighed. A decision not to do something counts.

## Writing one

- File: `docs/adr/<what-it-decides>.md`, lowercase English words joined by hyphens, naming the behavior and never a
  topic. No number.
- The heading is the decision as one sentence. Then `## Context` (what makes a decision necessary, as things are now),
  `## Decision`, the line `The alternatives were turned down:` with each design and the lasting reason it lost, and
  `## Consequences` when something follows. No date and no status line.
- Do not invent a reason, and do not count a design that was only mentioned as an alternative.
- Nothing outside `docs/adr/` names a record.

## When a decision changes

Rewrite the record in the same pull request as the code, with the old design among the alternatives, and rename the
file when its name no longer fits. Delete a record whose decision no longer applies. Git keeps the history.
