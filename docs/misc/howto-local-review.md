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
[agent browser instructions](../../.agents/skills/scena/references/browser-preview.md).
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

## Send a comment to your agent

Open the artifact with your agent and ask it to watch the review in the
background. Wait for the agent to confirm the watch. In the comment composer,
select **Send to agent** and post. The checkbox starts unchecked for
each new comment. Scena queues the request even if the agent is offline.

The agent runs this command with the same profile that opened the review:

```sh
scena threads watch "$review_id" --follow
```

Use Claude Code Monitor or another tool that delivers each output line to
the agent. The watch stays open and prints one JSON line per request. The
`thread` field contains the reference. The next request waits for acknowledgment.
[Claude Code tools reference](https://code.claude.com/docs/en/tools-reference#monitor-tool)

If the host reports only when a command ends, omit `--follow`. The command
exits after one request. Start it again after acknowledgment. Keep one agent
assigned to each review. If the session closes, a new watcher picks up
pending requests.

The agent loads the thread, responds when needed, and acknowledges the request.
Use the reference from the watcher as `thread_ref`:

```sh
scena threads show "$thread_ref" --json
scena threads reply "$thread_ref" --attempt "${thread_ref##*/}" --body "I updated the rollback step."
scena threads ack "$thread_ref"
```

A request can appear again until the agent acknowledges it. The example uses the
thread ID as the attempt ID so retrying that reply cannot post it twice.
To bring an ordinary comment to the agent, copy its reference from the thread
menu.

## Read a review on another device

When both devices are on Tailscale, use the review ID from `scena open`:

```sh
scena tailnet REVIEW_ID --write
```

Open `dns_url` on the other device, or `ip_url` if the hostname does not
resolve. The private link lets you comment and use **Send to agent**.
Omit `--write` to get a read-only link you can share. Devices that can reach
the Tailscale port can read that review. Both links expire when you stop
Scena. After a restart, run the command again for a new link.

## Review storage

Scena leaves source HTML in place. It stores review state in `SCENA_PROFILE`,
or in `$XDG_STATE_HOME/scena` when that variable is an absolute path.
The fallback is `~/.local/state/scena`. A profile contains `reviews.sqlite3`,
one private `<review-id>.html` browser launcher per review, lock files, and
`owner.json` while the owner runs.

Without an explicit profile, Scena uses the default location for everyday reviews.
Use the same profile for the agent and manual commands.
