import test from "node:test";
import assert from "node:assert/strict";
import {classifyCommand} from "../extension/commands.mjs";
import {localPreview} from "../extension/preview.mjs";
import {findVisiblePage} from "../extension/page-find.mjs";
import {findVisibleLink} from "../extension/page-link.mjs";
import {readVisiblePage} from "../extension/page-read.mjs";

const previewPath = `/api/preview/${"A".repeat(32)}`;

test("file preview accepts only a launch result and a local opaque token", () => {
  assert.deepEqual(localPreview({state: "launch_requested", preview_type: "image/png", preview_url: previewPath, preview_name: "latest.png"}), {
    url: `http://127.0.0.1:8721${previewPath}`, type: "image/png", name: "latest.png",
  });
  assert.equal(localPreview({state: "completed", preview_type: "image/png", preview_url: previewPath}), null);
  assert.equal(localPreview({state: "launch_requested", preview_type: "image/svg+xml", preview_url: previewPath}), null);
  assert.equal(localPreview({state: "launch_requested", preview_type: "image/png", preview_url: "https://untrusted.example/image.png"}), null);
  assert.equal(localPreview({state: "launch_requested", preview_type: "image/png", preview_url: "/api/preview/../../secret"}), null);
});

test("browser requests route to Chrome while local file requests stay local", () => {
  assert.deepEqual(classifyCommand("Search Google for Tableau examples"), {kind: "browser-search", query: "Tableau examples"});
  assert.deepEqual(classifyCommand("Open Gmail"), {kind: "browser-open", label: "Gmail", url: "https://mail.google.com/"});
  assert.deepEqual(classifyCommand("Go to Google Drive"), {kind: "browser-open", label: "Google Drive", url: "https://drive.google.com/"});
  assert.deepEqual(classifyCommand("Open Calendar"), {kind: "browser-open", label: "Google Calendar", url: "https://calendar.google.com/"});
  assert.deepEqual(classifyCommand("Open https://example.com/report?q=1"), {kind: "browser-open", label: "example.com", url: "https://example.com/report?q=1"});
  assert.equal(classifyCommand("Read this page").kind, "browser-read");
  assert.deepEqual(classifyCommand('Find "Quarterly revenue" on this page'), {kind: "browser-find", phrase: "Quarterly revenue"});
  assert.deepEqual(classifyCommand("Search current tab for delete"), {kind: "browser-find", phrase: "delete"});
  assert.deepEqual(classifyCommand('Open link "Quarterly report" on this page'), {kind: "browser-open-link", label: "Quarterly report"});
  assert.equal(classifyCommand("Open the latest picture in my Downloads").kind, "local");
  assert.equal(classifyCommand('Open "C:\\Users\\USER\\Downloads\\Share.pdf"').kind, "local");
});

test("exact visible link lookup ignores hidden links and detects ambiguity", () => {
  const saved = {document: globalThis.document, location: globalThis.location};
  const link = (innerText, href, visible = true) => ({innerText, href, getClientRects: () => visible ? [1] : []});
  globalThis.document = {title: "Reports", querySelectorAll: () => [
    link("Quarterly  report", "https://example.test/q1"),
    link("Quarterly report", "https://example.test/q1"),
    link("Quarterly report", "https://example.test/hidden", false),
  ]};
  globalThis.location = {href: "https://example.test/reports"};
  try {
    assert.deepEqual(findVisibleLink("quarterly report"), {
      title: "Reports", url: "https://example.test/reports", destinations: ["https://example.test/q1"], truncated: false,
    });
    globalThis.document.querySelectorAll = () => [link("Quarterly report", "https://example.test/q1"), link("Quarterly report", "https://example.test/q2")];
    assert.equal(findVisibleLink("Quarterly report").destinations.length, 2);
  } finally {
    Object.assign(globalThis, saved);
  }
});

test("page phrase search counts only the visible bounded snapshot and escapes metacharacters", () => {
  const saved = {document: globalThis.document, location: globalThis.location};
  globalThis.document = {title: "Quarterly report", body: {innerText: "Alpha a+b line\nAnother A+B note.\nNo third."}};
  globalThis.location = {href: "https://example.test/report"};
  try {
    assert.deepEqual(findVisiblePage("a+b"), {
      title: "Quarterly report", url: "https://example.test/report", count: 2,
      snippets: ["Alpha a+b line Another A+B note. No third.", "Alpha a+b line Another A+B note. No third."],
      scannedCharacters: 42, truncated: false,
    });
    globalThis.document.body.innerText = `${"x".repeat(100_000)}needle`;
    const bounded = findVisiblePage("needle");
    assert.equal(bounded.count, 0);
    assert.equal(bounded.truncated, true);
    assert.equal(bounded.scannedCharacters, 100_000);
  } finally {
    Object.assign(globalThis, saved);
  }
});

