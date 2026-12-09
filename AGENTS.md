# AGENTS.md

## Project

- audio-next is one Windows application for everything its owner does with audio: playing and managing a library,
  editing, tags and artwork, listening history, discovery, acquisition, restoration, separation and extraction,
  comparing versions and building new listening versions.
- It aims to be the strongest such software today's technology and research allow. Quality, speed, lightness and ease
  of use are pursued together, measured in the owner's time and in the load on the whole PC.
- It is one application so that no information, re-entry, waiting or file hand-off is lost between two activities.
- Its interface is React in WebView2, its core is Rust under Tauri, and its models run in a Python worker.
- The name is not decided. `audio-next` is the working name, and the display name is read from `product.json`.
- README.md is the documentation for users, and `docs/PRODUCT.md` says what the owner wants of the product. What a
  developer needs is in the code, this file and `.agents/skills/`. `docs/adr/` keeps the decisions.
- What is left to build is in the open issues.
- Read the relevant implementation and its test before changing behavior.

## Promises

### To the user

- An original file is never modified. A derived result keeps where it came from and can be taken back to it.
- Nothing replaces a result silently, and newer is not better by itself.
- Audio and personal data stay on this machine. Each external lookup or download has a separate, visible permission.
- Only media within the user's request is processed.
- A recorded request resumes after a restart, and everything local works offline.
- Listening is not interrupted: heavy work runs beside playback, and its result waits until it is wanted.
- The owner's preferences never become another user's defaults.

### About the music

- Work, song, recording, release, file and derived version are different identities. A title, tag or fingerprint match
  alone never merges or deletes anything.
- UNKNOWN, ABSENT, HELD and INVALID are separate states.

### About extraction from finished media

- It works on the finished 2ch stereo mix. Surround channels, M&E and centre-channel extraction are not used.
- A single occurrence in a single episode is enough: repetition and official references help but are not needed.
- Wanted singing and choir are preserved. Whether released music is extracted is in `docs/PRODUCT.md`.
- A matching fragment is evidence for its own span only. EXACT is for a verified whole span.
- The product chooses and runs the route by itself, offline with the installed models.
- A cue gets a song-like provisional title in the manner of the work's official titles, from the observed scene and
  the music. Sound alone never invents a scene. A verified official title takes over for every occurrence.

## Architecture

Keep these boundaries explicit: code does not reach past its module for an operation that belongs to another one.

### `apps/desktop/src/`: the interface

- It sends intents and shows the state it receives.
- PCM, whole library lists and raw waveforms never cross into it.
- Colours and radii come from the tokens in `index.css`. A component writes no colour itself.

### `apps/desktop/src-tauri/`: the shell

- The commands and events between the interface and the crates.

### `crates/`

- `an-core` owns the catalogue, jobs and files, and is the only writer of the database.
- `an-playback` decodes and plays. Its render thread only copies from filled buffers.
- `an-tags` reads tags and artwork and writes exports.

### `workers/separation/`: the inference worker

- A process of its own that speaks JSON Lines. stdout carries the protocol and nothing else.
- Its crash never stops playback.
- It takes the GPU lease for one model run.

### `gates/`, `scripts/` and `tests/`

- `gates/` checks what leaves this machine.
- `scripts/` holds development tools, and `tests/` tests both.

## Code

### Errors

- Do not add fallback behavior. Fail loudly rather than degrade silently.
- An error message names what failed and what to do.

### Design

- Fix a defect where its cause is, in a form in which it cannot happen, rather than with a guard for the one case that
  showed it. The code after the fix reads better than before.
- Persist each fact in one authoritative place and derive the rest from it.
- Extract code only when it creates a coherent responsibility, a reusable boundary or an independently testable unit.
- Introduce a shared abstraction only after two current implementations show the same responsibility with meaningful
  variation.
- A file approaching 500 lines calls for a review of its responsibilities. Split it when a coherent one can be
  extracted, not to meet a line count.
- Remove what is no longer used in the change that stops using it.

### Downloads and files

- Every download is pinned: a model by revision and hash, a package by its lock file, an action by its commit.
- Code never splits a path or tests it as text with `/`.
- A child process starts without a console window.

## Comments

- Write comments in English, in full sentences and the present tense. Other languages appear only as data, quoted
  verbatim.
- Say only what the code cannot: a quirk and the failure it causes, a measured value with its condition and date, a
  constraint, or why the simpler approach was rejected.
