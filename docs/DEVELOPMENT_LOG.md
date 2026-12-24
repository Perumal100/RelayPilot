# Sanitized development log

## 2026-11-19 (America/New_York)

### 02:53

- Started RelayPilot from an empty local Git repository on Windows.
- Inspected available runtime: Python 3.14, Node 24, and Git are present; GitHub CLI is unavailable.
- Implemented and tested the first end-to-end deterministic offline file workflow with policy enforcement and verification.
- Created the empty `main` bootstrap and pushed the initial tested RelayPilot source to `develop`. No PR was created and `main` has no application source.
- CI initially failed because the hosted runner does not preinstall `setuptools`; replaced the packaging-dependent test setup with a direct `src`-path test invocation.
- CI passed on `develop` after the correction; local and hosted suites each passed all five tests.

### 03:02

- Added a bounded, read-only Heat-Signal status workflow with executor-side HTTPS allow-list enforcement.
- Added mocked connected-read, offline/connectivity, and ungranted-site regression tests; local suite passed 8 tests.
- Pushed the browser milestone to `develop`; the 8-test local and GitHub Actions suites passed.
- Opened review PR #1 from `develop` to `main`.

### 03:23

- Added configurable local settings, redacted local run history, a typed Windows window/monitor adapter, planner extension interfaces, and bounded timeout reconciliation.
- Added the synthetic interactive demo, manual GitHub Pages workflow, portable zipapp packaging script, and deployment/trial guide.
- Ran and passed 15 automated tests, built and inspected `RelayPilot.pyz`, and completed a live read-only Heat-Signal status trial. The initial restricted-network trial reported a clear connectivity blocker; the permitted live retry returned visible page status.
- Remaining verification is intentionally device/account dependent: real Wispr input, interactive multi-monitor operation, sign-in/MFA handoffs, clean-PC installation, and private GitHub Pages entitlement.

### 03:27

- Observed that PR #1 had been merged externally while the final-baseline commit was in progress. Opened PR #2 for the one remaining `develop` commit and left it unmerged.
- Corrected the engine so configured folder scopes drive both planning and permission checks, then added a regression test.

### 03:50

- Replaced the dated Tkinter interface with a local-only, app-style web workspace featuring modern visual hierarchy, live evidence, local grants/history, and browser voice capture that still requires explicit task submission.
- Added a configurable local data-directory override for constrained environments. Automated validation now passes 18 tests and confirms the portable package includes UI assets.
- Local screenshot-level preview could not bind a loopback socket in the coding sandbox; interactive visual and microphone checks remain for the Windows desktop launch.

### 04:02

- Expanded deterministic local commands to count PDFs in Downloads, find/open the oldest PDF, and open approved local folders. Added editable `readable_folders` scopes.
- A routing conflict in the PDF copy command was found by tests and fixed before release. Automated suite now passes 22 tests.
- GitHub Actions exposed a Windows 8.3 short-path representation difference in a test assertion; corrected the test to compare the actual folder identity rather than path spelling.

### 04:07

- Added a Manifest V3 Chrome companion with an explicit command popup, optional voice transcription, active-tab page reading, Google search/Gmail opening, and a localhost bridge to the local executor.
- Restricted extension permissions to the active tab and local bridge; it does not silently access passwords, cookies, private Google data, or all browser tabs. Automated suite passes 23 tests and validates the manifest.
- Added a settings migration so pre-existing installations gain the new routine local actions and readable-folder scopes once, without overriding later user-managed settings.

### 04:20

- Corrected launch reporting so a completed run means the verified target was handed to Windows for default-app launch; it no longer claims the document or image is visibly open. A Windows launcher error now produces a failed run.
- Added deterministic discovery and launch requests for the newest supported image in Downloads (`.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`, `.bmp`, `.tif`, `.tiff`, `.heic`, and `.avif`).
- Added regression coverage for newest-image selection, truthful launch evidence, launch failures, and the settings migration for the new action.
- Changed the visible terminal state for file/folder opens to `launch requested`; only non-launch workflows use `completed`. This prevents the UI from asserting that a PDF or image viewer window was observed.

## 2026-11-24 (America/New_York)

- Hardened the local HTTP bridge against cross-site requests by validating loopback Host and browser Origin before dispatch, restricting CORS responses, and requiring JSON for POST.
- Added regression coverage that an untrusted website cannot trigger a run or read the local snapshot; the app UI remains able to run an ordinary local command.
- All 29 automated tests passed in the Windows environment, including the loopback HTTP integration test. The GitHub repository has been renamed from `Project-X` to `RelayPilot`.

- Added a short-lived in-app image/PDF preview for files selected by local open workflows. Preview bytes are served through a scoped token and blocked if the file changes after selection; the Windows launch state remains accurately labeled.
- Added HTTP integration coverage for preview MIME/body, cross-site rejection, changed-file invalidation, and the copied-PDF preview path.

## 2026-11-25 (America/New_York)

- Added selected-image previews and an explicit PDF preview link to the Chrome popup, using the existing short-lived local preview token. The popup validates token shape and MIME type, keeps launch-request evidence separate from displayed-image evidence, and clears stale previews on each run.
- Extended extension tests for safe local preview URLs, visible-image load state, PDF link behavior, and preview clearing. Native Chrome rendering still requires an interactive check.

## 2026-11-26 (America/New_York)

- Changed local preview delivery to open and validate the file handle before sending HTTP success headers. The preview now checks file identity as well as size and modification time, so a same-size, same-time replacement is rejected.
- Extended HTTP integration coverage for a replaced file and a removed file. All 31 Python tests passed locally on Windows; extension behavior remains covered by the separate Node suite.