test("page reading sends only a bounded visible excerpt with a truncation signal", () => {
  const saved = {document: globalThis.document, location: globalThis.location};
  globalThis.document = {title: "Long page", body: {innerText: "a".repeat(701)}};
  globalThis.location = {href: "https://example.test/long"};
  try {
    const long = readVisiblePage();
    assert.equal(long.text.length, 700);
    assert.equal(long.truncated, true);
    globalThis.document.body.innerText = "Short page text";
    assert.deepEqual(readVisiblePage(), {title: "Long page", url: "https://example.test/long", text: "Short page text", truncated: false});
  } finally {
    Object.assign(globalThis, saved);
  }
});

test("explicit web navigation rejects insecure, malformed, and consequential targets", () => {
  assert.equal(classifyCommand("Open http://example.com").kind, "browser-invalid-url");
  assert.equal(classifyCommand("Open https://user:password@example.com").kind, "browser-invalid-url");
  assert.equal(classifyCommand("Open https://example.com/with a space").kind, "browser-invalid-url");
  assert.equal(classifyCommand("Open https://example.com/delete").kind, "handoff");
  assert.equal(classifyCommand("Open link Delete on this page").kind, "handoff");
  assert.equal(classifyCommand("Open link '' on this page").kind, "browser-invalid-link");
});

test("read-only search terms do not become consequential actions", () => {
  assert.deepEqual(classifyCommand("search Google how to delete a file"), {kind: "browser-search", query: "how to delete a file"});
  assert.equal(classifyCommand("Delete the active tab").kind, "handoff");
  assert.equal(classifyCommand("Send this page to someone").kind, "handoff");
});

test("summarization is not mislabeled as a page read", () => {
  assert.equal(classifyCommand("Summarize this page").kind, "browser-unsupported");
  assert.equal(classifyCommand("Read current tab").kind, "browser-read");
  assert.equal(classifyCommand("Find '' on this page").kind, "browser-invalid-find");
  assert.equal(classifyCommand(`Find ${"x".repeat(121)} on this page`).kind, "browser-invalid-find");
});

test("popup sends browser tasks to Chrome and renders page text as text", async () => {
  const saved = {chrome: globalThis.chrome, document: globalThis.document, window: globalThis.window, fetch: globalThis.fetch};
  const elements = new Map();
  const element = name => ({name, textContent: "", value: "", children: [], listeners: {},
    addEventListener(type, callback) { this.listeners[type] = callback; },
    replaceChildren() { this.children = []; }, append(child) { this.children.push(child); }});
  for (const name of ["#command", "#voice", "#voiceStatus", "#connection", "#run", "#tabTitle", "#tabUrl", "#preview", "#previewBody", "#previewStatus"]) elements.set(name, element(name));
  const title = element("result title"), paragraph = element("result message"), result = element("#result");
  result.querySelector = selector => selector === "strong" ? title : paragraph;
  Object.defineProperty(result, "innerHTML", {set() { throw new Error("Untrusted HTML insertion"); }});
  elements.set("#result", result);
  const localRuns = [];
  const browserRuns = [];
  globalThis.document = {querySelector: selector => elements.get(selector), createElement: element};
  globalThis.window = {};
  globalThis.chrome = {runtime: {sendMessage(message, callback) {
    if (message.kind === "active-tab") return callback({title: "Active page", url: "https://example.test"});
    browserRuns.push(message.command);
    callback({state: "completed", message: "Read page", evidence: "<img src=x onerror=alert(1)>"});
  }}};
  globalThis.fetch = async (url, options) => {
    if (url.endsWith("/api/snapshot")) return {ok: true};
    const localCommand = JSON.parse(options.body).command;
    localRuns.push(localCommand);
    const pdf = localCommand.includes("PDF");
    return {ok: true, json: async () => ({state: "launch_requested", events: [{message: "Launch requested", evidence: "file exists"}],
      preview_url: previewPath, preview_type: pdf ? "application/pdf" : "image/png", preview_name: pdf ? "newest.pdf" : "latest.png"})};
  };
  try {
    await import("../extension/popup.js?routing-test");
    assert.equal(elements.get("#voice").disabled, true);
    assert.match(elements.get("#voiceStatus").textContent, /Voice capture unavailable/);
    elements.get("#command").value = "Read this page";
    await elements.get("#run").listeners.click();
    assert.deepEqual(browserRuns, ["Read this page"]);
    assert.deepEqual(localRuns, []);
    assert.equal(paragraph.textContent, "Read page\n\n<img src=x onerror=alert(1)>");
    elements.get("#command").value = "Find revenue on this page";
    await elements.get("#run").listeners.click();
    assert.deepEqual(browserRuns, ["Read this page", "Find revenue on this page"]);

    elements.get("#command").value = "Open the latest picture in my Downloads";
    await elements.get("#run").listeners.click();
    assert.deepEqual(localRuns, ["Open the latest picture in my Downloads"]);
    assert.equal(title.textContent, "LAUNCH REQUESTED");
    assert.equal(elements.get("#preview").hidden, false);
    const [image, link] = elements.get("#previewBody").children;
    assert.equal(image.src, `http://127.0.0.1:8721${previewPath}`);
    assert.equal(link.href, image.src);
    image.onload();
    assert.equal(elements.get("#previewStatus").textContent, "Image loaded: latest.png");

    elements.get("#command").value = "Open my oldest PDF on my PC";
    await elements.get("#run").listeners.click();
    assert.equal(elements.get("#previewBody").children.length, 1);
    assert.equal(elements.get("#previewBody").children[0].textContent, "Open PDF preview in a new tab");
    assert.match(elements.get("#previewStatus").textContent, /Open it in a tab/);

    elements.get("#command").value = "Read this page";
    await elements.get("#run").listeners.click();
    assert.equal(elements.get("#preview").hidden, true);
    assert.deepEqual(elements.get("#previewBody").children, []);
  } finally {
    Object.assign(globalThis, saved);
  }
});

