# Original media files are never written

## Context

Tags, regions and processed versions change over time, and later work compares and reproduces results from the
original bytes.

## Decision

Imported media is read-only. Corrections live in the catalogue, processing writes to a directory of its own, and each
result is registered with where it came from.

The alternatives were turned down:

- **Writing tags back in place.** Other tools would see corrections at once, but the bytes and their hash change.
- **Replacing the source with its processed version.** It saves space and loses the input needed to compare or
  reproduce the result.

## Consequences

Sharing a correction with another tool takes an exported file or a sidecar.