## 2026-11-27 (America/New_York)

- Added deterministic `latest/newest/most recent PDF in Downloads` open commands that launch the original PDF without copying it. The existing copy workflow now accepts those alternate phrasings, still verifies the destination hash, and only opens the copy if requested.
- Kept PC-wide latest-PDF requests blocked unless the user names the supported Downloads scope. A negated copy or open instruction is respected rather than inferred as an action. Added tests for original-file launch, copy-only behavior, negation, preview registration, and scope boundaries; 37 Python tests passed locally on Windows.

## 2026-11-28 (America/New_York)

- Added exact absolute-path open commands for files and folders inside configured readable roots. Explicit files receive the existing scoped preview when supported; folder launches remain separately labeled.
- Enforced the file-open grant and a viewable-type allowlist for exact file paths, blocking executable formats and paths outside grants. Malformed path commands no longer trigger a different folder action.
- Added regression coverage for granted files/folders, blocked external and executable paths, revoked grants, malformed input, and preview registration. All 44 Python tests passed locally on Windows.
- Routed explicit drive/UNC open paths from the Chrome popup to the local executor, even when a folder name includes words such as `Share`; local grants still decide execution. The six extension tests passed locally.
- The first GitHub Windows run exposed a short-path alias (`RUNNER~1`) in the launcher target while evidence used the resolved path. The executor now rechecks grants and launches the resolved path, keeping the actual request and reported evidence aligned.

## 2026-11-30 (America/New_York)

- Changed the newest-PDF copy to create the destination with exclusive mode, preventing a pre-existing destination from being overwritten during a race. The copy checks Stop while hashing, streaming, and verifying.
- Added identity-checked cleanup of a partial destination on interruption or verification failure, while leaving pre-existing or externally replaced files intact. Added collision, mid-copy interruption, and replacement-during-cleanup tests; all 47 Python tests passed locally on Windows.

## 2026-12-02 (America/New_York)

- Expanded explicit Chrome navigation to Google Drive, Google Calendar, and full HTTPS URLs alongside Gmail and Google search. HTTP URLs, URLs with credentials or whitespace, and consequential-action wording remain blocked or handed off.
- Browser results now include the Chrome tab ID only after tab creation returns one. They retain `launch requested` because page load and sign-in are not verified. Updated extension guidance and bumped the unpacked extension to 0.6.0.
- All seven Node extension tests and 47 Python tests passed locally, including navigation routing, invalid URLs, tab creation failure, and existing local-file handoff behavior. The Python HTTP tests required loopback socket access outside the coding sandbox.
- PR #17 passed GitHub CI and was merged into `develop`. PR #16, the previous `develop` → `main` promotion, was also merged; this navigation increment has not yet been promoted to `main`.

## 2026-12-03 (America/New_York)

- Added explicit `Find "phrase" on this page` and `Search this page for phrase` Chrome commands. The extension searches a snapshot of the active tab's main-frame visible text, counts case-insensitive literal matches, and returns up to three short snippets without sending the full page text to the popup.
- Bounded work to the first 100,000 visible characters and labeled a truncated scan instead of implying the rest of the page was searched. Empty or overlong phrases are blocked. Existing Google search, local file routing, and consequential-action handoffs remain distinct.
- All eight Node extension tests passed locally, including literal metacharacter matching, truncated-page reporting, browser routing, and plain-text popup rendering. A live Chrome page check remains outstanding.

## 2026-12-05 (America/New_York)

- Corrected `Read this page` evidence to request only the first 700 visible characters from Chrome and say when more text exists. A page with no visible text now reports a blocker instead of a successful read.
- Added tests for short and long page snapshots, truncation messaging, empty text, and the existing browser command paths. All nine Node extension tests passed locally. The unpacked extension version is 0.8.0; a live Chrome page check remains outstanding.

## 2026-12-09 (America/New_York)

- Added a visible voice-capture status to the Chrome popup, including listening, transcript-ready, no-speech, permission denial, audio capture, service, and network states. The microphone button now exposes its pressed state to assistive technology.
- Recognition errors survive the subsequent end event, and a synchronous start failure is shown rather than silently ignored. Speech continues to fill only the command box; Run task remains an explicit click.
- All ten Node extension tests passed locally, including mock recognition sessions and verification that speech never submits a task automatically. Chrome microphone permission and service behavior still need an interactive trial.

## 2026-12-10 (America/New_York)

- Brought the local workspace voice feedback into line with the Chrome popup: listening, transcript-ready, no-speech, permission, audio, service, network, and start-failure states are visible beside the microphone control. Recognition errors survive the end event.
- Corrected continuous dictation to rebuild from all current recognition results, avoiding lost earlier words when the browser updates a later result. The microphone button now exposes its pressed state; Run task remains explicit.
- Added a simulated local UI speech test to the Node CI command. All 12 Node tests passed locally. Real microphone permission, speech-service behavior, and visual layout still require an interactive Windows trial.

## 2026-12-23 (America/New_York)

- Corrected local discovery scope reporting. `Open my oldest PDF on my PC` no longer silently searches Downloads; latest PDF or picture requests naming Documents no longer fall through to opening that folder. These commands now block with a clear Downloads-only scope reason.
- An oldest-PDF request that says `do not open` now finds the file without launching a viewer. Updated the README example to name Downloads explicitly.
- Eight focused planner and executor tests passed locally, including supported launches, unsupported scopes, and negated open behavior. The first GitHub CI run exposed an older launch-error test that still used the now-blocked PC-wide wording; its fixture was updated to name Downloads. The full suite will rerun on the PR.

