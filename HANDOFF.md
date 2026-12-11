# RelayPilot handoff

## Current state

The GitHub repository is now `Perumal100/RelayPilot` (renamed from `Project-X`). `develop` is the integration branch, and `main` receives reviewed promotions. The expected command finds the newest `.pdf` under Downloads, copies it into Documents, verifies both hashes, and requests that Windows launch the verified copy when allowed.

The connected `Open Heat-Signal and report the visible status` workflow is now also available. It is read-only, checks a single granted HTTPS site, and reports a connectivity blocker instead of guessing when offline.

The local settings file makes allowed folders/sites editable, and a local JSONL history records redacted run evidence. `scripts/package.ps1` produces `dist\\RelayPilot.pyz`; `docs/DEPLOYMENT.md` contains the full trial and GitHub Pages process. The interactive synthetic demo is `demo/index.html` and the manual Pages workflow is `.github/workflows/pages.yml`.

Verified in this development environment: automated tests, portable package contents, and a live read-only Heat-Signal status response. The test results are recorded in `docs/DEVELOPMENT_LOG.md`.

The current UI is served locally by `relaypilot.webapp` and launched as an app-style browser window by `relaypilot.app`. It provides optional browser voice capture as transcription only; the user still explicitly runs each task. The local workspace now shows listening, transcript-ready, and recognition error states; an error is not replaced by a success message when the session ends. Validate the visual layout and microphone browser prompt on the interactive Windows desktop after updating from `develop`.

The Chrome popup now shows microphone state and actionable recognition errors, including permission denial, missing audio, no speech, and network/service failure. Its transcript stays in the command box for review and never triggers Run task by itself. The unpacked extension is version 0.9.0; reload it in `chrome://extensions` before a live microphone trial. Chrome microphone and speech-service behavior still require interactive validation.

Deterministic local file workflows now also cover counting PDFs in Downloads, opening the oldest PDF, opening the latest supported picture in Downloads, and opening approved local folders. File-launch evidence now accurately records the verified target and Windows launch request; it does not claim that an app window became visible. The UI records this as `launch requested`, not `completed`. Add a local folder to `readable_folders` in settings before using it; latest automated validation is recorded in the development log.

The planner now also handles `Open the latest PDF in Downloads` and `Open the most recent PDF in Downloads`. This reuses the scoped newest-PDF finder, requests launch of the original file without a copy, and offers the PDF preview. The newest-PDF copy workflow accepts `latest` and `most recent` wording while retaining hash verification; a copy-only request no longer opens a viewer. A request for the latest PDF without naming Downloads remains blocked rather than implying a PC-wide search.

The local planner now accepts `Open "C:\absolute\path\file.pdf"` and `Open "D:\Work\Folder"` for exact paths under `readable_folders`. The executor checks the folder grant and, for files, the file-open grant and a viewable-type allowlist before requesting a Windows launch. A selected PDF/image gets the same scoped in-app preview. Malformed or relative exact paths are blocked instead of falling through to an unrelated folder command. This expands precise local access without scanning the whole PC or launching executable files.

Before launch, the executor resolves the target and rechecks its grants, then passes that resolved path to Windows and records the same path in evidence. This handles Windows short-path aliases consistently.

The PDF copy workflow now creates its destination exclusively, so an existing file cannot be overwritten between a pre-check and the copy. It checks Stop during source hashing, streaming, and destination verification. If copying or verification fails after it creates a destination, cleanup checks the file identity before removing the partial copy; a pre-existing or replaced destination is never deliberately deleted. The source and destination hashes must still match before a launch request.

The Chrome popup routes drive or UNC `Open` paths to the local executor even if a folder name resembles a consequential-action word. The local policy remains the final authority, so out-of-scope paths and executable types are still blocked. Reload the unpacked extension after updating.

The Chrome companion can explicitly open Gmail, Google Drive, Google Calendar, Google search results, or one full HTTPS URL. An HTTP URL, embedded credentials, or whitespace in an explicit URL is blocked. Chrome tab creation must return a tab ID before RelayPilot reports `launch requested`; this does not verify page load or account sign-in. These commands do not grant access to private Google account data. The popup can also find an exact phrase in the active page's visible text, returning a bounded count and snippets; it labels a truncated scan and does not inspect frames or hidden text. `Read this page` now returns at most 700 visible characters and labels truncation; it blocks when no visible text is available.

The local HTTP bridge now checks the loopback Host, restricts browser Origins to its own UI and Chrome extension origins, and requires JSON for POST. Cross-site requests cannot invoke `/api/run` or read `/api/snapshot` through a browser. The loopback server still accepts explicit local command-line clients without an Origin header.

The local workspace now offers a short-lived in-app preview for selected images and PDFs. The engine records the file selected after a Windows launch request; the service issues an opaque preview token, rechecks the file scope and modification time, and streams it to the local UI. The visible image load is distinct from the native viewer launch state. Unsupported formats still use the native viewer alone.

The Chrome popup now consumes the same local preview response: it renders a selected image once loaded and provides a PDF preview link. It validates the local token path and supported MIME type before constructing a loopback URL, clears stale previews on each run, and never treats a PDF link as proof that the document opened. Reload the unpacked extension after updating this branch. Visual behavior in Chrome still needs an interactive pass.

Preview delivery now opens the selected file and validates the open handle's size, modification time, device, and file ID before sending HTTP success headers. A replaced file with identical size and timestamp receives a conflict response; a missing file receives not found. The handler owns and closes the open handle after streaming. This reduces false success responses when a file changes between selection and preview delivery; it does not prove a separate native viewer appeared.

The local PDF preview now fetches the scoped token once, checks HTTP success, PDF MIME type, and nonempty bounded bytes, then creates a viewer from those bytes. A rejected or changed-file response produces a visible preview error instead of a loaded claim. The preview releases its temporary browser URL when another task runs. The UI still asks the user to verify that the document is visible, because loading a frame does not prove rendering or a native viewer launch.

## Resume steps

1. Run `py -m unittest discover -s tests -v`.
2. Launch with `py -m relaypilot.app` and exercise the command using a non-sensitive test PDF.
3. Add Windows UI Automation behind `DesktopAdapter` and structured browser control behind `BrowserAdapter`; do not weaken `Policy` or expose shell access.
4. Continue committing all source work to `develop` and open or update a review PR. Merge it into `main` only after review.

## Still unverified on Perumal's PC

- Wispr dictation focus and submit behavior.
- Interactive Windows open action, second monitor, and mixed-DPI UI automation.
- Chrome popup navigation to Google apps and exact HTTPS URLs, including visible tab creation and sign-in behavior.
- Browser sign-in/MFA handoffs and any online planner/provider.
- Clean-machine packaged installation.
- GitHub Pages availability/deployment for this private repository, which depends on the account's Pages entitlement and an explicit manual workflow run.

