import {classifyCommand} from "./commands.mjs";
import {localPreview} from "./preview.mjs";

const $ = selector => document.querySelector(selector);
const command = $("#command"), voice = $("#voice"), result = $("#result"), connection = $("#connection"), run = $("#run");
const preview = $("#preview"), previewBody = $("#previewBody"), previewStatus = $("#previewStatus");
const voiceStatus = $("#voiceStatus");
let previewGeneration = 0;

function render(state, message, evidence = "") {
  result.querySelector("strong").textContent = String(state || "blocked").replaceAll("_", " ").toUpperCase();
  result.querySelector("p").textContent = `${message}${evidence ? `\n\n${evidence}` : ""}`;
}

function clearPreview() {
  previewGeneration++;
  preview.hidden = true;
  previewBody.replaceChildren();
  previewStatus.textContent = "";
}

function showPreview(output) {
  const selected = localPreview(output);
  if (!selected) return;
  const generation = previewGeneration;
  const link = document.createElement("a");
  link.href = selected.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = selected.type === "application/pdf" ? "Open PDF preview in a new tab" : "Open image preview in a new tab";
  if (selected.type.startsWith("image/")) {
    const image = document.createElement("img");
    image.alt = selected.name;
    image.onload = () => { if (generation === previewGeneration) previewStatus.textContent = `Image loaded: ${selected.name}`; };
    image.onerror = () => { if (generation === previewGeneration) previewStatus.textContent = "Image preview could not load. Run the task again."; };
    image.src = selected.url;
    previewBody.append(image);
    previewStatus.textContent = `Loading image: ${selected.name}`;
  } else {
    previewStatus.textContent = `PDF selected: ${selected.name}. Open it in a tab to view it.`;
  }
  previewBody.append(link);
  preview.hidden = false;
}

async function checkLocalAgent() {
  try {
    const response = await fetch("http://127.0.0.1:8721/api/snapshot");
    if (!response.ok) throw new Error();
    connection.textContent = "Local agent connected";
  } catch {
    connection.textContent = "Browser mode · local agent offline";
  }
}

function browserRun(text) {
  return new Promise(resolve => chrome.runtime.sendMessage({kind: "browser-run", command: text}, output => {
    if (chrome.runtime.lastError || !output) {
      resolve({state: "blocked", message: chrome.runtime.lastError?.message || "The browser action did not return a result."});
    } else resolve(output);
  }));
}

chrome.runtime.sendMessage({kind: "active-tab"}, tab => {
  $("#tabTitle").textContent = tab?.title || "No active tab";
  $("#tabUrl").textContent = tab?.url || "";
});

run.addEventListener("click", async () => {
  const text = command.value.trim();
  clearPreview();
  if (!text) return render("blocked", "Type or dictate a command first.");
  run.disabled = true;
  try {
    const plan = classifyCommand(text);
    if (plan.kind !== "local") {
      const output = await browserRun(text);
      render(output.state, output.message, output.evidence);
      return;
    }
    const response = await fetch("http://127.0.0.1:8721/api/run", {
      method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({command: text}),
    });
    if (!response.ok) throw new Error(`Local agent returned HTTP ${response.status}`);
    const output = await response.json();
    const last = output.events?.at(-1);
    render(output.state, last?.message || output.reason || "Finished", last?.evidence || output.reason || "");
    showPreview(output);
  } catch (error) {
    render("blocked", `Local agent unavailable: ${error.message}. Start RelayPilot and try again.`);
  } finally {
    run.disabled = false;
  }
});

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Recognition) {
  const recognition = new Recognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  let base = "";
  let starting = false, voiceError = false, captured = false;
  const listening = active => {
    voice.classList[active ? "add" : "remove"]("listening");
    voice.setAttribute("aria-pressed", String(active));
    voice.setAttribute("aria-label", active ? "Stop voice capture" : "Start voice capture");
    voice.title = active ? "Stop voice capture" : "Start voice capture";
  };
  recognition.onstart = () => {
    starting = false;
    voiceError = false;
    captured = false;
    base = command.value;
    listening(true);
    voiceStatus.textContent = "Listening… Speak your command.";
  };
  recognition.onresult = event => {
    if (voiceError) return;
    const words = Array.from(event.results, result => result[0]?.transcript || "").join(" ").trim();
    if (!words) return;
    captured = true;
    command.value = `${base} ${words}`.trim();
    voiceStatus.textContent = "Transcript captured. Review it before Run task.";
  };
  recognition.onerror = event => {
    starting = false;
    voiceError = true;
    listening(false);
    const messages = {
      "not-allowed": "Microphone permission denied. Allow access in Chrome or type your command.",
      "service-not-allowed": "Speech service unavailable. Check Chrome settings or type your command.",
      "audio-capture": "No microphone audio was captured. Check your device or type your command.",
      "no-speech": "No speech detected. Try again or type your command.",
      network: "Speech service network error. Try again or type your command.",
      aborted: "Voice capture stopped. Review any transcript before Run task.",
    };
    voiceStatus.textContent = messages[event.error] || "Voice capture failed. Try again or type your command.";
  };
  recognition.onend = () => {
    starting = false;
    listening(false);
    if (!voiceError) voiceStatus.textContent = captured
      ? "Voice capture stopped. Review the transcript before Run task."
      : "No speech captured. Try again or type your command.";
  };
  voice.addEventListener("click", () => {
    try {
      if (starting || voice.classList.contains("listening")) {
        voiceStatus.textContent = "Stopping voice capture…";
        recognition.stop();
      } else {
        starting = true;
        voiceError = false;
        voiceStatus.textContent = "Waiting for microphone…";
        recognition.start();
      }
    } catch {
      starting = false;
      listening(false);
      voiceStatus.textContent = "Microphone could not start. Try again or type your command.";
    }
  });
} else {
  voice.disabled = true;
  voice.title = "Use your system dictation in the command box";
  voiceStatus.textContent = "Voice capture unavailable here. Use system dictation or type your command.";
}
command.addEventListener("keydown", event => {
  if (event.ctrlKey && event.key === "Enter") { event.preventDefault(); run.click(); }
});
checkLocalAgent();
