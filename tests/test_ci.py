"""The text of a pull request is read as data and checked whole."""
import subprocess

from scripts import ci


def git(repo, *parts):
    return subprocess.run(["git", "-C", str(repo), "-c", "user.name=t", "-c", "user.email=t@example.invalid", *parts],
                          check=True, capture_output=True, text=True).stdout.strip()


def test_private_text_is_found_in_title_body_and_every_commit(tmp_path):
    private = "ghp_" + "a" * 36
    git(tmp_path, "init", "-q")
    git(tmp_path, "commit", "-q", "--allow-empty", "-m", "Base")
    base = git(tmp_path, "rev-parse", "HEAD")
    git(tmp_path, "commit", "-q", "--allow-empty", "-m", "Middle " + private)
    git(tmp_path, "commit", "-q", "--allow-empty", "-m", "Last")
    head = git(tmp_path, "rev-parse", "HEAD")

    def places(title, body, start):
        event = {"pull_request": {"title": title, "body": body, "base": {"sha": start}, "head": {"sha": head}}}
        return {finding["path"] for finding in ci.findings(event, tmp_path)}

    assert places("Clean $(echo x)", "Clean `echo x`", head) == set()
    assert places(private, "Clean", head) == {"<pr-title>"}
    assert places("Clean", private, head) == {"<pr-body>"}
    assert places("Clean", None, base) == {"<commit-metadata>"}


def test_a_first_push_checks_all_history():
    assert ci.revisions({"before": "0" * 40, "after": "a" * 40}) == ["a" * 40]
    assert ci.revisions({"before": "b" * 40, "after": "a" * 40}) == ["b" * 40 + ".." + "a" * 40]
