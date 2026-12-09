---
name: visual-debugging
description: Check how a screen of the application looks and fix its layout, with headless pictures of the real components over fixed data. Use when asked to check a screen, take screenshots, fix a layout (ずれ、はみ出し、見切れ、崩れ、余白、文字の大きさ、重なり), compare before and after, or show a proposed screen (モックを見せて、案を見せて). Not for unit tests or the installed application (install-windows-app).
---

# Looking at the interface

Judge by numbers and pictures taken by the script, so that the same command gives the same result whichever agent runs
it. A mock is not static HTML: it is the application's own components with fixed data, and grows into the
implementation.

- The demo is the interface alone, served by Vite in the mode `demo`. `apps/desktop/src/demo/core.ts` stands in for the
  Rust core, and `fixtures.ts` holds the data. To see a new screen or state, add its data there.
- In `apps/desktop`, `node scripts/shot.mjs <folder> [--size 1440x900] [--dark] step...` serves the demo, opens it in a
  headless browser, runs the steps in order and closes both. The head of the file lists the steps; `eval:` measures an
  element.

## Steps

1. Take pictures before changing anything.
2. Change the component. Colours and radii come from the tokens in `index.css`; a component writes no colour itself.
3. Measure with `eval:`, then take the pictures again, light and dark and at a small size, and look at each one: even
   when the numbers are right, cramped text and overlap show only in the picture.
4. When the owner's look would change a decision, send the pictures with what to judge, and go on with the rest.