test("voice capture reports errors and never submits without Run task", async () => {
  const saved = {chrome: globalThis.chrome, document: globalThis.document, window: globalThis.window, fetch: globalThis.fetch};
  const elements = new Map();
  const element = () => {
    const classes = new Set();
    return {textContent: "", value: "", listeners: {}, attributes: {},
      classList: {add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name)},
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(type, callback) { this.listeners[type] = callback; },
      replaceChildren() {}, append() {}};
  };
  for (const name of ["#command", "#voice", "#voiceStatus", "#connection", "#run", "#tabTitle", "#tabUrl", "#preview", "#previewBody", "#previewStatus"]) elements.set(name, element());
  const title = element(), paragraph = element(), result = element();
  result.querySelector = selector => selector === "strong" ? title : paragraph;
  elements.set("#result", result);
  const browserRuns = [];
  let speech;
  class FakeRecognition {
    constructor() { speech = this; }
    start() { this.onstart(); }
    stop() { this.onend(); }
  }
  globalThis.document = {querySelector: selector => elements.get(selector)};
  globalThis.window = {SpeechRecognition: FakeRecognition};
  globalThis.chrome = {runtime: {sendMessage(message, callback) {
    if (message.kind === "active-tab") return callback({title: "Active page"});
    browserRuns.push(message.command);
    callback({state: "completed", message: "Search complete"});
  }}};
  globalThis.fetch = async () => ({ok: true});
  try {
    await import("../extension/popup.js?voice-test");
    const voice = elements.get("#voice"), status = elements.get("#voiceStatus"), command = elements.get("#command");
    voice.listeners.click();
    assert.equal(voice.attributes["aria-pressed"], "true");
    assert.match(status.textContent, /Listening/);
    speech.onresult({results: [[{transcript: "Find revenue"}]]});
    speech.onresult({results: [[{transcript: "Find revenue on this page"}]]});
    assert.equal(command.value, "Find revenue on this page");
    assert.deepEqual(browserRuns, []);
    voice.listeners.click();
    assert.equal(voice.attributes["aria-pressed"], "false");
    assert.match(status.textContent, /Voice capture stopped/);
    await elements.get("#run").listeners.click();
    assert.deepEqual(browserRuns, ["Find revenue on this page"]);

    voice.listeners.click();
    speech.onend();
    assert.match(status.textContent, /No speech captured/);
    voice.listeners.click();
    speech.onerror({error: "not-allowed"});
    speech.onend();
    assert.match(status.textContent, /Microphone permission denied/);
    assert.equal(voice.attributes["aria-pressed"], "false");
    speech.start = () => { throw new Error("Start failed"); };
    voice.listeners.click();
    assert.match(status.textContent, /Microphone could not start/);
  } finally {
    Object.assign(globalThis, saved);
  }
});

