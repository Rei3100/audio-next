# What the owner wants

This page holds what the owner wants of the product. What is left to build is in the open issues:
the owner's word comes first, then what the others build on. It is not a closed list: capabilities nobody asked for are
added when they save the owner's time or stress.

## What it is for

- All audio activities in one application.
- Replace the current tools.
- Enable activities the owner avoids because they are tedious.
- Any input accepted.
- Music understood as relations.
- Listening versions created.
- The original purpose of extracting music from finished video kept.
- Artwork quality taken seriously.
- Listening and work time separated.
- Quality, speed, lightness and UI pursued together.
- Decisions delegable with visible reasons.
- Results improve later but never change silently.
- Unresolved parts shown honestly.
- The owner's preferences never become other users' defaults.

Judge typography, layout and visual finish together with how long tasks take, how much attention they demand and how easy they are to complete. A restrained visual style is suitable when the interface feels considered and helps users with the task at hand.

Existing tools (the old LSS, DSRE, yt-dlp front ends and similar) are material: a part is taken over only where that is
less work and sound. Everything else is built here.

## Principles that every capability follows

- One asset model under everything: work, song, recording, release, track, file, region (time range), derived version and its provenance are separate identities. Every capability reads and writes the same identities, so a selection made in one screen opens in any other without re-entry.
- Originals are read-only. Tag corrections, regions, edits, chosen versions and processing results live in the catalogue or in derived files. Export writes new files and records the settings used. Users can choose audio and image formats based on sound or image quality, file size and compatibility with the intended use.
- Observation, inference and external fact are stored apart. UNKNOWN is shown as unknown with what would settle it.
- Listening is never interrupted by work. Heavy jobs run beside playback, record their inputs and settings, survive restart, and finish only when the output is stored and registered.
- External lookups, downloads and submissions are explicit, visible permissions. Audio never leaves the machine for analysis.
- Each user can follow the system appearance or choose a light or dark theme. The application saves the choice locally for that user.

## Wishes about single capabilities

- **Recordings:** from a recording, users can browse its work, the scenes where it occurs and contributors by credited
  role. The evidence for each credit is kept, and missing or unverified links are shown as such.
- **Tags and artwork:** many tracks are edited at once, with keep, replace or delete for mixed values and a preview
  before applying. Local images and images found through approved lookups are compared at equal zoom, with the source and
  estimated detail of each visible. The edition's artwork is kept beside the one chosen for listening.
- **Repair and listening versions:** recommendations keep the musical qualities the owner values, including a distinctive
  arrangement or performance. Each part of a listening version keeps its provenance, and a deliberate rearrangement is a
  derived version of its own.
- **Lyrics and speech:** searchable words link to the recording, version and interval where they are heard. Who sings
  each interval carries its source or is marked as an inference, and stays open when uncertain.
- **Cues without a release:** a title comes from the scene, and an official title replaces it.
- **Generated sound** is always marked as created, never as original.

## Released music in extraction

- What decides extraction is whether the wanted recording is already available as the same clean recording, not whether it has vocals, played in an opening or ending, or has a soundtrack-like title.
- A program usage made only of a released recording is that recording, however the program edited it: a section, shortened, cut and rejoined, looped, faded or reordered. The product identifies it, records which parts of the release were used, and reports it as released and not extracted.
- Material the release does not contain keeps its extraction value: program-only intros, outros and bridges, partial replacements, altered mixes, versions with a part muted or added, reprises, vocal variants, alternate performances, layered unreleased cues and any unresolved region.
- A shared motif with a changed arrangement is related, not the same recording. A partial match is a fact about its own span only.
- A second piece mixed into a cue spoils it more than a trace of dialogue does.
- The owner's own earlier extractions may serve as references. They are not the truth to match.
- Two pieces sounding at once, or a crossfade or medley from one into another, are two musical identities, never one cue.
- Repetition within a program fixes a cue's extent and where to extract it from; it is not evidence that the recording is wanted music.
