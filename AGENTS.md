# AGENTS.md

## Project

- audio-next is one Windows application for everything its owner does with audio: playing and managing a library,
  editing, tags and artwork, listening history, discovery, acquisition, restoration, separation and extraction,
  comparing versions and building new listening versions.
- The aim is the strongest such software today's technology and research allow. Quality, speed, lightness and ease of
  use are pursued together, measured in the owner's time and in the load on the whole PC.
- Integration means that no information, re-entry, waiting or file hand-off is lost between two activities.
- The name is not decided. `audio-next` is the working name, and the display name is read from `product.json`.
- `docs/PRODUCT.md` lists the capabilities and their order. `docs/adr/` keeps the decisions. What a developer needs
  beyond that is in the code, this file and the skills.
- How the software is made follows nyosegawa's repositories (speech.cpp, asist, hukikae): development, repository
  layout, pull requests, skills, design and interface. When a choice has no answer here, take theirs; where they have
  none, take the official documentation. When they change, change too. What the software is for follows the owner.
- Read the relevant implementation and its test before changing behavior.

## Working with the owner

- Talk in Japanese, in plain, complete sentences. Code, documents, commits and pull requests are English.
- When the owner talks, asks or complains, answer and start nothing. When the owner hands over work ("開発を進めて"),
  carry it to the end without questions or choices: what to build next, technology, design, merging and local
  deployment are the agent's to decide.
- Propose and build useful features nobody asked for. The owner states purposes and ideas.
- Continue with the next product work in `docs/PRODUCT.md` and the open issues. Work on the development environment
  only when it stopped product work, and only as far as it did.
- The owner also gathers ideas elsewhere and hands them over as a document. Compare it with `docs/PRODUCT.md` and the
  issues, put what is new where it belongs, and decide what it leaves open. The document itself stays private.
- What the owner has settled stays settled: it is not asked again, and one failure does not reopen it.
- Notice new technology without being told. Before building on a tool, a model or a technique, check whether it has
  changed or a better one exists, and change over when a short try on the real work shows it is better.
- Do not stop with work left, at a report or a wait. Codex's allowance may be used up; pace Claude's so that it does not
  run out in the middle of work, and leave briefs for the local AI before the owner goes or the allowance ends.
- Never wait for one particular AI. Hand work to local AI, then Codex, then Claude, whichever suits it and is
  available, and record the one that did it.
- No plan or check requires the owner to listen or look. When their look would change a decision, show the result and
  go on with the rest.
- Report what got better for the owner, what is still wrong and what comes next.

## Product promises

- Original files are never modified. Derived results keep their provenance and can be taken back to. Nothing replaces
  a result silently, and newer is not better by itself.
- Audio and personal data stay on this machine. Each external lookup or download has a separate, visible permission.
- Work, song, recording, release, file and derived version are different identities. A title, tag or fingerprint match
  alone never merges or deletes anything.
- UNKNOWN, ABSENT, HELD and INVALID are separate states.
- Only media within the user's request is processed. A recorded request resumes after a restart, and everything local
  works offline.
- Listening is not interrupted: heavy work runs beside playback, and its result waits until it is wanted.
- The owner's preferences never become another user's defaults.

### Extraction from finished media

- It works on the finished 2ch stereo mix. Surround channels, M&E and centre-channel extraction are not used.
- A single occurrence in a single episode is enough: repetition and official references help but are not needed.
- Wanted singing and choir are preserved. Whether released music is extracted is in `docs/PRODUCT.md` section 5.
- A matching fragment is evidence for its own span only. EXACT is for a verified whole span.
- The product chooses and runs the route by itself, offline with the installed models.
- A cue gets a song-like provisional title in the manner of the work's official titles, from the observed scene and
  the music. Sound alone never invents a scene. A verified official title takes over for every occurrence.

## Architecture

Keep these boundaries explicit: code does not reach past its module for an operation that belongs to another one.

- `apps/desktop/src/` is the interface, React in WebView2. It sends intents and shows the state it receives. PCM,
  whole library lists and raw waveforms never cross into it.
