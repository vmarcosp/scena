# Local review initial design

We’ll build the first vertical slice from a real install to an agent edit, then extend it to general Inspect. The [requirements](requirements.md) define the complete local release. The [ADRs](../../architecture/adr/readme.md) define the shared architecture.

## Suggested source layout

```text
src/                  Rust CLI, service, preview, and persistence
web/                  React, TypeScript, Vite, and Linen styles
skills/scena/         Skill, short references, and copyable starters
tests/                Service fixtures and browser review tests
```

Start with one production Cargo package. Keep the service, preview, and storage boundaries in modules.

## Installation and local commands

`install.sh` fetches the selected Git ref and builds the web interface before the native Rust binary.
It installs the binary in `~/.local/bin`. With `--with-skill`, it also installs the skill
in `~/.agents/skills`. Otherwise, a skill manager handles skill installation and updates.
Repeating the command with the same options updates the selected components.
Linux and macOS support native x86-64 and ARM64 builds.
Build dependencies remain user-managed. See the [installation instructions](../../../README.md#install).

Package the compiled review UI with the Rust deliverable so the installed user needs the binary and skill. The build pipeline runs Vite before packaging Rust assets. A clean profile needs one install path and a way to discover the binary through the skill.

| Operation | Initial CLI shape | Behavior |
| --- | --- | --- |
| Open | `scena open <file-or-folder>` | Register the HTML artifact, start or reuse the private local review server, and print the URL and review reference. |
| Read | `scena threads show <review>/<thread> --json` | Return one review-scoped thread through the same review service as the browser. |
| Serve | `scena serve` | Run the server in the foreground for development and headless use. |

These names are the initial design. Keep the JSON envelope versioned and the reference unambiguous across workspaces. Add the owner-only artifact path to the CLI result when the source is local. Use a private local session and discovery record so a second process or fresh chat can reuse the same review. Serialize concurrent server starts and surface expired discovery records as recoverable state. The owner can stop the process. Browser opening can be a convenience around an always-readable URL.

## Review state

An artifact identifies the author’s file registration and a review identifies the conversation about it. The registry records the source locator. A copy opens as a new artifact with new review context. Moving a source can use an explicit relink to reconnect the old review. Keep the existing threads available when the file is missing. Temporary workspace cleanup follows an explicit owner action or a documented policy.

| Record | Relevant fields |
| --- | --- |
| Artifact | ID, source locator, title, accepted revision. Derive the revision from the accepted HTML bytes. |
| Review | ID, artifact ID, ordered state version. Update this when threads or the artifact revision change. |
| Thread | ID scoped to the review, state, comment body, observed revision, original target, optional current reattachment, timestamps. |
| Original target | Target kind, optional authored anchor, locator evidence, bounded visible label or quote, nearby context, and source hint where known. |

Generate the artifact ID independently of its source locator and content hash. Two equal files can have unrelated reviews. Deduplicate accepted bytes within the same artifact when the file watcher sees repeated saves.

The client tags each new comment with an attempt ID. Store the accepted attempt and thread together. A retry of the same request returns that thread, including when the subsequent artifact revision has changed. Validate the review and current revision together for a new attempt. When the preview is stale, keep the composer text and return enough current state for the reviewer to select again.

## Preview and selection

Serve the accepted revision at a preview route and sandbox it as a separate document. The bridge has an explicit mode and belongs to a single preview generation.

| Mode | Preview behavior |
| --- | --- |
| Browse | The original controls and scrolling work. |
| Element Inspect | Hover or tap to outline a sensible element. Capture the selection event before artifact actions. Give the reviewer nearby and parent targets to refine the pick. |
| Text Inspect | Use the browser’s range selection and multi-line rectangles. Capture a quote with context and preserve the current selection until the composer has the target. |
| Open thread | Resolve, scroll, and highlight through the bridge. Use a visible status if the target is unavailable. This operation never replays an artifact action. |

Keep the composer and threads outside the preview. A bridge message is input from artifact code. Validate the expected frame, generation and message shape, bound its payload, and require the user’s action in the shell before a write. Keep credentials, hidden DOM, and form values outside selection payloads.

Prefer a unique authored anchor with consistent context. An unmarked element needs corroborating evidence beyond a DOM path. A text range uses its quote, surrounding text, and an enclosing element when possible. Preserve the first observed context even when the current match changes. Keep uncertainty visible and let the reviewer choose a new target explicitly.

## Updates and recovery

Watch the artifact directory so replacement saves are observed. Re-read and validate the supported profile after batching events. Keep the last accepted preview while a failed read or invalid candidate is reported in the shell. Refresh current review state on connect and reconnect. The SPA updates the iframe when accepted HTML bytes change, and refreshes the thread panel when only review state changes.

Expose a way to close or reload an unresponsive preview. Report when a page requests resources outside the initial standalone profile. Keep the artifact unchanged on disk. Confirm that the copied artifact can run with network access turned off.

## Visual contract

Use Linen for the shell and preserve the artifact’s own styles. Follow the [Linen decision](../../architecture/adr/0006-linen-review-interface.md) and the [live mockup](../../architecture/visual/mockups.html) for floating commands and the compact panel. Treat the mockup as interaction evidence for its two fixtures. Use real touch and keyboard tests to settle focus, scrolling, and composer placement.

## Work breakdown for the run

| Slice | Build and verify |
| --- | --- |
| Repository and runtime foundation | Build the Rust binary and static review UI. Wire an isolated preview route and start the local process from the CLI. |
| Persistent review and explicit anchor | Add SQLite identities, comment writes, thread lookup, revision watch, draft recovery, and side-effect-free highlight. Gate two-asset isolation and restart. |
| Installed agent loop | Package the skill and starters. Verify checkpoint A with the supported agent and record the install, chat reference, edit, and offline evidence. |
| General Inspect and review polish | Implement unmarked element and text selection with conservative reattachment. Apply Linen and verify control behavior, focus, mobile and desktop layouts, and checkpoint B. |

Build and service checks can run as repository-backed checks. Keep the real agent and iOS Safari trials as explicit acceptance checks, with their evidence and owner visible in the plan. Translate these slices into the Junji board and Yokai checks once the run is prepared.

## Decisions to close in planning

- Confirm the initial agent and Linux installation method, process stop behavior, and how the review reference appears in chat.
- Set the initial file and selection limits, and choose how a reviewer confirms a manual reattachment.
- Decide who can perform and capture the Safari device check. Choose an open-source license before public distribution.