test("background performs only the requested browser action", async () => {
  const saved = globalThis.chrome;
  const opened = [];
  let reads = 0;
  let listener;
  let rejectNextTab = false;
  let omitNextTabId = false;
  let searchTarget;
  let linkTarget;
  let linkResult = {title: "Reports", url: "https://example.test/reports", destinations: ["https://example.test/q1"], truncated: false};
  let findResult = {title: "Example", url: "https://example.test", count: 2,
    snippets: ["Revenue rose", "Revenue fell"], scannedCharacters: 200, truncated: false};
  let readResult = {title: "Example", url: "https://example.test", text: "Visible page text", truncated: false};
  let readTarget;
  globalThis.chrome = {
    tabs: {query: async () => [{id: 7}], create: async ({url}) => {
      if (rejectNextTab) { rejectNextTab = false; throw new Error("Chrome tab creation failed"); }
      opened.push(url);
      if (omitNextTabId) { omitNextTabId = false; return {url}; }
      return {id: opened.length, url};
    }},
    scripting: {executeScript: async options => {
      reads++;
      if (options.func === findVisibleLink) {
        linkTarget = options;
        return [{result: linkResult}];
      }
      if (options.args) {
        searchTarget = options;
        return [{result: findResult}];
      }
      readTarget = options;
      return [{result: readResult}];
    }},
    runtime: {onMessage: {addListener(callback) { listener = callback; }}},
  };
  try {
    await import("../extension/background.js?behavior-test");
    const send = command => new Promise(resolve => listener({kind: "browser-run", command}, {}, resolve));
    const search = await send("Search Google for heat reports");
    assert.equal(search.state, "launch_requested");
    assert.match(search.message, /Chrome created tab 1/);
    assert.equal(opened[0], "https://www.google.com/search?q=heat%20reports");
    assert.equal((await send("Open Gmail")).state, "launch_requested");
    assert.equal(opened[1], "https://mail.google.com/");
    assert.equal((await send("Open Drive")).state, "launch_requested");
    assert.equal(opened[2], "https://drive.google.com/");
    assert.equal((await send("Open Google Calendar")).state, "launch_requested");
    assert.equal(opened[3], "https://calendar.google.com/");
    const site = await send("Open https://example.com/report?q=1");
    assert.equal(site.state, "launch_requested");
    assert.equal(site.evidence, "https://example.com/report?q=1");
    assert.equal(opened[4], site.evidence);
    const link = await send('Open link "Quarterly report" on this page');
    assert.equal(link.state, "launch_requested");
    assert.equal(opened[5], "https://example.test/q1");
    assert.match(link.evidence, /Source: https:\/\/example.test\/reports/);
    assert.match(link.evidence, /Destination: https:\/\/example.test\/q1/);
    assert.equal(linkTarget.target.tabId, 7);
    assert.deepEqual(linkTarget.args, ["Quarterly report"]);
    linkResult = {...linkResult, truncated: true};
    assert.match((await send("Open link Quarterly report on this page")).message, /first 5000 links/);
    linkResult = {...linkResult, truncated: false};
    linkResult = {...linkResult, destinations: ["https://example.test/q1", "https://example.test/q2"]};
    assert.equal((await send("Open link Quarterly report on this page")).state, "blocked");
    linkResult = {...linkResult, destinations: ["javascript:alert(1)"]};
    assert.equal((await send("Open link Quarterly report on this page")).state, "blocked");
    linkResult = {...linkResult, destinations: ["https://example.test/delete"]};
    assert.equal((await send("Open link Quarterly report on this page")).state, "blocked");
    linkResult = {...linkResult, destinations: []};
    assert.match((await send("Open link Quarterly report on this page")).message, /No visible link/);
    rejectNextTab = true;
    assert.equal((await send("Open https://example.com/")).state, "blocked");
    assert.equal(opened.length, 6);
    omitNextTabId = true;
    assert.equal((await send("Open https://example.com/")).state, "blocked");
    const page = await send("Read this page");
    assert.equal(page.state, "completed");
    assert.equal(page.evidence, "Visible page text");
    assert.equal(readTarget.func, readVisiblePage);
    assert.equal(reads, 7);
    readResult = {...readResult, text: "a".repeat(700), truncated: true};
    const excerpt = await send("Read this page");
    assert.match(excerpt.message, /More text exists beyond this excerpt/);
    assert.equal(excerpt.evidence.length, 700);
    readResult = {...readResult, text: "", truncated: false};
    assert.equal((await send("Read this page")).state, "blocked");
    const found = await send("Find revenue on this page");
    assert.equal(found.state, "completed");
    assert.match(found.message, /Found 2 matches/);
    assert.equal(found.evidence, "Revenue rose\nRevenue fell");
    assert.equal(searchTarget.target.tabId, 7);
    assert.equal(searchTarget.func, findVisiblePage);
    assert.deepEqual(searchTarget.args, ["revenue"]);
    assert.equal(reads, 10);
    findResult = {...findResult, count: 0, snippets: [], scannedCharacters: 100_000, truncated: true};
    const partial = await send("Find revenue on this page");
    assert.match(partial.message, /first 100000 visible characters/);
    assert.match(partial.message, /rest of the page was not searched/);
    assert.equal(partial.evidence, "No matching excerpt.");
    assert.equal((await send("Summarize this page")).state, "blocked");
    assert.equal((await send("Delete this page")).state, "handoff");
    assert.equal(reads, 11);
  } finally {
    globalThis.chrome = saved;
  }
});
