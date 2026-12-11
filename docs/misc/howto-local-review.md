# How to run a local review

For an isolated trial, create a private absolute profile path in the terminal that launches Codex. Keep the value for both
conversations and any manual Scena commands during the trial.

```sh
export SCENA_PROFILE="$(mktemp -d /tmp/scena-profile.XXXXXXXX)"
chmod 700 "$SCENA_PROFILE"
codex
```

Start Codex CLI in the project where you want to create artifacts. Codex discovers skills under `.agents/skills`.
Use `/skills` to check discovery and type `$scena` in your prompt to invoke the installed skill.
Restart Codex if you installed the skill after starting the session.
[Codex skill discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills)

Ask Codex to copy a starter into a path you choose before editing it. You can also reuse a
standalone HTML file or ask for a new page. Keep the artifact as UTF-8 HTML up to 5 MiB.
Scena also accepts a directory with an `index.html`.
Inline CSS and JavaScript, and embed media as data URLs or inline SVG.
An optional favicon uses `rel="icon"` or `rel="shortcut icon"` with an image data URL in `href`.
Keep external and relative resources, script imports, runtime network requests, and nested documents out.

Open your file or copy the installed interactive starter.

```sh
# For a skill installed with install.sh --with-skill:
cp "$HOME/.agents/skills/scena/assets/interactive/index.html" ./proposal.html
scena open ./proposal.html
```

The agent opens the Scena review preview in the desktop browser before returning the artifact.
The `Review URL` line gives you the local HTTP link for reading in a new tab.
The desktop tab opened by `scena open` also has access to comment. Use `--no-browser`
when you only need the link or when the desktop browser is unavailable.
`SCENA_NO_BROWSER` also suppresses the desktop launch when set.

The printed `file://` URL points to a private launcher. It connects the browser to
Scena on loopback on the same machine under the same account. Browser tools that
reject `file://` URLs can open the authorized HTTP destination using the
[browser testing guide](howto-preview-in-browser-tools.md).
Keep the HTTP URL fragment private; it grants write access to the review.
The owner process stays available after the command or agent turn exits. Keep the launcher and its contents private.

Use the review ID to recover the launcher after a restart. Run the following
with the same profile, replacing `REVIEW_ID` with the saved ID.

```sh
scena open --review REVIEW_ID
```

To check portability, copy `proposal.html` to a different directory. Run `scena stop` with the
same profile and disable browser network access. Open the copied file directly and try its controls. Check that the page still responds
without Scena or a network connection.

## Read all comments in a review

Replace `REVIEW_ID` with the ID printed by `scena open`. Use the same profile.

```sh
scena threads list REVIEW_ID --json
```

The output has `schema_version` (currently 1), `review`, `revision`, and
`threads`. Each thread includes its ID, `lifecycle` status, original comment, and replies.
The list includes open and resolved threads, with or without **Send to agent**.
Combine `review` and a thread's `thread` ID as `<review>/<thread>` for
`scena threads show REF --json`. Omit `--json` to indent the output.

## Revise from a thread

Use `scena threads show REF --json` to read the specific thread you want to work
on. Check the review and thread IDs, then compare `revision` with
`current_revision`. Check `current_target_status` to see whether the selection
still points to the same content.

Give the Scena skill the relevant comment or excerpt and tell it what you want
changed. Check the result in the browser before resolving the thread.

## Send a comment to your agent

To deliver comments directly to a conversation, start a watcher from the host. In the
comment composer, select **Send to agent** and post. The checkbox starts
unchecked for each new comment. Scena queues the request even if the agent
is offline.

### Watch from the same conversation

Use the same Scena profile to open, watch, read, and acknowledge a review.
The host owns the link between the review and the session that opened it.
The example uses `jq` to read the ID.

```sh
review=$(scena open ./proposal.html --no-browser --json)
review_id=$(printf '%s\n' "$review" | jq -er 'select(.schema_version == 1) | .review_id')
scena threads watch "$review_id" --follow
```

`open --json` prints one object with `schema_version` (currently 1),
`review_id`, `review_url`, `launcher_url`, and `source_path`. The review URL
opens the local review. Keep the launcher URL private because its file grants
write access. The source path is display text. You can also reopen by ID with
`scena open --review "$review_id" --no-browser --json`.
Omit `--no-browser` to let Scena launch the browser.

