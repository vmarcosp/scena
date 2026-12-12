# CLI reference

Use the Scena CLI to open HTML, manage local review access, or work with a hosted review. Run `scena --help` for the commands supported by your installed version.

## Local commands

| Command | Purpose |
| --- | --- |
| `scena open FILE_OR_FOLDER` | Open a local HTML file or a folder containing `index.html`. |
| `scena open --review REVIEW_ID` | Reopen a saved review in the current profile. |
| `scena tailnet REVIEW_ID [--write]` | Create a Tailscale read link or private author link. |
| `scena share REVIEW_ID --tunnel` | Create a guest invite through a Quick Tunnel. |
| `scena share list [REVIEW_ID]` | List invite metadata, optionally for one review. |
| `scena share revoke INVITE_ID` | Revoke one invite and its sessions. |
| `scena share stop REVIEW_ID` | Stop the review's tunnel. |
| `scena stop` | Stop the service for the current profile. |
| `scena update` | Replace the binary and restart the current profile if it is running. |

Use `open --no-browser` to suppress the desktop launch. Use `open --json` to get the review ID, review URL, private launcher URL, and source path in one object.

## Thread commands

| Command | Purpose |
| --- | --- |
| `scena threads list REVIEW_ID [--json]` | Read open and resolved threads. |
| `scena threads show REVIEW_ID/THREAD_ID [--json]` | Read a conversation and its target evidence. |
| `scena threads comment REVIEW_ID --anchor ID --body TEXT` | Start a thread on an authored anchor. |
| `scena threads reply REVIEW_ID/THREAD_ID --body TEXT` | Reply in an existing thread. |
| `scena threads watch REVIEW_ID [--follow]` | Wait for queued feedback on a local review. |
| `scena threads ack REVIEW_ID/THREAD_ID` | Acknowledge delivery on a local review. |
| `scena threads dispatch REVIEW_ID --agent codex` | Run an agent to handle queued feedback on a local review. |

List, show, comment, and reply also accept a hosted destination. See [agent delivery](/docs/agents/) for dispatcher options.

## Hosted commands

Run `scena hosted setup` for prompts. The wizard, diagnostics and sample require a release with a hosting archive or a [matching source build](/docs/deploy/#build-from-a-checkout).

| Command | Purpose |
| --- | --- |
| `scena hosted setup [--dry-run] [--json]` | Plan or generate a new deployment. Use `--target compose`, `portainer` or `fly`. |
| `scena hosted setup --deploy --secret-file FILE` | Start a new local Compose project and wait for container health. |
| `scena hosted doctor --data-dir DIR` | Check storage and administrator state as the service user. |
| `scena hosted doctor --public-url APP --preview-origin PREVIEW` | Check routing and versions. Add `--review ID` to test the event stream after login. |
| `scena hosted doctor --backup FILE` | Inspect a private SQLite snapshot before a restore rehearsal. |
| `scena hosted first-review --create-organization NAME` | Publish a built-in sample as a new organization owner. For an existing team use `--organization ID`. |
| `scena hosted bootstrap --data-dir DIR` | Issue the initial administrator code on the server. Keep it private. |
| `scena hosted backup --data-dir DIR --backup FILE` | Take a standalone SQLite snapshot. |
| `scena hosted restore --data-dir NEW_DIR --backup FILE` | Restore on separate storage and invalidate sessions. |
| `scena publish FILE_OR_FOLDER` | Publish a portable artifact. Add `--review REVIEW_ID` to update an existing review. |
| `scena list` | List hosted reviews. |
| `scena export REVIEW_ID -o FILE` | Download the current portable HTML. Omit `-o` to print it to stdout. |
| `scena serve --listen ADDRESS --data-dir DIR --public-url URL --preview-origin ORIGIN` | Run a hosted instance. |

Pass `--remote URL` or set `SCENA_REMOTE` for hosted client commands. Use the hosted app URL. [Configuration](/docs/configuration/) lists the server variables.

See [Deploy Scena](/docs/deploy/) for configuration, login and recovery.
