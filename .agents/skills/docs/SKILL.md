---
name: docs
description: Keep README.md, its Japanese README.ja.md and docs/ current, short and plain, for the people who use the application. Covers which page holds what, when a change must update a page, and what to check before committing. Use when a change alters what a user does or sees, when writing or rewriting a page, or when asked to update, fix, shorten or check the documentation (ドキュメントを更新、READMEを直す、説明を短く). Not for decision records (adr), comments, or what only a developer needs, which goes into the code, AGENTS.md or a skill.
---

# The documentation

The documentation is for the people who use the application. A reader comes with one question, finds the page from the
README, and finds the answer on it.

| Page | Holds |
|---|---|
| README.md | what the application is, how to get it, how to use it, how to build it; pictures of the screens once it is released |
| README.ja.md | README.md in Japanese, section for section, with the same links, tables and commands |
| docs/PRODUCT.md | what the owner wants of the product |

A page that the README does not link does not exist for a reader. The pull request that changes the behavior updates its
pages. Nothing checks the docs against the code by test, and none may be added: a test of wording points to no defect.

## What a page holds

- What a user does and needs to know: what the application does, how to run it, the limits a user meets.
- The application as it is now. No page says what earlier versions did, or that something is new.
- Not how it is implemented, how it was checked or why it was chosen. No links to docs/adr/.

## Writing

- English, plain and concrete: short sentences, common words, commands a reader can copy and run.
- Each page opens with one sentence saying what it is for.
- A small table or a code block beats a paragraph, and a bullet holds one fact.
- No marketing words and no filler.
- README.ja.md is plain Japanese in full sentences. A paragraph is one line, because GitHub shows a line break inside a
  paragraph as a space between Japanese words.
- Documentation an agent writes grows longer each time, so all of it is tidied in one pull request from time to time.

## Before committing

1. Every relative link resolves, anchors included.
2. Every row of a table has as many cells as its header.
3. The commands run as written.
4. README.ja.md has the same sections, links, tables and commands as README.md.
