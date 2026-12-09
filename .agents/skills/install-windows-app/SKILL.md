---
name: install-windows-app
description: How to build the application on this Windows 11 machine, install it for the current user into one folder, launch it on a hidden desktop, check it over CDP, and quit it. Use when asked to install, update or put a change into the application the owner opens (インストール、入れて、更新して、実機に反映), to check whether the installed application is current, or to drive the installed application over CDP for a check. Not for an ordinary pull request (pull-request), unit tests, or a screen picture over fixed data (visual-debugging).
---

# Installing on Windows

A change counts as finished for the owner only when it is in the application they open: build it, install it, check it
on the real machine, and quit the application you launched. The application is not signed, so there is no signing step.

Run everything in PowerShell 7 from the root of a checkout of main.

## Steps

1. Get the prerequisites in place. The checks AGENTS.md lists for the change pass, and the change is on main. Note the
   short commit hash for the report.
2. Have the worker inputs ready for `--build`: `AN_PYTHON_ARCHIVE`, `AN_FFMPEG_BIN` and, when the pinned MSST
   definitions are not in the checkout, `AN_MSST_ARCHIVE`, as `workers/separation/README.md` describes. The model files
   are in the folder `AN_MODELS_DIR` names, or pass `--models`.
3. Build and install.

   ```powershell
   python -B .agents/skills/install-windows-app/scripts/install.py --build --replace-running --launch --cdp
   ```

   - `--build` runs `npm run tauri -- build` in `apps/desktop` and builds the worker runtime. Without it, the
     executable in the Cargo target folder and the worker already built for this commit are used.
   - Every model file is checked against its size and SHA-256 in `models.toml`, and the new install is assembled
     beside the old one and swapped in only when it is complete. A mismatch or a failed copy stops the install and
     leaves the installed application as it was.
   - `--replace-running` stops a running `audio-next.exe` first. Without it, the script stops when the application is
     running. Closing the window only hides it in the tray, so the application is stopped with `taskkill /F`; the worker
     stops with it.
   - The application goes into `%LOCALAPPDATA%\Programs\audio-next` with `worker\` and `models\` beside the
     executable, and gets a Start menu shortcut. No administrator rights are needed.
   - `--launch` starts the installed application on a hidden desktop, never on the owner's.
   - `--cdp` (only with `--launch`) opens the DevTools protocol on `127.0.0.1:9222`. While the port is open, any process
     on the machine can drive the application, so pass it only for a check and quit afterwards (step 5).
4. Check it. Drive it over port 9222 with `tests/acceptance/cdp.py`, or run the whole acceptance check against the
   installed executable with the worker beside it:

   ```powershell
   pwsh -NoProfile -File tests/acceptance/run_limited.ps1 -Exe "$env:LOCALAPPDATA\Programs\audio-next\audio-next.exe" -EvidenceDir <folder> -RealInput <file>
   ```

5. Quit the application when the check is done.

   ```powershell
   python -B .agents/skills/install-windows-app/scripts/install.py --quit
   ```

6. Report the commit you installed, what the check showed, what you did not check, and that you quit the application.

## Notes

- The library, history and settings live in `%APPDATA%\local.audio-next`; installing over an older version keeps them.
- `AN_WORKER_PYTHON` and `AN_MODELS_DIR` win over the folders beside the executable, so a development run can use
  another worker or models while the installed one stays.
- To go back to an earlier version, check out its commit and install again.
