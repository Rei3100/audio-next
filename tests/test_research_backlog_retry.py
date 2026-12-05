import json

from scripts import research_backlog as backlog


class FakeQueue:
    def __init__(self):
        self.added = []

    def jobs(self):
        return []

    def add(self, jobs):
        self.added.extend(jobs)


def records(state, rows):
    (state / backlog.RECORDS).write_text(json.dumps(rows), encoding="utf-8")


def test_refill_remembers_each_started_topic_by_job_id(tmp_path):
    backlog.add_topics(tmp_path, ["First Public Topic", "Second public topic"])
    queue = FakeQueue()
    assert backlog.refill(queue, tmp_path, below=6, count=4) == 2
    started = backlog.read_backlog(tmp_path)["started"]
    assert started == {
        "research-open-00000": {"topic": "First Public Topic", "depth": 0},
        "research-open-00001": {"topic": "Second public topic", "depth": 0},
    }


def test_a_failed_topic_returns_to_the_front_of_the_backlog_once(tmp_path):
    backlog.add_topics(tmp_path, ["First public topic", "Second public topic", "Third public topic"])
    backlog.refill(FakeQueue(), tmp_path, below=6, count=2)
    records(tmp_path, [
        {"id": "research-open-00000", "status": "FAIL", "requeued": False},
        {"id": "research-open-00001", "status": "PASS", "requeued": False},
    ])
    assert backlog.return_failed(tmp_path) == 1
    data = backlog.read_backlog(tmp_path)
    assert data["pending"][0] == {"topic": "First public topic", "depth": 0, "origin": "retry"}
    assert [item["topic"] for item in data["pending"]] == ["First public topic", "Third public topic"]
    # The same failed record is handled once.
    assert backlog.return_failed(tmp_path) == 0

    # The retry runs under a new job id; when it fails too, the topic is not returned again.
    queue = FakeQueue()
    backlog.refill(queue, tmp_path, below=6, count=1)
    retry_id = queue.added[0]["id"]
    assert retry_id == "research-open-00002" and queue.added[0]["topic"] == "First public topic"
    records(tmp_path, [{"id": retry_id, "status": "FAIL", "requeued": False}])
    assert backlog.return_failed(tmp_path) == 0
    assert [item["topic"] for item in backlog.read_backlog(tmp_path)["pending"]] == ["Third public topic"]


def test_only_final_failures_of_open_research_are_returned(tmp_path):
    backlog.add_topics(tmp_path, ["First public topic"])
    backlog.refill(FakeQueue(), tmp_path, below=6, count=1)
    records(tmp_path, [
        {"id": "research-open-00000", "status": "REQUEUED", "requeued": True},
        {"id": "research-open-00000", "status": "UNKNOWN", "requeued": False},
        {"id": "research-open-00099", "status": "FAIL", "requeued": False},
        {"id": "research-mcp-latest", "status": "FAIL", "requeued": False},
    ])
    assert backlog.return_failed(tmp_path) == 0
    assert backlog.read_backlog(tmp_path)["pending"] == []


def test_missing_or_unreadable_records_return_nothing(tmp_path):
    assert backlog.return_failed(tmp_path) == 0
    (tmp_path / backlog.RECORDS).write_text("not json", encoding="utf-8")
    assert backlog.return_failed(tmp_path) == 0


def test_refill_returns_failed_topics_before_choosing_new_ones(tmp_path):
    backlog.add_topics(tmp_path, ["First public topic", "Second public topic"])
    backlog.refill(FakeQueue(), tmp_path, below=6, count=1)
    records(tmp_path, [{"id": "research-open-00000", "status": "FAIL", "requeued": False}])
    queue = FakeQueue()
    backlog.refill(queue, tmp_path, below=6, count=1)
    assert queue.added[0]["topic"] == "First public topic"
