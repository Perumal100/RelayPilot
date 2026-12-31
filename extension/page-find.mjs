// Keep this function self-contained: Chrome serializes it into the active tab.
export function findVisiblePage(phrase) {
  const visible = document.body?.innerText || "";
  const limit = 100_000;
  const scanned = visible.slice(0, limit);
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(escaped, "gi");
  const snippets = [];
  let count = 0;
  for (const match of scanned.matchAll(pattern)) {
    count++;
    if (snippets.length < 3) {
      const start = Math.max(0, match.index - 55);
      const end = Math.min(scanned.length, match.index + match[0].length + 55);
      snippets.push(scanned.slice(start, end).replace(/\s+/g, " ").trim());
    }
  }
  return {title: document.title, url: location.href, count, snippets, scannedCharacters: scanned.length,
    truncated: visible.length > limit, hasVisibleText: Boolean(scanned.trim())};
}