- `apps/desktop/src-tauri/` is the Tauri shell: the commands and events between the interface and the crates.
- `crates/an-core/` owns the catalogue, jobs and files, and is the only writer of the database.
- `crates/an-playback/` decodes and plays. Its render thread only copies from filled buffers.
- `crates/an-tags/` reads tags and artwork and writes exports.
- `workers/separation/` is the Python inference worker, a process of its own that speaks JSON Lines. stdout carries
  the protocol and nothing else. Its crash never stops playback, and it takes the GPU lease for one model run.
- `gates/` checks what leaves this machine and what is installed on it. `scripts/` holds development tools.

## Code

- Do not add fallback behavior. Fail loudly, with an error that names what failed and what to do.
- Fix a defect where its cause is, in a form in which it cannot happen again, not with a guard for the one case.
- Persist each fact in one authoritative place and derive the rest from it.
- Extract code only for a coherent responsibility, and share an abstraction only after two implementations need it.
- A file approaching 500 lines calls for a review of its responsibilities.
- Pin every download: a model by revision and hash, a package by its lock file, an action by its commit.
- Remove what is no longer used in the change that stops using it.

## Comments

- Write comments in English, in full sentences and the present tense.
- Say only what the code cannot: a constraint, a quirk and the failure it causes, a measured value with its condition,
  or why the simpler way was rejected. No history, TODOs, tickets or conversations.
- Inside a function, a comment stands on its own line above the code. No trailing comments and no banner comments.

## Tests

- A failing test points to a defect. A test does not fail on a deliberate change of wording, a name or a configured
  value, and does not only assert that something exists.
- Tests protect current behavior or a safety boundary, not the shape of removed code.
- Test names are English.
- Add or update the test of a behavior that changes, and run what the change touches before committing.
- What was not or cannot be checked is said in the pull request.

## Decisions

- `docs/adr/` has one file per decision the code cannot show, named by what it decides. The names are the index.
- Before changing a behavior, read the records whose names cover it. A record that no longer holds is rewritten in the
  same pull request (`adr` skill). Nothing else names a record.

## Workflow

### Build and test

| A change to | Runs |
|---|---|
| `apps/desktop/src/` | `npm run build` and `npm test` in `apps/desktop` |
| `crates/`, `apps/desktop/src-tauri/` | `cargo test --workspace --locked` and `cargo clippy --workspace --all-targets --locked -- -D warnings` |
| `workers/separation/` | `python -m pytest -q` in that folder |
| `gates/` | `python -B -m pytest -q tests/gates` |

- A change to what is seen is looked at: `node scripts/shot.mjs <folder> shot:<name>` in `apps/desktop` takes pictures
  of the interface over fixed data, headless. `npm run demo` serves the same.
- Nothing opens a window over the owner's desktop. Background jobs run hidden, interface checks run headless or on a
  hidden desktop, and GPU jobs take the shared lease. Light work runs while the owner uses the PC, heavy work when they
  are away.
- Wait for a background job by its notification, not by polling.

### Pull requests

- Every change that becomes a pull request has an issue before the work starts, and the pull request closes it
  (`project-board` skill).
- Never commit on main. Every change reaches main through a pull request of one coherent unit (`pull-request` skill).
- The agent merges its own pull request with a squash once CI passes, and deploys locally through the deployment gate.
- A small defect found during other work is fixed in the next pull request, not left for later.

### What never enters the repository

- It is public. It holds no source audio or video, model weights, application state, private paths, account names,
  e-mail addresses, credentials or their locations, or titles of works in the private test material.
- `gates/public_guard.py` checks every commit, and everything sent to GitHub goes through `gated-gh.cmd`. A new path is
  read for content, rights and privacy before it is added to `.publish-allow.json`.
- Never read, print or commit secrets, cookies or tokens.

## Skills

Skills live in `.agents/skills/`, and `.claude/skills/` points to them. Whenever a task matches one, use it.

- `pull-request`: starting a change, committing, opening a pull request, its review and CI, merging and cleaning up.
- `adr`: a decision settled, an approach turned down for good, or tidying `docs/adr/`.
- `project-board`: the issue of a change, work left for later, and the owner asking what is going on.
- `visual-debugging`: checking or changing how a screen looks.
- `speed-up`: making something faster or lighter, and measuring it.
- `docs`: a change to what a user does or sees, the README and the pages.
- `release`: building, installing or rolling back the application on this machine.
- `worktree-delegation`: handing part of the work to the local AI or another agent, and taking the result back.
