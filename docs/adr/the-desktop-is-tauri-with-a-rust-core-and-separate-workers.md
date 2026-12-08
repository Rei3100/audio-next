# The desktop is Tauri with a Rust core, and inference runs in separate processes

## Context

The application plays music all day on the owner's machine, holds a library of more than ten thousand tracks, and runs
models that fill the GPU and sometimes crash.

## Decision

React in WebView2 draws the interface, a Rust core owns playback, jobs, files and the database, and Python workers run
the models. Playback goes through WASAPI from a thread registered with MMCSS: under full CPU load a run without it
degraded badly, and one with it had no gap (2026-12-01).

The alternatives were turned down:

- **Electron.** It does the same with a heavier process beside the same core.
- **Qt with QML.** The interface would be built again in QML, and the terms of the modules it needs add cost.
- **pywebview with a Python core.** It is a heavier process for a player that runs all day, with no standard path for
  signed updates.
- **Wails in Go.** It splits the core between Go and the Rust audio code.
- **libmpv for playback.** Its joins across a change of format are not exact to the sample.
