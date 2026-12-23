# RelayPilot

RelayPilot is an early Windows task assistant with a local app-style workspace and a Chrome companion extension. You can type a command or dictate into the command box, review it, and explicitly run it. The local planner handles a defined set of file tasks without a cloud model; the extension handles a few explicit Chrome tasks. RelayPilot does not yet understand arbitrary requests or control your whole PC or Google account.

## Project status

The `develop` branch is the integration branch. Reviewed changes are promoted to `main` through pull requests. The current build includes the Chrome companion, in-app file previews, and preview integrity checks.

The source, local app, and unpacked Chrome extension are available for a developer trial. There is no signed Windows installer or hosted agent. The [synthetic demo](demo/) is intended for GitHub Pages; it is not the working app. A full interactive pass on a Windows desktop, including microphone behavior and native viewer visibility, is still outstanding.

## Try the current build on Windows

Install Python 3.11 or newer. In PowerShell:

```powershell
git clone --branch develop https://github.com/Perumal100/RelayPilot.git
cd RelayPilot
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e .
relaypilot
```

The app serves a local workspace at `http://127.0.0.1:8721` and opens it in an app-style browser window. Keep the PowerShell process running while you use it. If you already have a checkout, switch to `develop` and pull before launching. For a source-only run without installation, set `$env:PYTHONPATH = "$PWD\src"` and run `py -m relaypilot.app`.

Enter one of these supported local commands and click **Run task** or press `Ctrl+Enter`:

| Command example | Current behavior |
| --- | --- |
| `Find the newest PDF in Downloads, copy it to Documents, open the copy, and tell me where you saved it.` | Selects the newest PDF, creates the destination exclusively, verifies the destination hash, and requests a Windows default-app launch. Stop or verification failure removes a partial copy. |
| `Copy the most recent PDF in Downloads to Documents` | Copies and verifies the PDF without opening a viewer. |
| `How many PDFs are saved in my Downloads folder?` | Counts PDFs in the configured Downloads folder. |
| `Open the latest PDF in Downloads` | Selects the newest PDF from the configured Downloads folder and requests a launch without copying it. `Most recent PDF` also works. |
| `Open the oldest PDF in Downloads` | Selects the oldest PDF from the configured Downloads folder and requests a launch. |
| `Open the latest picture in my Downloads folder` | Selects the newest supported image from Downloads and requests a launch. |
| `Open "C:\Users\USER\Downloads\Report.pdf"` | Opens that exact file when its parent folder is granted. Quote paths containing spaces. The local workspace also offers a PDF or image preview. |
| `Open my Downloads folder` or `Open my Documents folder` | Requests a Windows folder launch. |
| `Open "D:\Work\Project Files"` | Opens that exact folder after `D:\Work` is added to `readable_folders`. |
| `Open my local disk D` | Requests a launch only if `D:\` is explicitly allowed in `readable_folders`. |
| `Open Heat-Signal and report the visible status` | Reads the specifically granted Heat-Signal HTTPS site; connectivity is required. |

Windows accepting a file launch does not prove that a separate viewer window appeared. RelayPilot reports `launch_requested` for that outcome. For supported images and PDFs, the local workspace also shows a short-lived preview of the selected file. The preview checks the folder grant again and expires or becomes invalid if the file changes. Other file types have no in-app preview.

Latest and oldest file discovery currently searches the configured Downloads folder. If you ask for the oldest PDF on the whole PC or a latest PDF or picture in Documents, RelayPilot explains the unsupported scope instead of opening a different folder.

## Chrome companion

Open `chrome://extensions`, enable **Developer mode**, select **Load unpacked**, choose this repository's `extension` folder, and pin RelayPilot. Reload the unpacked extension there after pulling updates. See the [extension guide](extension/README.md).

The extension recognizes `Search Google for ...`, `Open Gmail`, `Open Google Drive`, `Open Google Calendar`, `Open https://example.com/report`, `Read this page`, and `Find "quarterly revenue" on this page`. These commands run in Chrome even when the local app is connected. Navigation creates a tab and reports its Chrome tab ID without claiming that the page loaded or sign-in completed; page reading returns at most 700 visible characters and labels an incomplete excerpt, while phrase finding counts matches and shows short snippets from at most the first 100,000 visible characters of the active tab's main page. The extension sends supported local file commands to the local app, which must be running for them to work. The popup shows a selected image when its preview loads or offers a PDF preview link. It does not summarize pages, read Gmail messages or private Drive/Calendar data, or access browser passwords, cookies, and every tab. It uses Chrome's active-tab grant for page reading.

Voice capture is optional in both interfaces when the browser exposes speech recognition. It places a transcript in the command box and never submits it automatically. The Chrome popup and local workspace report microphone permission, device, network, and no-speech failures beside the voice control. Review the text before running it. Browser speech recognition may use the browser vendor's speech service; the local file planner itself does not require a cloud model.

## Settings and limits

Local settings and redacted run history are stored under `%USERPROFILE%\AppData\Local\RelayPilot`. Set `RELAYPILOT_DATA_DIR` before launch to use another local directory. The `settings.json` file contains folder and site grants, not account secrets. By default, the local file workflows use Downloads and Documents.

To allow exact paths on another drive, add the narrow parent folder to `readable_folders` in `settings.json` using JSON escaping (for example, `"D:\\Work"`), then restart RelayPilot. You can then enter `Open "D:\Work\report.pdf"` or `Open "D:\Work\Project Files"`. The existing `Open my local disk D` command requires granting `"D:\\"`. Natural-language file discovery still searches only the named supported folders; an added grant does not start a PC-wide search. `documents` is the copy destination for the supported PDF workflow.

RelayPilot checks typed actions against folder and site grants. Exact-path file opening is limited to PDF, common image, text, CSV, JSON, and modern Office document formats; executable files and shortcuts are not launched. It does not offer arbitrary shell execution. Sending messages, uploading, purchases, publishing, deletion, form submission, and other consequential actions stop at a handoff. Online or on-device model planning, general browser automation, desktop UI automation, and a signed installer are not implemented. See [design decisions](docs/DECISIONS.md), [offline behavior](docs/OFFLINE.md), and the [trial and packaging guide](docs/DEPLOYMENT.md).

## Tests and packaging

From the repository root, run the Python and extension suites:

```powershell
$env:PYTHONPATH = "$PWD\src"
py -m unittest discover -s tests -v
node --test tests/extension.test.mjs tests/ui.test.mjs
```

The extension and local UI tests use Node.js 22 in CI. [GitHub Actions](https://github.com/Perumal100/RelayPilot/actions) runs the Python and Node suites for PRs to `develop`. These tests cover the supported workflows, HTTP boundaries, and voice state handling; they do not substitute for an interactive hardware trial.

For a Python-equipped Windows machine, `powershell -ExecutionPolicy Bypass -File scripts\package.ps1` creates `dist\RelayPilot.pyz`. Run it with `py dist\RelayPilot.pyz`. This is a portable Python package, not an installer or a cloud deployment link.

---

## Portfolio

Explore related AI engineering, data, and analytics work in [Perumal Marimuthu's portfolio](https://perumal100.github.io/Portfolio/).
