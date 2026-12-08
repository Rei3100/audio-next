# Installing the application is decided apart from merging

## Context

CI checks source changes. The installed application is an executable, a worker and models selected together, which CI
does not run.

## Decision

CI decides whether a change reaches `main`. A separate local gate verifies the integrated source, the candidate bundle
and its acceptance receipt before it switches the installed release, and keeps the bundle it replaced for a rollback.

The alternatives were turned down:

- **Installing whenever CI passes.** An application nobody ran would replace the one in daily use.
- **Requiring an installable bundle for every merge.** Merging would wait for local packaging even when nothing is to
  be installed.

## Consequences

Development goes on while the owner keeps a working application and a way back.
