const consequential = /\b(send|submit|publish|post|buy|purchase|delete|remove|upload|share|invite|pay)\b/i;

export function isConsequentialDestination(url) { return consequential.test(url); }

export function classifyCommand(command) {
  const text = String(command || "").trim();
  const search = /^search google(?: for)?\s+(.+)$/i.exec(text);
  if (search) return {kind: "browser-search", query: search[1].trim()};
  const destinations = [
    [/^(?:open|go to)\s+(?:gmail|google mail)\s*[.!?]?$/i, "Gmail", "https://mail.google.com/"],
    [/^(?:open|go to)\s+(?:google\s+)?drive\s*[.!?]?$/i, "Google Drive", "https://drive.google.com/"],
    [/^(?:open|go to)\s+(?:google\s+)?calendar\s*[.!?]?$/i, "Google Calendar", "https://calendar.google.com/"],
  ];
  for (const [pattern, label, url] of destinations) {
    if (pattern.test(text)) return {kind: "browser-open", label, url};
  }
  const find = /^(?:find\s+(.+?)\s+on\s+(?:(?:this|the|current|active)\s+)?(?:page|tab)|search\s+(?:(?:this|the|current|active)\s+)?(?:page|tab)\s+for\s+(.+?))\s*[.!?]?$/i.exec(text);
  if (find) {
    const raw = (find[1] || find[2]).trim();
    const phrase = /^(["'])(.*)\1$/.test(raw) ? raw.slice(1, -1).trim() : raw;
    return phrase && phrase.length <= 120 ? {kind: "browser-find", phrase} : {kind: "browser-invalid-find"};
  }
  if (/^(?:read|inspect)\s+(?:(?:this|the|current|active)\s+)?(?:page|tab)\s*[.!?]?$/i.test(text)
      || /^what(?:'s| is) on\s+(?:(?:this|the|current|active)\s+)?(?:page|tab)\s*[.!?]?$/i.test(text)) {
    return {kind: "browser-read"};
  }
  if (/^summari[sz]e\b/i.test(text)) return {kind: "browser-unsupported"};
  if (/^open\s+["']?(?:[a-z]:[\\/]|\\\\)/i.test(text)) return {kind: "local"};
  if (consequential.test(text)) return {kind: "handoff"};
  const link = /^open\s+(?:the\s+)?link\s+(.+?)\s+on\s+(?:(?:this|the|current|active)\s+)?(?:page|tab)\s*[.!?]?$/i.exec(text);
  if (link) {
    const raw = link[1].trim();
    const label = /^(["'])(.*)\1$/.test(raw) ? raw.slice(1, -1).trim() : raw;
    return label && label.length <= 120 ? {kind: "browser-open-link", label} : {kind: "browser-invalid-link"};
  }
  const web = /^(?:open|go to)\s+(https?:\/\/.*)$/i.exec(text);
  if (web) {
    const input = web[1];
    try {
      const url = new URL(input);
      if (!/\s/.test(input) && url.protocol === "https:" && url.hostname && !url.username && !url.password) {
        return {kind: "browser-open", label: url.hostname, url: url.href};
      }
    } catch { /* Invalid URLs receive the same explicit blocked result. */ }
    return {kind: "browser-invalid-url"};
  }
  return {kind: "local"};
}
