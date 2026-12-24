from __future__ import annotations

import re
from pathlib import Path
from typing import Protocol

from .models import Action


class UnsupportedCommand(ValueError):
    pass


class LocalModelProvider(Protocol):
    """Extension point for an on-device model. It receives no arbitrary execution capability."""

    def plan(self, command: str) -> list[Action]: ...


class DeterministicOfflinePlanner:
    """Offline planner for deliberately narrow, auditable local workflows."""

    def plan(self, command: str, downloads: Path, documents: Path) -> list[Action]:
        normalized = " ".join(command.lower().split())
        explicit_path = _explicit_open_path(command)
        if explicit_path is not None:
            return [Action("open_path", {"path": explicit_path})]
        if "heat-signal" in normalized and "status" in normalized:
            return [Action("browser_read_status", {"url": "https://perumal100.github.io/Heat-Signal/"})]
        newest_pdf = any(phrase in normalized for phrase in ("newest pdf", "latest pdf", "most recent pdf"))
        copy_requested = bool(re.search(r"\bcopy\b", normalized)) and not bool(
            re.search(r"\b(?:don't|do not|never|without)\s+copy\b", normalized)
        )
        open_requested = bool(re.search(r"\bopen\b", normalized)) and not bool(
            re.search(r"\b(?:don't|do not|never|without)\s+open(?:ing)?\b", normalized)
        )
        if newest_pdf and "download" in normalized and copy_requested and "document" in normalized:
            actions = [
                Action("find_newest_pdf", {"folder": downloads}),
                Action("copy_file", {"source": "@newest_pdf", "destination_folder": documents}),
            ]
            if open_requested:
                actions.append(Action("open_file", {"path": "@copied_pdf"}))
            return actions
        if "how many" in normalized and "pdf" in normalized and "download" in normalized:
            return [Action("count_pdfs", {"folder": downloads})]
        if newest_pdf and open_requested and "download" in normalized:
            return [
                Action("find_newest_pdf", {"folder": downloads}),
                Action("open_file", {"path": "@newest_pdf"}),
            ]
        if newest_pdf and "download" not in normalized:
            raise ValueError("Newest PDF search is supported only in the configured Downloads folder; name Downloads explicitly.")
        if "oldest pdf" in normalized:
            if "download" not in normalized:
                raise ValueError("Oldest PDF search is supported only in the configured Downloads folder; name Downloads explicitly.")
            actions = [Action("find_oldest_pdf", {"folder": downloads})]
            if open_requested:
                actions.append(Action("open_file", {"path": "@selected_pdf"}))
            return actions
        picture_words = ("picture", "image", "photo")
        newest_words = ("newest", "latest")
        if open_requested and any(word in normalized for word in picture_words) and any(
            word in normalized for word in newest_words
        ):
            if "download" not in normalized:
                raise ValueError("Latest picture search is supported only in the configured Downloads folder; name Downloads explicitly.")
            return [Action("find_newest_image", {"folder": downloads}), Action("open_file", {"path": "@selected_file"})]
        if "open" in normalized and "local disk d" in normalized:
            return [Action("open_path", {"path": Path("D:/")})]
        if "open" in normalized and "download" in normalized:
            return [Action("open_path", {"path": downloads})]
        if "open" in normalized and "document" in normalized:
            return [Action("open_path", {"path": documents})]
        raise UnsupportedCommand(
            "No deterministic local workflow matches that command. Try a supported file or status request, or configure an on-device planner."
        )


class PlannerRouter:
    def __init__(self, deterministic: DeterministicOfflinePlanner | None = None, local_model: LocalModelProvider | None = None) -> None:
        self.deterministic = deterministic or DeterministicOfflinePlanner()
        self.local_model = local_model

    def plan(self, command: str, downloads: Path, documents: Path) -> list[Action]:
        try:
            return self.deterministic.plan(command, downloads, documents)
        except UnsupportedCommand:
            if self.local_model is None:
                raise UnsupportedCommand(
                    "No configured on-device planner supports that command; cloud planning is disabled by default."
                )
            return self.local_model.plan(command)


def _explicit_open_path(command: str) -> Path | None:
    match = re.fullmatch(r"\s*open\s+(.+?)\s*", command, re.IGNORECASE | re.DOTALL)
    if match is None:
        return None
    raw = match.group(1).strip()
    if not raw:
        raise ValueError("Provide an absolute file or folder path after Open.")
    if raw[0] in {'"', "'"}:
        quote = raw[0]
        if len(raw) < 3 or not raw.endswith(quote) or quote in raw[1:-1]:
            raise ValueError('Use Open "C:\\path\\file.pdf" with only the path inside the quotes.')
        raw = raw[1:-1]
    elif not re.match(r"^(?:[A-Za-z]:|\\)", raw):
        return None
    path = Path(raw)
    if not path.is_absolute():
        raise ValueError("Opening an exact path requires an absolute Windows path within a granted folder.")
    return path

