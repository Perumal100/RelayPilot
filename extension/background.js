import {classifyCommand} from "./commands.mjs";
import {findVisiblePage} from "./page-find.mjs";
import {readVisiblePage} from "./page-read.mjs";

async function activeTab() {
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  return tab;
}

async function readActivePage() {
  const tab = await activeTab();
  if (!tab?.id) throw new Error("No active browser tab is available.");
  const [result] = await chrome.scripting.executeScript({
    target: {tabId: tab.id},
    func: readVisiblePage,
  });
  const page = result?.result;
  if (!page || typeof page.text !== "string" || typeof page.truncated !== "boolean") {
    throw new Error("Chrome could not read this page. Select a normal website tab and try again.");
  }
  return page;
}

async function findActivePage(phrase) {
  const tab = await activeTab();
  if (!tab?.id) throw new Error("No active browser tab is available.");
  const [result] = await chrome.scripting.executeScript({target: {tabId: tab.id}, func: findVisiblePage, args: [phrase]});
  const page = result?.result;
  if (!page || !Number.isInteger(page.count) || !Number.isInteger(page.scannedCharacters)
      || page.count < 0 || page.count > page.scannedCharacters
      || page.scannedCharacters < 0 || page.scannedCharacters > 100_000
      || typeof page.truncated !== "boolean" || typeof page.hasVisibleText !== "boolean"
      || !Array.isArray(page.snippets) || page.snippets.length > 3
      || !page.snippets.every(snippet => typeof snippet === "string")) {
    throw new Error("Chrome could not search this page. Select a normal website tab and try again.");
  }
  return page;
}

async function openTab(url, label) {
  const tab = await chrome.tabs.create({url});
  if (!Number.isInteger(tab?.id)) throw new Error("Chrome did not confirm that it created a tab.");
  return {state: "launch_requested", message: `Chrome created tab ${tab.id} for ${label}. Page load and sign-in are not verified.`, evidence: url};
}

async function runBrowserCommand(command) {
  const plan = classifyCommand(command);
  if (plan.kind === "handoff") {
    return {state: "handoff", message: "This could send, publish, buy, share, upload, or delete. RelayPilot stopped before taking that consequential action."};
  }
  if (plan.kind === "browser-search") {
    return openTab(`https://www.google.com/search?q=${encodeURIComponent(plan.query)}`, `Google search “${plan.query}”`);
  }
  if (plan.kind === "browser-open") {
    return openTab(plan.url, plan.label);
  }
  if (plan.kind === "browser-read") {
    const page = await readActivePage();
    if (!page.text.trim()) return {state: "blocked", message: "No visible page text was available in the active tab's main document."};
    const limit = page.truncated ? " More text exists beyond this excerpt; use “find … on this page” for a targeted search." : "";
    return {state: "completed", message: `Read ${page.text.length} visible characters from ${page.title || page.url || "the active tab"}.${limit}`, evidence: page.text};
  }
  if (plan.kind === "browser-find") {
    const page = await findActivePage(plan.phrase);
    if (!page.hasVisibleText) return {state: "blocked", message: page.truncated
      ? "No readable text was found in the first 100000 visible characters. The rest of the page was not searched."
      : "No readable page text was available in the active tab's main document."};
    const scope = page.truncated ? `the first ${page.scannedCharacters} visible characters` : "visible page text";
    const limit = page.truncated ? " The rest of the page was not searched." : "";
    return {state: "completed", message: `Found ${page.count} match${page.count === 1 ? "" : "es"} for “${plan.phrase}” in ${scope} on ${page.title || page.url}.${limit}`,
      evidence: page.snippets.join("\n") || "No matching excerpt."};
  }
  if (plan.kind === "browser-unsupported") return {state: "blocked", message: "Summarization is not configured. Try “read this page” to inspect visible text."};
  if (plan.kind === "browser-invalid-find") return {state: "blocked", message: "Enter a phrase of 1–120 characters to find on this page."};
  if (plan.kind === "browser-invalid-url") return {state: "blocked", message: "Enter one full HTTPS URL without spaces or embedded credentials."};
  return {state: "blocked", message: "Use a local RelayPilot command, “search Google …”, “open Gmail/Drive/Calendar”, “open https://…”, “read this page”, or “find … on this page”."};
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.kind === "browser-run") {
    runBrowserCommand(message.command).then(sendResponse).catch(error => sendResponse({state: "blocked", message: error.message}));
    return true;
  }
  if (message.kind === "active-tab") {
    activeTab().then(tab => sendResponse({title: tab?.title || "No active tab", url: tab?.url || ""}))
      .catch(error => sendResponse({title: "Tab unavailable", url: "", error: error.message}));
    return true;
  }
});
