"""Turn idle local AI open research findings (JSON Lines) into a Markdown digest.

Usage:
    python scripts/research_digest.py --findings PATH --out PATH

Reads a JSON Lines file where each line is an object with keys:
  at, topic, depth, model, summary, findings (list of {claim, sources}),
  follow_up_topics.  Writes a single readable Markdown document.
"""

import json
import os
import re
import sys


def _normalize(text):
    """Replace each run of line breaks and the spaces around it with one space."""
    return re.sub(r'[ ]*[\r\n][ \r\n]*', ' ', text)


def _topic_key(topic):
    """Case-insensitive, whitespace-collapsed key for topic deduplication."""
    return re.sub(r'\s+', ' ', topic).lower()


def digest(entries):
    """Return a Markdown digest string from a list of entry dicts."""
    # Keep only the latest entry (largest at string) per topic
    best = {}
    for entry in entries:
        key = _topic_key(entry["topic"])
        if key not in best or entry["at"] > best[key]["at"]:
            best[key] = entry

    # Order topics newest first
    kept = sorted(best.values(), key=lambda e: e["at"], reverse=True)

    # Count stats over kept entries
    n_topics = len(kept)
    m_findings = sum(len(e["findings"]) for e in kept)
    all_sources = set()
    for e in kept:
        for f in e["findings"]:
            for s in f["sources"]:
                all_sources.add(s)
    k_sources = len(all_sources)

    lines = []
    lines.append("# Open research findings")
    lines.append("")
    lines.append(f"{n_topics} topics, {m_findings} findings, {k_sources} distinct sources.")
    lines.append("")

    for i, entry in enumerate(kept):
        topic = _normalize(entry["topic"])
        lines.append(f"## {topic}")
        lines.append(f"Model {entry['model']}, depth {entry['depth']}, {entry['at']}")
        lines.append(_normalize(entry["summary"]))
        for f in entry["findings"]:
            claim = _normalize(f["claim"])
            urls = ", ".join(f"<{s}>" for s in f["sources"])
            lines.append(f"- {claim} ({urls})")
        if entry.get("follow_up_topics"):
            lines.append("Follow-up topics:")
            for t in entry["follow_up_topics"]:
                lines.append(f"- {_normalize(t)}")
        if i < len(kept) - 1:
            lines.append("")

    return "\n".join(lines) + "\n"


def main(argv=None):
    """CLI entry point: read findings JSONL, write digest Markdown."""
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--findings", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args(argv)

    entries = []
    with open(args.findings, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError:
                continue
            entries.append(obj)

    text = digest(entries)

    out_dir = os.path.dirname(args.out)
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)

    with open(args.out, "w", encoding="utf-8") as fh:
        fh.write(text)

    # Print the same counts the digest states, after repeated topics are merged.
    print(text.splitlines()[2])

    return 0


if __name__ == "__main__":
    sys.exit(main())
