# The application is installed into one folder by a script

## Context

The installed application is an executable, a worker and models. A change is finished for the owner only when it is in
the application they open.

## Decision

A script builds the application from a checkout of main, checks every model file against its pin in `models.toml`, and
installs the executable with `worker\` and `models\` beside it into `%LOCALAPPDATA%\Programs\audio-next`, for the
current user and without administrator rights. The application finds its worker and models beside its executable
unless `AN_WORKER_PYTHON` or `AN_MODELS_DIR` name others. The agent installs, checks the application on a hidden
desktop and quits it.

The alternatives were turned down:

- **A gate that approves, freezes and accepts a bundle before switching the installed release.** It was never used
  to install anything, and every step of it stood between a merged change and the owner.
- **Versioned release folders selected by a marker file.** One folder is enough while there is one installed version;
  going back is installing an earlier commit again.

## Consequences

A model file that differs from its pin stops the install before anything is replaced. Going back to an earlier version
needs a build of that commit.