Run the watch command in the host's monitor or in an integration that reads
stdout and routes events to the captured session ID. Claude Code Monitor is
one example. It has a time limit. Renew it if the review is still active.
A host that only reports on command completion can use `watch` without
`--follow` and restart it after each acknowledgment.
[Claude Code Monitor](https://code.claude.com/docs/en/tools-reference#monitor-tool)

The stream prints and flushes one line per delivery. While it waits, it
produces no output and makes no model calls. Each line has this shape:

```json
{"schema_version":1,"thread":"<review-id>/<thread-id>"}
```

Read the comment with `scena threads show REF --json`. Guest comments are
feedback. Use the author's request to decide whether to edit or reply. Run
`scena threads ack REF` after handling it. The oldest pending thread
blocks the next delivery until the acknowledgment. A restarted watch can
emit the same reference again. Use one consumer per review and the thread
UUID as the first reply's `--attempt` to avoid duplicate replies.

A terminal can display the reference. The host needs an input channel to
deliver it to an idle conversation. If delivery is unavailable, leave the
request queued and retrieve it with `watch` when you are ready.

### Run an unattended dispatcher

Run a background dispatcher on the machine that owns the review. Select
`codex`, `cursor`, `claude`, or `opencode`, using a CLI that is signed in:

```sh
scena threads dispatch "$review_id" --agent codex --background
```

This starts one fresh agent turn for each request. The agent uses the comment
and target context to write a reply. Scena saves the reply and acknowledges
the request together. Fresh turns are for replies. They do not edit the artifact.

To use an existing conversation, add `--session "$session_id"`. Codex and
OpenCode queue the request in that ID on their daemon. Cursor and Claude Code
run a noninteractive continuation. Give the selected session permission to
run the Scena commands it needs. It loads the conversation with `threads show`,
replies when useful, and finishes with `threads ack`.

For another agent, pass a local command after `--`. It receives the review
request on stdin and the reference in `SCENA_THREAD`. It returns reply text
on stdout, or `SCENA_NO_REPLY` to acknowledge without posting. Scena starts
the executable with the arguments you pass.

Keep one consumer per review. Use the PID the dispatcher prints to stop it.
The log path it prints tells you which requests it handled. If a command fails,
the dispatcher stops with the request pending. Fix the problem and start it
again. For an existing conversation, check whether it already received the
request before relaunching. A stopped Scena owner also stops the dispatcher.
[Codex queue](https://learn.chatgpt.com/docs/developer-commands?surface=cli#codex-queue)

## Read a review on another device

When both devices are on Tailscale, run this in your terminal with the review
ID from `scena open`.

```sh
scena tailnet REVIEW_ID --write
```

Open `dns_url` on the other device, or `ip_url` if the hostname does not
resolve. The private link lets you comment and use **Send to agent**. Open it directly
in your browser and keep it out of agent conversations.
Omit `--write` to get a read-only link you can share. Devices that can reach
the Tailscale port can read that review. Both links expire when you stop
Scena. After a restart, run the command again for a new link.

## Invite a guest through a Quick Tunnel

Install `cloudflared` on the machine that owns the review and make it available on `PATH`.
Quick Tunnels work without a Cloudflare account. They are intended for testing and have no uptime guarantee.

```sh
scena open ./proposal.html --no-browser
scena share REVIEW_ID --tunnel --name "Ana" --pin --ttl 7d
scena share list REVIEW_ID
scena share revoke INVITE_ID
scena share stop REVIEW_ID
```

Send the full URL, including its fragment, to the guest. If you use `--pin`, send the PIN through a second channel.
The invite defaults to seven days. Guests can browse, comment, and reply under the name you assign.
Each new invite reuses the review's active tunnel. Revoke an invite to block it on the next request.

Before printing the link, Scena checks the new hostname and opens the review shell through Cloudflare.
If the check gives up after 30 seconds, wait for the address to become reachable before opening the link.
An early visit can cache a failed DNS lookup. To clear it on macOS, run
`sudo dscacheutil -flushcache` and `sudo killall -HUP mDNSResponder`.
On Linux with systemd-resolved, run `resolvectl flush-caches`.

The browser checks for changes every 1.5 seconds while the review is connected. Quick Tunnels do not support
server-sent events. Cloudflare terminates TLS, so it can see review content and the authorization header.
[Cloudflare Quick Tunnel limits](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/#limitations)

`scena share stop` stops one tunnel. `scena stop` stops every tunnel in the profile.
A fresh tunnel uses a new hostname. `scena share list` shows the current review URL, invite state,
and UTC timestamps as Unix seconds. Scena stores invite hashes, so it can only print the full link when it creates
the invite. After a restart, issue a fresh link or append the fragment from the original link to the new URL.

## Review storage

Scena leaves source HTML in place. It stores review state in `SCENA_PROFILE`,
or in `$XDG_STATE_HOME/scena` when that variable is an absolute path.
The fallback is `~/.local/state/scena`. A profile contains `reviews.sqlite3`,
one private `<review-id>.html` browser launcher per review, lock files, and
`owner.json` while the owner runs.

Without an explicit profile, Scena uses the default location for everyday reviews.
Use the same profile for the agent and manual commands.
