---
name: speed-up
description: Make the application, a worker or a model faster or lighter, and show it with numbers. Covers finding where the time goes, measuring before and after, checking that the output stays the same, and deciding. Use when asked to speed up, profile or optimize something, or to cut its memory, VRAM or load (速くする、軽くする、高速化、メモリーを減らす、プロファイル). Not for how a screen looks (visual-debugging).
---

# Making something faster or smaller

A speed-up goes in only when a measurement shows a gain beyond the noise and the output stays what the checks allow.

1. **Find where the time goes.** Time each stage first: a stage that takes 5% cannot give more than 5%. Measure memory
   and VRAM as well. Timers stay on an experiment branch.
2. **Prototype, then write it again.** Try ideas on an experiment branch, which never merges. What gains is written
   again from `origin/main` and measured again.
3. **Measure.** The same machine on the same day, with nothing else running. Alternate old and new (A B A B), three
   rounds or more, and report the medians. The first run after loading is measured apart.
4. **Check the output.** Output that should not change is compared bit for bit. Output that changes by rounding passes
   every check it touches.
5. **Decide.** A gain within the spread between rounds does not go in, however clean the code. The pull request gives
   the numbers before and after with their conditions.
6. **One issue for an effort**, opened before the first change: the baseline, each idea with its numbers, which went in
   and which did not, so that nobody measures an idea twice.
