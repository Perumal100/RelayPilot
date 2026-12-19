import {classifyCommand, isConsequentialDestination} from "./commands.mjs";
import {findVisiblePage} from "./page-find.mjs";
import {findVisibleLink} from "./page-link.mjs";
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
  if (!page || !Number.isInteger(page.count) || !Array.isArray(page.snippets)) {
    throw new Error("Chrome could not search this page. Select a normal website tab and try again.");
  }
  return page;
}

async function linkOnActivePage(label) {
  const tab = await activeTab();
  if (!tab?.id) throw new Error("No active browser tab is available.");
  const [result] = await chrome.scripting.executeScript({target: {tabId: tab.id}, func: findVisibleLink, args: [label]});
  const page = result?.result;
  if (!page || !Array.isArray(page.destinations) || typeof page.truncated !== "boolean") {
    throw new Error("Chrome could not inspect links on this page. Select a normal website tab and try again.");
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
  if (plan.kind === "browser-open-link") {
    const page = await linkOnActivePage(plan.label);
    if (page.truncated) return {state: "blocked", message: "Only the first 5000 links were checked; the exact link name cannot be verified across this page."};
    if (page.destinations.length !== 1) {
      const reason = page.destinations.length > 1 ? "More than one destination has that visible link name." : "No visible link has that exact name.";
      return {state: "blocked", message: reason};
    }
    let url;
    try { url = new URL(page.destinations[0]); } catch { /* An invalid destination is blocked below. */ }
    if (!url || url.protocol !== "https:" || !url.hostname || url.username || url.password || isConsequentialDestination(url.href)) {
      return {state: "blocked", message: "The matched link's destination is not an approved routine HTTPS page."};
    }
    const opened = await openTab(url.href, `link “${plan.label}”`);
    return {...opened, evidence: `Source: ${page.url || "active tab"}\nDestination: ${url.href}`};
  }
  if (plan.kind === "browser-read") {
    const page = await readActivePage();
    if (!page.text.trim()) return {state: "blocked", message: "No visible page text was available in the active tab's main document."};
    const limit = page.truncated ? " More text exists beyond this excerpt; use “find … on this page” for a targeted search." : "";
    return {state: "completed", message: `Read ${page.text.length} visible characters from ${page.title || page.url || "the active tab"}.${limit}`, evidence: page.text};
  }
  if (plan.kind === "browser-find") {
    const page = await findActivePage(plan.phrase);
    const scope = page.truncated ? `the first ${page.scannedCharacters} visible characters` : "visible page text";
    const limit = page.truncated ? " The rest of the page was not searched." : "";
    return {state: "completed", message: `Found ${page.count} match${page.count === 1 ? "" : "es"} for “${plan.phrase}” in ${scope} on ${page.title || page.url}.${limit}`,
      evidence: page.snippets.join("\n") || "No matching excerpt."};
  }
  if (plan.kind === "browser-unsupported") return {state: "blocked", message: "Summarization is not configured. Try “read this page” to inspect visible text."};
  if (plan.kind === "browser-invalid-find") return {state: "blocked", message: "Enter a phrase of 1–120 characters to find on this page."};
  if (plan.kind === "browser-invalid-link") return {state: "blocked", message: "Enter an exact visible link name of 1–120 characters."};
  if (plan.kind === "browser-invalid-url") return {state: "blocked", message: "Enter one full HTTPS URL without spaces or embedded credentials."};
  return {state: "blocked", message: "Use a local RelayPilot command, “search Google …”, “open Gmail/Drive/Calendar”, “open https://…”, “read this page”, “find … on this page”, or “open link … on this page”."};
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
