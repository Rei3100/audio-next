"""The cleanup removes only what can be made again and is no longer in use."""
import json
import os
import subprocess
import time

import pytest

from scripts import storage_sweep

LATER = time.time() + 10 * 86400


def write(path, text="x"):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


@pytest.fixture
def roots(tmp_path, monkeypatch):
    monkeypatch.delenv("CARGO_TARGET_DIR", raising=False)
    monkeypatch.setattr(storage_sweep, "merged_worktrees", lambda repo: [])
    work, deploy = tmp_path / "work", tmp_path / "deploy"
    (work / "env-build").mkdir(parents=True)
    write(deploy / "current.txt", "a" * 64)
    write(deploy / "releases" / ("a" * 64) / "bundle.json", json.dumps({"models": {"m": "1"}}))
    return work, deploy


def sweep(roots, now=LATER):
    return {row.get("path"): row["status"] for row in storage_sweep.sweep(*roots, None, apply=True, now=now)}


def test_only_old_regenerable_folders_go(roots, monkeypatch):
    work, _ = roots
    for name in ("pytest-old/a", "old-target/CACHEDIR.TAG", "used-target/CACHEDIR.TAG", "notes/a"):
        write(work / name)
    monkeypatch.setenv("CARGO_TARGET_DIR", str(work / "used-target"))
    assert set(sweep(roots, time.time()).values()) == {"kept"}
    assert set(sweep(roots).values()) == {"removed"}
    assert {child.name for child in work.iterdir()} == {"env-build", "notes", "used-target"}


def test_an_acceptance_copy_goes_only_when_its_models_are_installed(roots):
    work, deploy = roots
    for name, models in (("copy", {"m": "1"}), ("other-weights", {"m": "2"})):
        write(work / "env-build" / name / "releases" / ("b" * 64) / "bundle.json", json.dumps({"models": models}))
    write(work / "env-build" / "with-notes" / "releases" / ("b" * 64) / "bundle.json", json.dumps({"models": {}}))
    write(work / "env-build" / "with-notes" / "notes.md")
    sweep(roots)
    assert {child.name for child in (work / "env-build").iterdir()} == {"other-weights", "with-notes"}


@pytest.mark.skipif(os.name != "nt", reason="junctions are a Windows feature")
def test_a_folder_with_a_junction_stays_and_so_does_its_target(roots, tmp_path):
    work, _ = roots
    write(tmp_path / "precious" / "a")
    (work / "pytest-old").mkdir()
    subprocess.run(["cmd", "/c", "mklink", "/J", str(work / "pytest-old" / "link"), str(tmp_path / "precious")],
                   check=True, capture_output=True)
    assert sweep(roots) == {str(work / "pytest-old"): "kept"}
    assert (tmp_path / "precious" / "a").is_file()


def test_a_worktree_goes_only_clean_and_merged(tmp_path, monkeypatch):
    repo = tmp_path / "repo"

    def git(*parts, at=repo):
        return subprocess.run(["git", "-C", str(at), "-c", "user.name=t", "-c", "user.email=t@example.invalid",
                               *parts], check=True, capture_output=True, text=True).stdout.strip()

    repo.mkdir()
    git("init", "-q", "-b", "main")
    write(repo / ".gitignore", "node_modules/\n.state/\n")
    git("add", ".gitignore")
    git("commit", "-q", "-m", "Base")
    git("remote", "add", "origin", "https://example.invalid/r.git")
    git("update-ref", "refs/remotes/origin/main", "HEAD")
    for name in ("squashed", "moved-on", "dirty", "ignored", "unmerged"):
        git("worktree", "add", "-q", "-b", name, str(tmp_path / name))
        git("commit", "-q", "--allow-empty", "-m", name, at=tmp_path / name)
    write(tmp_path / "dirty" / "new.txt")
    write(tmp_path / "ignored" / ".state" / "kept.json")
    write(tmp_path / "squashed" / "node_modules" / "a")
    heads = {name: git("rev-parse", name) for name in ("squashed", "moved-on", "dirty", "ignored")}
    git("commit", "-q", "--allow-empty", "-m", "More", at=tmp_path / "moved-on")
    real = storage_sweep.run
    monkeypatch.setattr(storage_sweep, "run", lambda *argv: json.dumps(
        [{"headRefName": name, "headRefOid": oid} for name, oid in heads.items()]) if argv[0] == "gh" else real(*argv))
    assert [path.name for path in storage_sweep.merged_worktrees(repo)] == ["squashed"]
