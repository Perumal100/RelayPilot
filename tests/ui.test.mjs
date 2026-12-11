import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../src/relaypilot/ui/index.html", import.meta.url), "utf8");
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1];
assert.ok(script, "local workspace script is present");

function setup(Recognition, {previewResponse, runResult} = {}) {
  const elements = new Map();
  const element = () => {
    const classes = new Set();
    return {value: "", textContent: "", listeners: {}, attributes: {}, dataset: {}, children: [],
      classList: {add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name)},
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(type, callback) { this.listeners[type] = callback; },
      replaceChildren() { this.children = []; },
      append(child) { this.children.push(child); }};
  };
  for (const name of ["#command", "#run", "#stop", "#voice", "#events", "#runStatus", "#history",
    "#scopes", "#voiceHint", "#preview", "#previewStatus", "#previewBody"]) elements.set(name, element());
  elements.get("#command").value = "Open";
  const requests = [];
  const revokedUrls = [];
  const context = {
    window: Recognition ? {SpeechRecognition: Recognition} : {},
    document: {querySelector: selector => elements.get(selector), createElement: tag => Object.assign(element(), {tag})},
    URL: {createObjectURL: () => "blob:verified-pdf", revokeObjectURL: url => revokedUrls.push(url)},
    fetch: async (path, options) => {
      requests.push({path, method: options.method});
      if (path.startsWith("/api/preview/")) return previewResponse;
      if (path === "/api/run") return {json: async () => runResult};
      return {json: async () => ({history: [], folders: {downloads: "Downloads", documents: "Documents"}, sites: []})};
    },
  };
  vm.runInNewContext(script, context, {filename: "relaypilot-ui.js"});
  return {elements, requests, revokedUrls};
}

test("local voice transcription reports states and never runs a task automatically", () => {
  let speech;
  class FakeRecognition {
    constructor() { speech = this; }
    start() { this.onstart(); }
    stop() { this.onend(); }
  }
  const {elements, requests} = setup(FakeRecognition);
  const voice = elements.get("#voice"), hint = elements.get("#voiceHint"), command = elements.get("#command");
  voice.listeners.click();
  assert.equal(voice.attributes["aria-pressed"], "true");
  assert.match(hint.textContent, /Listening/);
  speech.onresult({results: [[{transcript: "my Downloads"}]]});
  speech.onresult({results: [[{transcript: "my Downloads folder"}]]});
  assert.equal(command.value, "Open my Downloads folder");
  assert.equal(requests.filter(request => request.method === "POST").length, 0);
  voice.listeners.click();
  assert.match(hint.textContent, /Review the transcript/);
  assert.equal(voice.attributes["aria-pressed"], "false");

  voice.listeners.click();
  speech.onend();
  assert.match(hint.textContent, /No speech captured/);
  voice.listeners.click();
  speech.onerror({error: "not-allowed"});
  speech.onend();
  assert.match(hint.textContent, /Microphone permission denied/);
  speech.start = () => { throw new Error("Start failed"); };
  voice.listeners.click();
  assert.match(hint.textContent, /Microphone could not start/);
  assert.equal(requests.filter(request => request.method === "POST").length, 0);
});

test("local workspace offers dictation fallback without speech recognition", () => {
  const {elements} = setup(null);
  assert.equal(elements.get("#voice").disabled, true);
  assert.match(elements.get("#voiceHint").textContent, /Use Wispr or browser dictation/);
});

const previewUrl = "/api/preview/" + "a".repeat(32);
const pdfRun = {state: "launch_requested", preview_url: previewUrl, preview_type: "application/pdf", preview_name: "report.pdf"};

test("PDF preview rejects an HTTP error without claiming the document loaded", async () => {
  const {elements} = setup(null, {
    runResult: pdfRun,
    previewResponse: {ok: false, headers: {get: () => "application/json"}},
  });
  await elements.get("#run").listeners.click();
  assert.match(elements.get("#previewStatus").textContent, /unavailable/);
  assert.equal(elements.get("#previewBody").children.length, 0);
  assert.equal(elements.get("#runStatus").textContent, "Launch requested — verify the viewer window");
});

test("PDF preview verifies MIME and bytes before creating the viewer", async () => {
  const {elements, revokedUrls} = setup(null, {
    runResult: pdfRun,
    previewResponse: {ok: true, headers: {get: () => "application/pdf"}, blob: async () => ({size: 100})},
  });
  await elements.get("#run").listeners.click();
  const viewer = elements.get("#previewBody").children[0];
  assert.equal(viewer.tag, "iframe");
  assert.equal(viewer.src, "blob:verified-pdf");
  assert.match(elements.get("#previewStatus").textContent, /PDF bytes verified/);
  viewer.onload();
  assert.match(elements.get("#previewStatus").textContent, /check that the document is visible/);
  assert.doesNotMatch(elements.get("#previewStatus").textContent, /PDF preview response loaded/);
  await elements.get("#run").listeners.click();
  assert.deepEqual(revokedUrls, ["blob:verified-pdf"]);
});

test("PDF preview refuses a successful response with a non-PDF MIME type", async () => {
  const {elements} = setup(null, {
    runResult: pdfRun,
    previewResponse: {ok: true, headers: {get: () => "text/html"}},
  });
  await elements.get("#run").listeners.click();
  assert.match(elements.get("#previewStatus").textContent, /unavailable/);
  assert.equal(elements.get("#previewBody").children.length, 0);
});
