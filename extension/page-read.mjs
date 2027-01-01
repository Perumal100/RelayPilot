// Keep this function self-contained: Chrome serializes it into the active tab.
export function readVisiblePage() {
  const visible = (document.body?.innerText || "").trimStart();
  const limit = 700;
  return {
    title: document.title,
    url: location.href,
    text: visible.slice(0, limit),
    truncated: visible.length > limit,
  };
}
