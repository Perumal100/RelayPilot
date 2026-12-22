from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

from .models import RunResult


_HISTORY_SCAN_BYTES = 1024 * 1024
_HISTORY_CHUNK_BYTES = 8192


class RunHistory:
    """Local-only JSONL history; it deliberately redacts common secret-bearing fragments."""

    def __init__(self, path: Path) -> None:
        self.path = path

    def append(self, command: str, result: RunResult) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        record = {
            "at": datetime.now(timezone.utc).isoformat(),
            "command": _redact(command),
            "state": result.state.value,
            "reason": _redact(result.reason or ""),
            "evidence": [_redact(event.evidence) for event in result.events if event.evidence],
        }
        with self.path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")

    def recent(self, limit: int = 20) -> list[dict[str, object]]:
        if limit <= 0 or not self.path.exists():
            return []
        records: list[dict[str, object]] = []
        pending = b""
        with self.path.open("rb") as handle:
            handle.seek(0, 2)
            position = handle.tell()
            remaining = min(position, _HISTORY_SCAN_BYTES)
            while position > 0 and remaining > 0 and len(records) < limit:
                size = min(position, remaining, _HISTORY_CHUNK_BYTES)
                position -= size
                remaining -= size
                handle.seek(position)
                pieces = (handle.read(size) + pending).split(b"\n")
                pending = pieces[0]
                for line in reversed(pieces[1:]):
                    record = _parse_record(line)
                    if record is not None:
                        records.append(record)
                    if len(records) >= limit:
                        break
            if position == 0 and len(records) < limit:
                record = _parse_record(pending)
                if record is not None:
                    records.append(record)
        return records


def _parse_record(line: bytes) -> dict[str, object] | None:
    if not line.strip():
        return None
    try:
        record = json.loads(line.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    if not isinstance(record, dict) or not all(isinstance(record.get(key), str) for key in ("at", "command", "state")):
        return None
    return record


def _redact(value: str) -> str:
    return re.sub(r"(?i)\b(password|token|api[_-]?key)\s*[:=]\s*\S+", r"\1=[redacted]", value)
