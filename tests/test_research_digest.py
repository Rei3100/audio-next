import json

from scripts import research_digest as digest

A = {"at": "2026-12-05T10:00:00+00:00", "topic": "Speculative decoding in llama.cpp", "depth": 0,
     "model": "coder@abc", "summary": "Draft models speed up\ndecoding.",
     "findings": [{"claim": "Draft models help", "sources": ["https://a.example/1", "https://a.example/2"]},
                  {"claim": "MTP heads exist", "sources": ["https://b.example/"]}],
     "follow_up_topics": ["Which draft model fits Qwen"]}
B = {"at": "2026-12-06T09:00:00+00:00", "topic": "Vocal separation models", "depth": 1, "model": "general@def",
     "summary": "Band-split models lead.", "findings": [{"claim": "BS-RoFormer leads", "sources": ["https://c.example/"]}],
     "follow_up_topics": []}


def test_digest_lists_topics_newest_first_with_cited_sources():
    text = digest.digest([A, B])
    assert text.startswith("# Open research findings\n")
    assert "2 topics, 3 findings, 4 distinct sources." in text
    assert text.index("## Vocal separation models") < text.index("## Speculative decoding in llama.cpp")
    assert "Model general@def, depth 1, 2026-12-06T09:00:00+00:00" in text
    assert "Draft models speed up decoding." in text
    assert "- Draft models help (<https://a.example/1>, <https://a.example/2>)" in text
    assert "Follow-up topics:\n- Which draft model fits Qwen" in text
    section = text[text.index("## Vocal separation models"):text.index("## Speculative decoding")]
    assert "Follow-up topics" not in section


def test_a_repeated_topic_keeps_only_its_latest_entry():
    newer = dict(A, at="2026-12-07T00:00:00+00:00", summary="Newer summary.", topic="speculative  decoding in LLAMA.cpp")
    text = digest.digest([A, B, newer])
    assert text.count("## ") == 2
    assert "Newer summary." in text and "Draft models speed up" not in text
    assert text.index("## speculative  decoding in LLAMA.cpp") < text.index("## Vocal separation models")


def test_line_breaks_in_answers_do_not_break_the_markdown():
    entry = dict(B, topic="Two\nlines", findings=[{"claim": "a\n\nb", "sources": ["https://c.example/"]}])
    text = digest.digest([entry])
    assert "## Two lines" in text and "- a b (<https://c.example/>)" in text


def test_main_writes_the_digest_and_skips_damaged_lines(tmp_path, capsys):
    findings = tmp_path / "findings.jsonl"
    findings.write_text(json.dumps(A) + "\nnot json\n\n" + json.dumps(B) + "\n", encoding="utf-8")
    out = tmp_path / "out" / "digest.md"
    assert digest.main(["--findings", str(findings), "--out", str(out)]) == 0
    assert out.read_text(encoding="utf-8") == digest.digest([A, B])
    assert "2 topics" in capsys.readouterr().out


def test_an_empty_findings_file_gives_an_empty_digest(tmp_path):
    findings = tmp_path / "findings.jsonl"
    findings.write_text("", encoding="utf-8")
    out = tmp_path / "digest.md"
    assert digest.main(["--findings", str(findings), "--out", str(out)]) == 0
    assert "0 topics, 0 findings, 0 distinct sources." in out.read_text(encoding="utf-8")


def test_main_prints_the_counts_after_repeated_topics_are_merged(tmp_path, capsys):
    newer = dict(A, at="2026-12-07T00:00:00+00:00", summary="Windows\r\nline breaks.")
    findings = tmp_path / "findings.jsonl"
    findings.write_text("\n".join(json.dumps(e) for e in (A, B, newer)) + "\n", encoding="utf-8")
    out = tmp_path / "digest.md"
    assert digest.main(["--findings", str(findings), "--out", str(out)]) == 0
    assert capsys.readouterr().out == "2 topics, 3 findings, 4 distinct sources.\n"
    assert "Windows line breaks." in out.read_text(encoding="utf-8")
