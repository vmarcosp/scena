---
name: scena-self-host
description: Set up, diagnose, upgrade, or recover an authenticated Scena server with Docker Compose, Google or OIDC, and isolated HTML previews.
---

# Run a Scena instance

Use the installed CLI as the source of truth. Run `scena --version` and
`scena hosted setup --help`. If setup is missing, install a matching release
with a hosting archive before continuing. For other platforms, use the
[deployment guides](https://github.com/vmarcosp/scena/blob/main/docs/misc/howto-self-host.md).

## Inspect first

Confirm the target host, Docker Compose version, disk space, existing volumes,
proxy and two distinct DNS names. Ask for the missing choices only. Check
whether this is a new installation, maintenance or recovery. Preserve the
existing Compose project name, configuration and data. Never turn a private
trusted server into a public endpoint. Migration is a separate operation.

## Prepare a new instance

1. Run `scena hosted setup --app "$APP_HOST" --preview "$PREVIEW_HOST" --issuer "$ISSUER" --client-id "$CLIENT_ID" --output "$NEW_DIR" --dry-run --json`.
   Use hostnames without schemes. Google uses `https://accounts.google.com`.
   Add `--external-proxy` for an existing proxy on the host.
2. Show the callback from the plan. The operator registers the web client.
   Repeat without `--dry-run` in a new private directory. The operator writes
   the secret directly to the indicated file. Never request its value in chat,
   print the environment or capture login codes in logs.
3. Follow the generated permission steps. The image runs as 568:568. Point
   both names at the proxy. Preserve Host and stream events without buffering.
   Caddy binds to loopback until the operator chooses a reachable interface.
4. In that directory run `docker compose config --quiet`, `docker compose pull`
   and `docker compose up -d`. Check `docker compose ps`. Keep port 8787 private.

## Verify the first review

Run `docker compose exec -T scena scena hosted doctor --data-dir /data --json`.
From the client network run `scena hosted doctor --public-url "https://$APP_HOST" --preview-origin "https://$PREVIEW_HOST" --json`.
Report failed checks with their suggested fixes. Check DNS, TLS, and Host
routing when the container is healthy but the remote checks fail.

For an unassigned administrator, have the operator sign in, run
`docker compose exec scena scena hosted bootstrap --data-dir /data` in
their own terminal and submit the code at the app's `/auth/bootstrap`.
Never issue a new code on an initialized instance.

Set `SCENA_REMOTE` to the app URL. Use `scena auth login` and
`scena auth status`. With the owner's user ID, run
`scena org create "Product" --owner "$OWNER_ID"` for a new organization only.
Publish an approved example with `scena publish ./proposal.html --organization "$ORG_ID"`.
Verify the preview loads. Have a second account comment, then revoke access
and verify the change in that session. Remove temporary grants.

## Maintain and recover

Record the running image digest and volume before changes. Use
`scena hosted backup --data-dir /data --backup /backup/new.sqlite3` as the
service user with a separate writable backup mount. Store the provider
configuration and secrets separately. Restore with `scena hosted restore`
into a new private directory, run doctor there and test sign-in and a known
review before switching traffic. Restored sessions and credentials are revoked.
Never delete volumes during an update.

Report the hostnames, version, volume, passed checks, untested steps and
next action. Omit secrets, codes, cookies and private review content.
