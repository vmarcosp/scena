---
name: scena-self-host
description: Set up, diagnose, upgrade, or recover an authenticated Scena server with Compose, Portainer or Fly.io, Google or OIDC, and isolated HTML previews.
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
   Add `--external-proxy` for an existing proxy on the host. For Caddy,
   choose a local interface with `--bind-ip`. Use `--ca-file` for a private
   issuer and `--image` for a trusted local build or a release digest.
   For Portainer use `--target portainer --proxy-network "$NETWORK"`.
   For Fly.io use `--target fly --fly-app "$FLY_APP" --region "$REGION"`.
   Follow the corresponding deployment guide after generation. These
   targets only write files.
2. Show the callback from the plan. The operator registers the web client.
   If authorized to start local Compose, repeat without `--dry-run` and add
   `--deploy --secret-file "$PRIVATE_FILE"`. The operator must own that
   file and restrict it to mode 0600. Wait for readiness, then verify.
   Otherwise generate files without `--dry-run`. The operator writes
   the secret directly to the indicated file. Never request its value in chat,
   print the environment or capture login codes in logs.
3. Follow the generated permission steps. The image runs as 568:568. Point
   both names at the proxy. Preserve Host and stream events without buffering.
   Caddy binds to loopback until the operator chooses a reachable interface.
4. For manual Compose deployment, run `docker compose config --quiet` and
   `docker compose up -d --pull missing --wait` in the generated directory.
   Check `docker compose ps`. Keep port 8787 private.

## Verify the first review

Run server checks as the service user. For Compose, use
`docker compose exec -T scena scena hosted doctor --data-dir /data --json`.
For Portainer, run `scena hosted doctor --data-dir /data --json` in the
container console. For Fly.io, run it over SSH with `--data-dir /mnt/scena/data`.
Use the same console and data directory for bootstrap, backup and restore.
The Compose examples below apply only to Compose projects.

From the client network run `scena hosted doctor --public-url "https://$APP_HOST" --preview-origin "https://$PREVIEW_HOST" --json`.
Report failed checks with their suggested fixes. Check DNS, TLS, and Host
routing when the container is healthy but the remote checks fail.

For an unassigned administrator, have the operator sign in, run
`docker compose exec scena scena hosted bootstrap --data-dir /data` in
their own terminal and submit the code at the app's `/auth/bootstrap`.
Never issue a new code on an initialized instance.

Set `SCENA_REMOTE` to the app URL. Use `scena auth login` and
`scena auth status`. For a new organization only, run
`scena hosted first-review --create-organization Product`. For an existing
one, use `scena org list` and `scena hosted first-review --organization "$ORG_ID"`.
Open the printed URL. Repeat the remote doctor command with `--review "$REVIEW_ID"`
to test event streaming. This sends the CLI credential to the app origin.
For issuer discovery, repeat the remote check without `--review` inside the
server container. Add `--auth-config /config/auth.json` for Compose and
Portainer or `--auth-config /mnt/scena/config/auth.json` on Fly.io. The
probe needs the configured secret and CA. Keep them on the server. Have another account comment and
verify delivery without a reload. Revoke the grant and verify the open tab.

## Maintain and recover

Record the image digest, project name and volume. For Compose, run these
commands in the project directory before an upgrade. Store the resulting
snapshot on protected storage outside the host.

```sh
umask 077
CHECK=$(mktemp -d)
SNAP=$(docker compose exec -T scena mktemp -d)/scena.sqlite3
docker compose exec -T scena scena hosted backup --data-dir /data --backup "$SNAP"
docker compose cp "scena:$SNAP" "$CHECK/scena.sqlite3"
chmod 0600 "$CHECK/scena.sqlite3"
scena hosted doctor --backup "$CHECK/scena.sqlite3"
scena hosted restore --data-dir "$CHECK/restore" --backup "$CHECK/scena.sqlite3"
scena hosted doctor --data-dir "$CHECK/restore"
```

Keep the auth config and secrets separately. Remove the temporary container
snapshot after checking the export. Test sign-in and a known review on
isolated storage. Restored sessions and credentials are revoked. Change
`SCENA_IMAGE` in the original `.env` and run `docker compose up -d --wait`
only after authorization. Never delete the volume during an update.

Report the hostnames, version, volume, passed checks, untested steps and
next action. Omit secrets, codes, cookies and private review content.
