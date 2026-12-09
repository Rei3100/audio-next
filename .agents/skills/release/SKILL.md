---
name: release
description: Build the application from main, try it, install it on this machine through the deployment gate, and go back to the version before it. Use when asked to install, update or roll back the application (インストール、入れて、更新して、実機に反映、リリース、元の版に戻す), or whether the installed one is current. Not for an ordinary pull request (pull-request).
---

# Installing the application

A change counts as finished for the owner only when it is in the application they open. The gate in
`C:\ProgramData\DevEnv\gates` selects what is installed: it takes only a bundle built from main, tried in full and
approved, and it keeps the version before it. Everything below runs hidden.

A bundle is the executable, the worker and the models together. Changed bytes are a new bundle, and start again at step 2.

## 1. Where it stands

`current.txt` in the deployment root (`AN_DEPLOY_ROOT`) names the installed bundle. Go on from the first step whose
result does not exist for the commit being installed.

## 2. Build

From a clean checkout of the main commit, with `CARGO_TARGET_DIR` outside it:

1. `npm run tauri -- build` in `apps/desktop`.
2. `scripts/build_worker_runtime.ps1 -CandidateSha <commit> -OutputDirectory <folder>` with the archives that
   `workers/separation/README.md` names.
3. Put them together in a new folder outside the checkout and the deployment root. It prints the worker's name.

   ```powershell
   python -I -B scripts/assemble_candidate.py --commit <commit> --exe <exe> --worker <worker folder> --models <models folder> --output <candidate>
   ```

4. Freeze it. An update adds `--rollback <the identity in current.txt>`.

   ```powershell
   python -I -B scripts/freeze_candidate.py --candidate <candidate> --commit <commit> --worker <worker name> --deploy-root $env:AN_DEPLOY_ROOT
   ```

## 3. Try it

On a copy, with `AN_EVIDENCE_DIR` a folder outside the checkout and `AN_ACCEPT_REAL_INPUT` a local recording the
owner has allowed for this:

```powershell
$exe = python -I -B scripts/freeze_candidate.py --candidate <candidate> --prepare-acceptance <empty folder>
python -B tests/acceptance/run_acceptance.py --exe $exe --deployed-worker
```

- WebView2 opens no window on the hidden desktop from an elevated session. From one, run
  `tests/acceptance/run_limited.ps1 -Exe $exe -EvidenceDir <folder> -RealInput <recording>` instead.
- Every stage passes, except a drop from Explorer, which cannot be tried this way.
- A failed run is run once more, whole, on a new copy. After two failures the defect is fixed on main first.
- `result.json` is never edited or put together from several runs. The evidence of a failed run is kept, and its copy goes
  with `--discard-acceptance-copy <the copy>` alone.
- The frozen candidate is never run or changed. Only the copy is.

Copy `result.json` into the candidate as `acceptance.json` and record it:

```powershell
python -I -B scripts/freeze_candidate.py --candidate <candidate> --record-acceptance --discard-acceptance-copy <the copy>
```

## 4. Approval

Another AI checks the build and the result of the trial for this bundle. The approvals are part of the installed gate, so
the owner, as administrator, installs the gate again from a current main commit (`gates/README.md`) with an approval file
that also keeps the installed version and the one before it:

```json
{"<bundle identity>": {"source_commit": "<commit>", "acceptance_sha256": "<hash>", "independent_review": true}}
```

An entry is written only after that check passed. Prepare the file and the exact command, see with `-WhatIf` that no tool
is `refused`, hand both to the owner, and go on with other work. The agent does not approve its own bundle.

## 5. Install

```powershell
pwsh -NoProfile -File scripts/deploy_local.ps1 -Candidate <candidate> -CheckOnly
pwsh -NoProfile -File scripts/deploy_local.ps1 -Candidate <candidate>
```

The gate keeps the selected version and the one before it and removes older ones. `-Recover` is for when the installed
version itself fails the check. Going back:

```powershell
pwsh -NoProfile -File scripts/deploy_local.ps1 -Rollback <the identity before>
```

## 6. Look at it

Start it hidden, see that it opens on the owner's library and plays, and quit it. Report the commit, what was tried and
what was not.
