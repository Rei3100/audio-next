# The gates

The gates check what leaves this machine and what is installed on it. Their Python uses only the standard library.
The copies that run are in `C:\ProgramData\DevEnv\gates`, which only an administrator can change.

| Gate | What it does |
|---|---|
| `public_guard.py` | reads a commit, the index or the working tree and refuses anything private |
| `gated-gh.cmd` | the only way to GitHub: inspects every title, body and commit, then sends it to the one repository |
| `deploy-gated.cmd` | checks a release candidate and selects it as the installed application |
| `surface_scan.py` | looks through what the public repository already shows |

## Checking what is published

```powershell
python -I -B gates/public_guard.py --repo .
python -I -B gates/public_guard.py --repo . --staged
python -I -B gates/public_guard.py --repo . --tree-ish <commit>
```

It exits with 0 when it found nothing, 1 when it found something and 2 when it could not look; anything but 0 stops the
publication. A finding names the path, the rule and the line, and never shows the text that matched. The Git hooks run it
before a commit and before a push: `git config --local core.hooksPath .githooks`.

- **The private words** are in a list outside the repository, named by `DEVENV_PUBLISH_DENYLIST` or found as
  `publish-denylist.txt` under `DEVENV_PRIVATE_ROOT`. Without the list nothing is published. Never show its contents.
- **The files that may be published** are in `.publish-allow.json`. Code is registered once by its path under
  `reviewed_code_paths`. A document, an image, a setting or third-party material is approved by the hash of its content
  under `approved_paths`, and again after every change.
- It does not judge rights, licenses, the meaning of a text, or what is inside an image or an archive.

## Sending to GitHub

Set `DEVENV_REPO_ROOT` (or `LSS_REPO_ROOT`) to the checkout and `DEVENV_AGENT_BRANCH` (or `LSS_AGENT_BRANCH`) to its
branch, `claude/…` or `codex/…`. Issues and comments need no branch.

```powershell
gated-gh.cmd push
gated-gh.cmd pr-create --title "<sentence>" --body-file <file>
gated-gh.cmd pr-comment --pr <n> --body-file <file>
gated-gh.cmd issue-create --title "<sentence>" --body-file <file>
gated-gh.cmd issue-comment --issue <n> --body-file <file>
gated-gh.cmd issue-edit --issue <n> --add-label <label>
gated-gh.cmd issue-close --issue <n> --reason-file <file>
```

`gated-gh.cmd --help` lists the rest. `--dry-run` before the operation prints what would be sent.

## Installing the gates

An administrator installs them with PowerShell 7 from a checkout of the main commit being installed, after verifying
that commit through another channel than the checkout. `-WhatIf` shows
what would happen without changing anything.

```powershell
./gates/install_gates.ps1 -TrustedMain <commit> -Repository <checkout> -DeployRoot <folder> -ApprovalFile <file> -Python <python.exe>
```

- `-Target` is a new folder. To replace the installed copy, rename `gates` to `gates-<old commit>` and install in its
  place; to go back, rename them back. `C:\ProgramData\DevEnv` is writable by Administrators and SYSTEM alone.
- The installer records where `git.exe`, `gh.exe` and `python.exe` are, so they have to be copies that only an
  administrator can change, and the gates are installed again when Git or GitHub CLI is updated.
- The Start menu starts the application with that `pythonw.exe` and
  `-I -B "<gates>\deploy_gated.py" --installed --launch`, with `--diagnostic` for the diagnostic one.
- The gates prevent mistakes. They do not isolate other programs running under the same Windows account, and they do not
  check who can write to the deployment root: the administrator restricts that with its ACLs.
