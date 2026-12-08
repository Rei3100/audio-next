"""Check the text a pull request publishes: its title, its body and the messages of its commits.

Usage, on Actions: python scripts/ci.py public-metadata
DEVENV_CI_REPO (or LSS_CI_REPO) names the checkout whose commits are read.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from gates import protected_env
from gates.public_guard import Reporter


def revisions(event):
    """The commits the event publishes, as arguments of git rev-list."""
    if "pull_request" in event:
        base, head = event["pull_request"]["base"]["sha"], event["pull_request"]["head"]["sha"]
    else:
        base, head = event["before"], event["after"]
    return [head] if base == "0" * 40 else [base + ".." + head]


def findings(event, repo):
    def git(*parts):
        return subprocess.run(["git", "-C", str(repo), *parts], check=True, capture_output=True).stdout.decode()

    reporter = Reporter([])
    pr = event.get("pull_request", {})
    reporter.text("<pr-title>", pr.get("title") or "")
    reporter.text("<pr-body>", pr.get("body") or "")
    for revision in git("rev-list", *revisions(event)).split():
        reporter.text("<commit-metadata>", git("show", "-s", "--format=%B", revision))
    return reporter.findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("public-metadata",))
    parser.parse_args()
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    found = findings(event, protected_env.get("CI_REPO", default=ROOT))
    print(json.dumps({"findings": found}))
    return int(bool(found))


if __name__ == "__main__":
    raise SystemExit(main())
