"""Remove what development left behind and can make again.

Usage: python -B scripts/storage_sweep.py [--apply]

Without --apply it only says what it would remove. It removes, once nothing in it was written for three days:
- a worktree with nothing but committed work and files a tool writes again, whose commit is on main or is the head of a merged pull request;
- a Cargo target folder that CARGO_TARGET_DIR does not name, and the temporary folders of tests, in the work root (LSS_WORK_ROOT);
- an unpacked copy of the application made for acceptance whose models the installed application also holds.

A folder that holds a link or a junction is kept, because removing it could reach what the link points to.
One line per removal goes to storage-sweep.jsonl in the development state root.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]

IDLE_DAYS = 3
GATE_MANIFEST = Path(r"C:\ProgramData\DevEnv\gates\gates-manifest.json")
TEST_OUTPUT = re.compile(r"pytest-.+|.+-pytest-.*[0-9a-f]{32}|an-diag-[a-z0-9_]{8}")
# What Git ignores and a tool writes again. Anything else Git ignores may exist only there, so it keeps its worktree.
REGENERABLE = {"__pycache__", ".pytest_cache", ".cache", "node_modules", "dist", "build", "target", "gen"}
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def run(*argv):
    return subprocess.run(argv, check=True, capture_output=True, text=True, encoding="utf-8", timeout=120,
                          creationflags=NO_WINDOW).stdout


def linked(info):
    return stat.S_ISLNK(info.st_mode) or bool(getattr(info, "st_file_attributes", 0)
                                              & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0))


def inspect(path):
    """The size of a folder and its newest change. Raises ValueError for a link anywhere in it."""
    info = os.lstat(path)
    if linked(info):
        raise ValueError(f"holds a link: {path}")
    size, newest = info.st_size, info.st_mtime
    if stat.S_ISDIR(info.st_mode):
        for child in os.scandir(path):
            child_size, child_newest = inspect(child.path)
            size, newest = size + child_size, max(newest, child_newest)
    return size, newest


def only_regenerable(worktree):
    entries = run("git", "-c", "core.quotePath=false", "-C", str(worktree), "status", "--porcelain", "--ignored", "-z")
    return all(entry.startswith("!! ") and (entry.endswith(".log") or REGENERABLE & set(Path(entry[3:]).parts))
               for entry in entries.split("\0") if entry)


def merged_worktrees(repo):
    """The linked worktrees that hold nothing main does not have."""
    merged = {pr["headRefName"]: pr["headRefOid"] for pr in json.loads(run(
        "gh", "pr", "list", "--repo", run("git", "-C", str(repo), "remote", "get-url", "origin").strip(),
        "--state", "merged", "--limit", "1000", "--json", "headRefName,headRefOid"))}
    for block in run("git", "-C", str(repo), "worktree", "list", "--porcelain").strip().split("\n\n")[1:]:
        fields = dict(line.partition(" ")[::2] for line in block.splitlines())
        path, branch = Path(fields["worktree"]), fields.get("branch", "").removeprefix("refs/heads/")
        # The desktop app makes and removes the worktrees in .claude.
        if not path.is_dir() or not branch or "locked" in fields or ".claude" in path.parts:
            continue
        on_main = subprocess.run(["git", "-C", str(repo), "merge-base", "--is-ancestor", fields["HEAD"],
                                  "origin/main"], capture_output=True, creationflags=NO_WINDOW).returncode == 0
        if (on_main or merged.get(branch) == fields["HEAD"]) and only_regenerable(path):
            yield path


def test_outputs(work):
    in_use = os.environ.get("CARGO_TARGET_DIR", "")
    for parent in (work, work / "temp", work / "env-build"):
        if parent.is_dir() and not linked(os.lstat(parent)):
            for child in parent.iterdir():
                target = (child / "CACHEDIR.TAG").is_file() and os.path.normcase(child) != os.path.normcase(in_use)
                if child.is_dir() and (target or TEST_OUTPUT.fullmatch(child.name)):
                    yield child


def bundle(folder):
    """The bundle.json of a folder that holds one unpacked release and nothing else, or None."""
    releases = folder / "releases"
    if not releases.is_dir() or [child.name for child in folder.iterdir()] != ["releases"]:
        return None
    names = list(releases.iterdir())
    if len(names) != 1 or not re.fullmatch(r"[0-9a-f]{64}", names[0].name):
        return None
    manifest = names[0] / "bundle.json"
    return json.loads(manifest.read_text(encoding="utf-8-sig")) if manifest.is_file() else None


def acceptance_copies(work, deploy_root):
    current = (deploy_root / "current.txt").read_text(encoding="utf-8-sig").strip()
    installed = json.loads((deploy_root / "releases" / current / "bundle.json").read_text(encoding="utf-8-sig"))
    for folder in (work / "env-build").iterdir():
        held = bundle(folder) if folder.is_dir() and not linked(os.lstat(folder)) else None
        if held and held["models"].items() <= installed["models"].items():
            yield folder


def remove(path):
    def writable(function, name, _):
        os.chmod(name, stat.S_IWRITE)
        function(name)

    shutil.rmtree(path, onerror=writable)


def sweep(work, deploy_root, repo, *, apply, now=None):
    """Yield one row per folder that may be removed."""
    now = time.time() if now is None else now
    found = [("worktree", lambda: merged_worktrees(repo)), ("test output", lambda: test_outputs(work)),
             ("acceptance copy", lambda: acceptance_copies(work, deploy_root))]
    for kind, paths in found:
        try:
            candidates = list(paths())
        except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
            yield {"kind": kind, "status": "error", "reason": str(error)}
            continue
        for path in candidates:
            row = {"kind": kind, "path": str(path)}
            try:
                # An unreadable or linked folder stays; the row says why.
                size, newest = inspect(path)
                row["bytes"] = size
                if now - newest < IDLE_DAYS * 86400:
                    yield row | {"status": "kept", "reason": "changed recently"}
                    continue
                if apply and kind == "worktree":
                    run("git", "-C", str(repo), "worktree", "remove", str(path))
                elif apply:
                    remove(path)
                yield row | {"status": "removed" if apply else "would remove"}
            except (ValueError, PermissionError) as error:
                # A test that ran under the agent's sandbox account leaves folders that this account cannot read.
                yield row | {"status": "kept", "reason": str(error)}
            except (OSError, subprocess.SubprocessError) as error:
                yield row | {"status": "error", "reason": str(error)}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args(argv)
    work, state = Path(os.environ["LSS_WORK_ROOT"]), Path(os.environ["LSS_DEV_STATE"])
    deploy_root = Path(json.loads(GATE_MANIFEST.read_text(encoding="utf-8-sig"))["deploy_root"])
    failed = False
    with (state / "storage-sweep.jsonl").open("a", encoding="utf-8") as log:
        for row in sweep(work, deploy_root, ROOT, apply=args.apply):
            failed |= row["status"] == "error"
            line = json.dumps({"at": datetime.now(timezone.utc).isoformat(timespec="seconds")} | row)
            if args.apply and row["status"] != "kept":
                log.write(line + "\n")
            if sys.stdout is not None:
                print(line)
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
