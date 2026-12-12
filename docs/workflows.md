# Working with type

## Tool pages

The same workspace is available from all nine routes. When the workspace is empty, choose **try example** to load editable sample text. With existing content, choose the tool suggestion next to the text statistics. The comparison route opens the two-document example from **try a diff**.

`/json-formatter/` · `/text-compare/` · `/base64-decoder/` · `/jwt-decoder/` · `/case-converter/` · `/remove-duplicate-lines/` · `/url-encoder/` · `/markdown-preview/` · `/regex-tester/`

## Edit a draft

Drop UTF-8 files up to 25 MiB each onto the editor. Each opens separately, up to eight editors. Line breaks normalize to LF. **Tools → files** downloads the current text as TXT, JSON, CSV or Markdown. This changes the extension only. Convert the content before exporting.

Drag a desktop divider or focus it and use the arrow keys. Double-click to reset. **Mod+k → toggle focus mode** keeps one editor visible. Press Escape to return. In **tools → customize** adjust the editor background, font size, line spacing, accent and optional button sounds.

## Inspect and transform

Select text to limit a transformation. Tools run against the whole document when the selection is empty. Command previews cover inputs up to 16,000 characters. Tools previews show up to 12,000 characters or 100 data rows and 40 columns. Applying a result uses the full output.

| Input          | Operations                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------- |
| JSON           | validate, indent, compact or recursively sort keys                                            |
| JWT and Base64 | decode UTF-8, inspect JWT header and payload without verifying signatures                     |
| URLs           | inspect components, extract repeated parameters, percent encode and decode                    |
| SQL            | format or compact simple ANSI queries without comments                                        |
| CSV            | inspect a table or convert unique headers and equal-width rows to JSON                        |
| Unix time      | seconds or milliseconds to UTC                                                                |
| Markdown       | preview or copy sanitized HTML. raw HTML, links to external resources and images are stripped |
| UUIDs          | check hexadecimal group structure, one value per line                                         |
| logs           | search, highlight, extract matches or keep matching lines                                     |

**Mod+f** starts with literal, case-insensitive search. Choose regex for JavaScript patterns and capture replacements such as `$1`. Highlighting shows up to 500 matches in the preview. Operations have a time limit. A changed document invalidates an outstanding result. JSON transformations use JavaScript number precision and collapse duplicate object keys.

## Compare

Open **try a diff** or run **compare with clipboard**. Clipboard text becomes a normal, saved editor. F7 and F8 move between changes. The blue outline identifies the selected change. **A → B** copies that line to B, inserting or deleting a line when one side is blank. The accent rule marks matching removed and inserted lines, a heuristic for moved blocks.

Filters normalize casing, blank lines, whitespace runs or JSON object key order. Filtered views disable line transfers. Patch export always uses the original pair. Very large comparisons use fixed-height rows with horizontal scrolling inside each line. Opening comparison can reset native typing undo on documents of at least 100,000 characters. Save a snapshot first if you need an earlier version.

## Storage and recovery

- Small drafts live under `type:editors`. Above 1,000,000 UTF-16 code units, that key points to a record in the `type-local` IndexedDB database. Settings and custom preferences use `type:settings` and `type:appearance`.
- **Tools → workspaces** saves named snapshots. Opening one first saves the current workspace. Delete snapshots separately. Closing or clearing an editor leaves snapshots intact.
- Undo history holds up to 30 transformations per editor. Restore closed editor keeps up to eight recent editors. Both use a character budget, keep at least the newest entry and end on reload or workspace switch.
- If another tab changes the saved version, save a named snapshot of your draft before reloading. The app checks the last known value before writing. Simultaneous writes are not an atomic cross-tab transaction.
- After a crash, reload to open the last completed save. A browser shutdown can interrupt a pending write. A rendering failure offers JSON recovery. If saved data is unreadable, the app blocks overwrites. Export new edits separately before clearing site data.
- Browser storage is unencrypted and can be evicted. Clearing site data removes drafts, named snapshots, preferences and cached assets. The extension has separate storage. Downloads and clipboard copies remain outside the app.
