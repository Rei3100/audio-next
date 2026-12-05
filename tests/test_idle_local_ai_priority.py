import pytest

from scripts import idle_local_ai as subject


def make(ident, priority=None):
    job = {"id": ident, "kind": "multi-file-change", "engine": "strata", "model": "coder",
           "input": {"prompt": "Change one file", "files": []}, "outputs": ["draft.txt"], "check": {"argv": ["check"]}}
    if priority is not None:
        job["priority"] = priority
    return job


def test_jobs_run_in_priority_order_and_keep_the_added_order_within_a_priority(tmp_path, monkeypatch):
    seeds = tmp_path / "seeds.json"
    subject.json_write(seeds, [])
    monkeypatch.setattr(subject, "SEEDS", seeds)
    queue = subject.Queue(tmp_path)
    queue.add([make("plain-a"), make("speed", 0), make("late", 90), make("plain-b"), make("fewer-failures", 20)])
    assert [job["id"] for job in queue.jobs()] == ["speed", "fewer-failures", "plain-a", "plain-b", "late"]
    # The stored order stays as added; only the order the runner takes them in changes.
    assert [job["id"] for job in subject.json_read(queue.path)] == ["plain-a", "speed", "late", "plain-b", "fewer-failures"]


@pytest.mark.parametrize("value", [-1, 101, True, "1", 1.5])
def test_priority_is_a_whole_number_from_0_to_100(value):
    subject.validate(make("ok", 0))
    subject.validate(make("ok", 100))
    with pytest.raises(ValueError, match="priority"):
        subject.validate(make("bad", value))
