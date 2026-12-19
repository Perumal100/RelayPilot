// Keep this function self-contained: Chrome serializes it into the active tab.
export function findVisibleLink(label) {
  const wanted = label.replace(/\s+/g, " ").trim().toLowerCase();
  const links = document.querySelectorAll("a[href]");
  const limit = Math.min(links.length, 5000);
  const destinations = new Set();
  for (let index = 0; index < limit; index++) {
    const link = links[index];
    if (!link.getClientRects().length) continue;
    const visibleText = typeof link.innerText === "string" ? link.innerText : "";
    if (visibleText.replace(/\s+/g, " ").trim().toLowerCase() === wanted) destinations.add(link.href);
    if (destinations.size > 1) break;
  }
  return {title: document.title, url: location.href, destinations: [...destinations], truncated: links.length > limit};
}
