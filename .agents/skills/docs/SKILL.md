---
name: docs
description: Keep README.md, its Japanese README.ja.md and docs/ current, short and plain, for the people who use the application. Use when a change alters what a user does or sees, when writing or rewriting a page, or when asked to update or shorten the documentation (ドキュメントを更新、READMEを直す). Not for decision records (adr), comments, or what only a developer needs, which goes into the code, AGENTS.md or a skill.
---

# The documentation

- README.md says what the application is, how to get it and how to build it. README.ja.md says the same in Japanese,
  section for section, a paragraph to a line. `docs/PRODUCT.md` is the list of capabilities and their order.
- The pull request that changes the behavior updates its pages. No test checks wording.
- A page holds what a user does and needs to know, as it is now: not how it is implemented, what earlier versions did,
  or why it was chosen. No page links to `docs/adr/`.
- Short sentences, common words, commands that can be copied and run. A table or a code block beats a paragraph. No
  marketing words.
- Before committing: every relative link resolves, tables render, and the commands run as written.
