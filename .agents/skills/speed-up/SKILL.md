---
name: speed-up
description: Make the application, a worker or a model faster or lighter, and show it with numbers. Covers finding where the time goes, prototyping on an experiment branch, measuring before and after, checking that the output stays the same, and the tracking issue. Use when asked to speed up, profile or optimize something, or to cut its memory, VRAM or load (速くする、軽くする、高速化、メモリーを減らす、プロファイル). Not for how a screen looks (visual-debugging).
---

# Making something faster or smaller

A speed-up goes in only when a measurement shows a gain beyond the noise and the output stays what the checks allow.
Everything below protects those two.

## 1. Find where the time goes

Time each stage before choosing what to change: a stage that takes 5% of a request cannot give more than 5%. Measure
memory and VRAM as well, and the load on the rest of the PC. Add timers on an experiment branch and never on main.

## 2. Prototype, then reimplement

- Try ideas on an experiment branch in a worktree of its own, behind switches, so that one build compares them. That
  branch never merges.
- An idea that gains is written again in a pull request from `origin/main`, without switches, and measured again: the
  reimplementation is not the prototype.

## 3. Measure

- The same machine on the same day, with nothing else running. Build the old and the new into separate folders and
  alternate them (A B A B), at least 3 rounds; report the median of each.
- The first run after loading fills caches; measure it apart from the rest.
- Each number carries its condition: the input, the model, the device and the date.

## 4. Check the output

- Output that should not change is compared bit for bit, on each device the change runs on.
- Output that changes by rounding passes every check it touches within its bound. A bound is loosened only with the
  evidence for it.
- Gains and defects differ by device. Where a change gains on one and loses on another, choose when the model loads.

## 5. Decide

- A change whose gain stays within the spread between rounds of one build does not go in, however clean its code. It
  goes into the tracking issue's ideas not taken, with its numbers.
- A change that trades speed for memory, or the reverse, states both.
- The pull request gives the numbers before and after, with their conditions.

## 6. The tracking issue

Keep one issue for an effort, opened before the first change: the baseline with its conditions, each idea measured with
its numbers, which went in and through which pull request, and which did not and why. Update it as each measurement
lands, so that nobody measures an idea again.
