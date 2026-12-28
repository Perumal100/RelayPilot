import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../src/relaypilot/ui/index.html", import.meta.url), "utf8");
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1];
assert.ok(script, "local workspace script is present");

function setup(Recognition, {runResult, snapshotFails = false} = {}) {
  const elements = new Map();
  const element = () => {
    const classes = new Set();
    return {value: "", textContent: "", listeners: {}, attributes: {}, dataset: {},
      classList: {add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name)},
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(type, callback) { this.listeners[type] = callback; },
      append() {}, replaceChildren() {}};
  };
  for (const name of ["#command", "#run", "#stop", "#voice", "#events", "#runStatus", "#history",
    "#scopes", "#voiceHint", "#preview", "#previewStatus", "#previewBody"]) elements.set(name, element());
  elements.get("#command").value = "Open";
  const requests = [];
  const context = {
    window: Recognition ? {SpeechRecognition: Recognition} : {},
    document: {querySelector: selector => elements.get(selector), createElement: () => element()},
    fetch: async (path, options) => {
      requests.push({path, method: options.method});
      if (path === "/api/snapshot" && snapshotFails) throw new Error("Snapshot unavailable");
      return {json: async () => path === "/api/run" ? runResult :
        {history: [], folders: {downloads: "Downloads", documents: "Documents"}, sites: []}};
    },
  };
  vm.runInNewContext(script, context, {filename: "relaypilot-ui.js"});
  return {elements, requests};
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

test("snapshot failure does not relabel a returned task result as blocked", async () => {
  const {elements, requests} = setup(null, {snapshotFails: true, runResult: {
    state: "launch_requested", events: [{message: "File launch requested", evidence: "Viewer not verified"}],
  }});
  await elements.get("#run").listeners.click();
  assert.equal(elements.get("#runStatus").textContent, "Launch requested — verify the viewer window");
  assert.match(elements.get("#history").textContent, /Recent activity unavailable/);
  assert.match(elements.get("#scopes").textContent, /Grants unavailable/);
  assert.equal(requests.filter(request => request.path === "/api/run").length, 1);
});
