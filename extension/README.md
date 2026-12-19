# RelayPilot Chrome extension

## Install for local development

1. Start the local RelayPilot app: `py -m relaypilot.app`.
2. In Chrome, open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose this `extension` folder.
4. Pin RelayPilot. Click it to type or dictate a command, then explicitly choose **Run task**.

## Browser mode

Without the local app running, the extension can explicitly open a Google search, Gmail, Google Drive, Google Calendar, or one full HTTPS URL in the existing Chrome profile. Enter `Open https://example.com/report` to open an exact site; HTTP links, embedded credentials, and URLs with spaces are blocked. It can also read the currently active page after you click Run task. It has only `activeTab` access for page reading, not unrestricted background access to every page.

These browser commands run in Chrome even when the local app is connected. Local file commands go to the local app. Tab navigation reports the tab ID returned by Chrome; it does not claim the page loaded or that account sign-in succeeded. `Read this page` returns at most 700 visible characters from the active tab's main document and says when more text exists. If no visible text is available, it reports a blocker instead of a successful read. `Find "quarterly revenue" on this page` counts that exact phrase, ignoring case, and returns up to three short snippets. It scans at most the first 100,000 visible characters in the active tab's main page and says when more text was not searched. `Open link "Quarterly report" on this page` opens a new tab only when exactly one rendered link has that name and its destination is a routine HTTPS page. The extension checks at most 5,000 links in the main document; it reports ambiguity or a truncated scan rather than guessing. Dynamic content can change after the snapshot; frames and hidden text are not searched. RelayPilot does not claim to summarize a page without a configured planner. Reload the unpacked extension in `chrome://extensions` after updating its files.

For an exact local file or folder, enter `Open "C:\absolute\path\file.pdf"` or an allowed folder path. The local app must be running, and the path must be inside a configured `readable_folders` grant. Executable file types are blocked by the local policy.

When the local app selects a supported image, the popup shows the image after it loads and offers a link to open the preview in a tab. For a selected PDF, it shows an explicit link to the PDF preview; click that link to view it. The popup retains `launch requested` for the Windows viewer result because it cannot observe that viewer. Preview links are short-lived and work only while the local app is running. Open the popup again after it closes to run another task; its preview is not kept as permanent history.

Voice capture in the popup is optional and uses Chrome's available speech recognition service. The microphone button shows when it is listening and reports permission, device, network, and no-speech errors. Speech only fills the command box: review the transcript, then click **Run task** to submit it. If recognition is unavailable, use system dictation or type. Reload the unpacked extension after updating to version 0.10.0.

The extension does not read passwords, browser cookies, or private Google data. Google email, Drive, Calendar, Docs, and other account data require a dedicated OAuth integration with narrow user-approved scopes; that integration is intentionally not silently implied by installing the extension.
