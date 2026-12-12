# Open the first Scena review

Run commands on the machine that should run Scena. For a new team instance,
run setup on the Docker host and publish from the machine with the HTML file.
Install the CLI on both machines if they differ.

Run `scena --version` and `scena start --help`. If Scena is missing, install
it in the user's home directory and check the version again.

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash
```

The default executable is `~/.local/bin/scena`. Use that path if the agent's
shell lacks it. The installer leaves the active skill in place. If the CLI
predates `scena start`, use the corresponding commands below or update Scena
if the user asks. An update can interrupt reviews in the current profile.

Use the location in the user's request. When the request leaves it open,
start locally if the user is at the same desktop. Use the built-in sample
if the user wants to try Scena and has no file. Pass the source path when
starting a review of their own HTML. Run `scena start [path]` when the user
wants to choose in a terminal. For an agent shell, use the headless forms.

## On this desktop

Run `scena start --local --headless --no-browser --json` for the sample. Add the
HTML path for an existing file. Use `launcher_url` to open the author view in
the user's browser on this machine. Keep that URL private. An older CLI can run
`scena open ./proposal.html --json`.

## From another device on a private network

Use `scena start ./proposal.html --ip 192.168.1.2 --headless --json` with a
private IP assigned to the Scena host. For Tailscale, use `--tailscale` in
place of `--ip 192.168.1.2`. Add `--write` when the author requests a link that
accepts comments. The Scena process and source stay on the author's machine.

With an older CLI, run `scena open ./proposal.html --json`, then run
`scena tailnet <review-id>` for Tailscale. Check `scena tailnet --help` for
`--ip` before using another VPN or LAN address. Send the full review URL to
its intended recipient. Keep write links private. Confirm that the recipient
can reach the selected private interface.

## On a new server by private IP

Use this for a permanent review library on a trusted LAN or VPN. Confirm the
host and private IP. Explain that anyone who reaches the HTTP service can
read, publish, edit, and download every review. Get the operator's agreement
before using `--accept-full-access`. Keep both ports inside the trusted network.

Run this on the server. Add `--dry-run` to check the plan first. If a port is
in use, select a free port with `--app-port` or `--preview-port`.

```sh
scena hosted setup --headless --private-ip 192.168.1.2 \
  --accept-full-access --output scena-private --deploy --json
```

Use the returned app URL to open the first review from the client. If startup
fails after setup writes its files, diagnose the saved deployment in place.
Keep the original directory and data volume.

## On an authenticated server

Use authenticated hosting when viewers must sign in, whether they connect
through a private network or over the internet. Confirm two distinct HTTPS
names and an OIDC provider. A provider can assign the names when the operator
has no domain of their own. Check the [deployment guide][deploy] for TLS and
proxy routing and [managed HTTPS names][managed-names] for assigned names.

Run `scena hosted setup` for the terminal wizard. From an agent shell, get the
callback by planning the deployment. Use the exact issuer URL. Google uses
`https://accounts.google.com`. This example assumes an existing proxy that
routes both names to `127.0.0.1:8787` and preserves the `Host` header.

```sh
scena hosted setup --headless --app "$APP_HOST" --preview "$PREVIEW_HOST" \
  --issuer "$ISSUER" --client-id "$CLIENT_ID" --output "$NEW_DIR" \
  --external-proxy --dry-run --json
```

Use a placeholder client ID for this plan if the operator needs the callback
before creating the OIDC client. Have them register the callback and save the
client secret to a private file they own, with mode `0600`. Rerun with the
actual client ID and add `--deploy --secret-file "$PRIVATE_FILE"` in place of
`--dry-run`. For Caddy, use `--bind-ip` with a reachable local interface in
place of `--external-proxy`. Run setup and diagnostics yourself when authorized.

Use the `next_steps` from setup to verify the app and preview from the client
network. On a new instance, have the operator sign in and finish administrator
bootstrap. The operator runs `docker compose exec scena scena hosted bootstrap
--data-dir /data` from the deployment directory and enters the code at the
app's `/auth/bootstrap`. Keep secrets and bootstrap codes in the operator's
terminal or secret store. Skip bootstrap if an administrator already exists.

## Publish and check

For a server that already runs, start with its app URL and skip server setup.
Run `scena start --remote "$APP_URL" --headless --json` for the sample. Add the
HTML path to publish an artifact. For an authenticated instance, check the
client login with `scena --remote "$APP_URL" auth status`. Ask the operator to
complete browser sign-in with `scena --remote "$APP_URL" auth login` as needed.
Scena uses the account's only organization by default. If there are several,
list them with `scena --remote "$APP_URL" org list` and pass `--organization`.
For a new instance, choose its first organization name with the operator.
Use `scena --remote "$APP_URL" hosted first-review --create-organization Product`
for the sample. To publish the operator's HTML first, get their user ID from
`auth status` and create the organization with
`scena --remote "$APP_URL" org create Product --owner "$USER_ID"`. Then
publish their HTML into the new organization.

Check the review in a browser from the reader's network when available. Check
that the preview loads and that the intended reader can view or comment. Give
the review URL first, then the review ID and source path if there is one.

[deploy]: https://github.com/vmarcosp/scena/blob/main/docs/misc/howto-self-host.md
[managed-names]: https://github.com/vmarcosp/scena/blob/main/docs/misc/howto-self-host.md#use-managed-https-names