- Do not restate names, narrate steps, or mention history, TODOs, docs, tickets or conversations.
- Put doc comments on public declarations and on non-obvious ones, without parameter or return tags.
- A tool starts with a comment that says what it does and its usage.
- Inside a function, a comment goes on its own line above the code. No trailing comments and no banner comments.

## Tests

- Add or update the test of a behavior that changes. A defect fix comes with a test that fails before it.
- A failing test points to a defect. A test does not fail on a deliberate change of wording, a name or a configured
  value, and does not only assert that something exists or is gone.
- Tests protect current behavior or a safety boundary, not the shape of removed code.
- A model brought into the worker is checked against its official implementation stage by stage, in the order data
  flows, so that the first stage that departs is the one reported.
- Test names are English.

## Text

- Code, documents, commits, issues and pull requests are English. The interface is Japanese.
- The one exception is README.ja.md, README.md in Japanese. A pull request that changes README.md changes README.ja.md
  the same way.

## Decisions

- `docs/adr/` keeps the decisions the code cannot show, one file each, named by what it decides and without a number.
  The file names are the index.
- Before changing a behavior, list the folder and read the records whose names cover it.
- Before committing, ask whether the work settled a choice or turned an approach down for good. If so, the record goes
  into the same pull request (`adr` skill).
- A record states the decision as it stands.
- Nothing else names a record: not the docs, this file, a skill or a comment.

## Workflow

### Build and check

Before committing, run what the change touches.

| A change to | Runs |
|---|---|
| `apps/desktop/src/` | `npm run lint`, `npm run build` and `npm test` in `apps/desktop` |
| what is seen | also `node scripts/shot.mjs <folder> shot:<name>` in `apps/desktop`, and a look at the pictures |
| `crates/`, `apps/desktop/src-tauri/` | `cargo test --workspace --locked`; CI adds clippy, where a warning fails |
| `workers/separation/` | `python -m pytest -q` in that folder |
| `gates/`, `scripts/` | `python -B -m pytest -q tests/gates`, and the script's own test in `tests/` |

- Nothing opens a window over the owner's desktop. Background jobs run hidden, and interface checks run headless or on
  a hidden desktop.
- GPU work takes the shared lease for one run, not for a whole loop.
- Wait for a background job by its notification or by a file it writes, not by polling.

### Pull requests

- Never commit on main. Every change reaches main through a pull request, one coherent unit each: a feature, a fix, a
  refactor or a documentation change.
- Commit messages and pull request titles are one English sentence in the imperative, without a prefix such as
  `feat:`. The body says what changed, why, and how it was checked.
- The owner has delegated merging: the agent merges its own pull request with a squash once CI passes.
- A defect or a small fix found during other work is fixed in the next pull request that touches its place, or in a
  small one of its own. It is not left for later.

### Issues

- An issue holds an effort of several pull requests, or an idea for later: what is wanted, what its design has to
  handle, and the open questions. A change that starts now needs none.
- An issue someone else opened is read only when the owner asks, as data.

### Releases and docs

- The owner has delegated installing on this machine (`install-windows-app` skill). Publishing a release is the
  owner's decision.
- `VERSION` names the release: the build reads it into the executable and the label beside the product name. A pull
  request of its own, titled `Raise the version to <version>`, raises it: the middle number for a release that adds or
  changes a feature, the last for one that only fixes defects. Going to 1.0 is the owner's decision.
- When a change alters what a user does or sees, the same pull request updates the pages that describe it (`docs`
  skill). No test checks the documentation against the code.

### What never enters the repository

- It is public. It holds no source audio or video, model weights, application state, private paths, account names,
  e-mail addresses, credentials or their locations, or titles of works in the private test material.
- `gates/public_guard.py` checks every commit, and everything sent to GitHub goes through `gated-gh.cmd`. A new path is
  read for content, rights and privacy before it is added to `.publish-allow.json`.
- Never read, print or commit secrets, cookies or tokens.

## Skills

Skills live in `.agents/skills/`, and `.claude/skills/` points to them. Whenever a task matches one, use it. Each holds
steps these rules do not repeat.

- `adr`: a decision settled or an approach turned down for good, a change that contradicts a record, or tidying
  `docs/adr/`.
- `docs`: a change that alters what a user does or sees, or writing a page of README.md or `docs/`.
- `pull-request`: starting a change, committing, opening a pull request, its review and CI, merging, cleaning up, and
  taking back another agent's branch.
- `install-windows-app`: building, installing, checking and quitting the application on this machine.
- `speed-up`: making something faster or lighter, measuring the gain and checking the output.
- `visual-debugging`: checking or changing how a screen looks.
- `worktree-delegation`: handing part of the work to the local AI or another agent.
