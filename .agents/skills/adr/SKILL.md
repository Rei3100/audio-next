---
name: adr
description: Write, rewrite, consult or clean up the decision records in docs/adr, one short English file per decision, named by what it decides. Use when a choice between designs is settled (「AとBどっちにする?」→「Bで」「それでいこう」), when an approach is turned down for a lasting reason (「それはやめよう」「やらない」), when a change would contradict a record, and when asked to record or tidy decisions (ADRにして、記録して、ADRの整理). Not for the reason behind one piece of code (a comment), a rule a test can enforce (the test), a procedure (a skill) or a rule for every task (AGENTS.md).
---

# Decision records

A record keeps what the code cannot show: why the product does something one way and not another, and which designs were
turned down. An agent reads a record only when its file name covers the behavior it is about to change, so a record is
short, found by its name, and true today. The file names are the index; there is no other.

## 1. Whether it is a record

Write one only when all three hold:

- **Hard to reverse.** Undoing it would change the database, the worker protocol, files the user holds, or what several
  modules do.
- **Surprising without the reason.** A capable agent reading the code would be tempted to "fix" it.
- **A real choice.** Other designs existed and were weighed.

A decision not to do something counts. Anything else goes elsewhere:

| What it is | Where it goes |
|---|---|
| The reason for one piece of code, a quirk of a library, a measured bound | a comment beside that code |
| A rule a test can check | that test |
| A procedure for a kind of task | a skill |
| A rule every task follows | AGENTS.md |

## 2. Writing one

- File: `docs/adr/<what-it-decides>.md`, lowercase English words joined by hyphens, naming the behavior as a task would
  look for it, never a topic. No number.
- The heading is the decision as one sentence. Then `## Context` (what makes a decision necessary, as things are now),
  `## Decision`, the line `The alternatives were turned down:` with each design compared and the lasting reason it lost,
  and `## Consequences` when something follows. No date and no status line.
- Measured values carry their condition.
- Write only what the code cannot show. No file lists, no implementation steps.
- Do not invent a reason. A design only mentioned in a conversation is not an alternative.

## 3. When a decision changes

- Rewrite the record to state the new decision in the same pull request as the code, and move the old design to the
  alternatives with the reason it was dropped. Rename the file when its name no longer says the decision.
- Delete a record whose decision no longer applies at all. Git keeps the history.
- No "Superseded by", "was" or "at first".

A record that holds something the owner decided changes only when the owner has changed it.

## 4. Nothing points to a record

README.md, `docs/`, AGENTS.md, the skills and code comments name no record, because records are rewritten and renamed.
Records may link each other by file name.

## 5. Cleaning up the records

One pull request, from time to time: read each record against the code it describes, and keep, update, merge or delete
it. The pull request's body has the table of what was done to each and why.
