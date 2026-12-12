# Run Scena on Fly.io

Run one Scena Machine and one Fly Volume in the same region. Both HTTPS
hostnames enter through Fly Proxy and reach the same Machine. The volume
holds the SQLite database and the OIDC configuration. Expect downtime
during a deploy or a host outage. [Fly Volumes](https://fly.io/volumes/)

Both TOML files pass `fly config validate --strict` with Fly CLI 0.5.32.
This recipe still needs a deployment test on Fly.io.

## Prepare the volume and credentials

1. Install the Fly CLI and sign in. Pick an available app name and region.
2. Download and extract the hosting archive from the
   [Scena release](https://github.com/vmarcosp/scena/releases) you want to run.
   Install the matching Scena CLI on your computer.
   Set the app name and region in [fly-prepare.toml](../../deploy/fly/fly-prepare.toml)
   and [fly.toml](../../deploy/fly/fly.toml). Both use the same image digest.
   If you use files from a checkout, copy the reference from the release
   archive's `SCENA_IMAGE` file into both TOML files. Set the two HTTPS
   origins in `fly.toml` with separate hostnames.
3. Prepare `auth.json` and its secret files using the
   [OIDC setup guide](howto-authenticated-hosting.md#configure-dns-tls-and-sign-in).
   Register `https://reviews.example.org/auth/callback/local` for the example
   OIDC provider. Replace the hostname and use the provider ID from your
   configuration. Set `client_secret_file` to the full path under
   `/mnt/scena/secrets`. Adjust `ca_file` too if you use a private CA.
   Keep these files in a private directory outside the checkout.

Run from the extracted archive or checkout. Change the examples to match
both TOML files.

```sh
cd deploy/fly
FLY_APP=scena-example
FLY_REGION=iad
SCENA_AUTH_DIR="$HOME/.config/scena-fly"
fly apps create "$FLY_APP"
fly volumes create scena_data --app "$FLY_APP" --region "$FLY_REGION" --size 1
fly deploy --app "$FLY_APP" --config fly-prepare.toml --ha=false --no-public-ips
fly ssh console --app "$FLY_APP" --command \
  'chmod 0711 /mnt/scena'
fly ssh console --app "$FLY_APP" --command \
  'install -d -m 0700 -o 568 -g 568 /mnt/scena/data /mnt/scena/config /mnt/scena/secrets'
fly ssh sftp put --app "$FLY_APP" --mode 0400 \
  "$SCENA_AUTH_DIR/auth.json" /mnt/scena/config/auth.json
fly ssh sftp put --app "$FLY_APP" --mode 0400 \
  "$SCENA_AUTH_DIR/secrets/oidc-client-secret" /mnt/scena/secrets/oidc-client-secret
fly ssh console --app "$FLY_APP" --command \
  'chown 568:568 /mnt/scena/config/auth.json /mnt/scena/secrets/oidc-client-secret'
```

The first deploy runs a sleep process so SSH can prepare the mounted volume
before Scena starts. It exposes no public service. Repeat the upload and
ownership steps for each referenced file. Use the appropriate filenames
for your provider. The serving process uses UID and GID 568.

## Deploy and connect both hostnames

```sh
fly deploy --app "$FLY_APP" --config fly.toml --ha=false --no-public-ips
fly machine list --app "$FLY_APP"
fly volumes list --app "$FLY_APP"
fly ips allocate-v6 --app "$FLY_APP"
fly ips allocate-v4 --shared --app "$FLY_APP"
fly certs add reviews.example.org --app "$FLY_APP"
fly certs add preview.example.org --app "$FLY_APP"
```

Check that one Machine mounts `scena_data`. Use the DNS records printed
for each certificate. Both names must target this app. Fly Proxy terminates
TLS and forwards both hosts to port 8787. Keep the original Host header if
you add another proxy. Keep the server-sent events (SSE) response unbuffered
and allow long-lived requests. [Fly custom domains](https://docs.fly.io/networking/custom-domain)

```sh
fly certs check reviews.example.org --app "$FLY_APP"
fly certs check preview.example.org --app "$FLY_APP"
curl -fsS https://reviews.example.org/healthz
curl -fsS https://preview.example.org/healthz
scena hosted doctor --public-url https://reviews.example.org \
  --preview-origin https://preview.example.org --json
```

Use `fly logs --app "$FLY_APP"` to check startup errors. Check the OIDC files,
absolute paths, and ownership if the server never listens.

## Bootstrap the administrator

Sign in to the app in your browser. Run this command as a Fly app operator.

```sh
fly ssh console --app "$FLY_APP" --user scena --command \
  'scena hosted bootstrap --data-dir /mnt/scena/data'
```

Enter the one-time credential at `https://reviews.example.org/auth/bootstrap`
in the signed-in browser. Sign in from your local CLI.

```sh
export SCENA_REMOTE=https://reviews.example.org
scena auth login
scena auth status
```

Follow the
[CLI and review walkthrough](howto-authenticated-hosting.md#bootstrap-and-share-a-review)
to create an organization and publish an artifact.
Open the review in two browser sessions and confirm a new comment arrives
without a reload. In the browser's Network panel, check that the review
event stream returns `text/event-stream` and stays open.

## Upgrade and recover

Take a SQLite snapshot before changing the image reference in `fly.toml`.
Use the reference from the new release archive and deploy with `fly.toml`.

```sh
umask 077
SCENA_BACKUP_DIR=$(mktemp -d)
fly ssh console --app "$FLY_APP" --user scena
```

Run these commands in the Machine's SSH session. Copy the directory path
printed by `mktemp`.

```sh
SCENA_REMOTE_BACKUP_DIR=$(mktemp -d)
printf '%s\n' "$SCENA_REMOTE_BACKUP_DIR"
scena hosted backup --data-dir /mnt/scena/data \
  --backup "$SCENA_REMOTE_BACKUP_DIR/scena.sqlite3"
exit
```

On your computer, replace `/tmp/tmp.example` with that directory path.

```sh
SCENA_REMOTE_BACKUP_DIR=/tmp/tmp.example
fly ssh sftp get --app "$FLY_APP" \
  "$SCENA_REMOTE_BACKUP_DIR/scena.sqlite3" "$SCENA_BACKUP_DIR/scena.sqlite3"
chmod 0600 "$SCENA_BACKUP_DIR/scena.sqlite3"
scena hosted restore --data-dir "$SCENA_BACKUP_DIR/restore" \
  --backup "$SCENA_BACKUP_DIR/scena.sqlite3"
```

Keep the downloaded backup on protected storage outside Fly.io. After
checking the download, remove the temporary snapshot from the Machine.
Keep a protected copy of the OIDC files separately. Complete the
[restore rehearsal](howto-authenticated-hosting.md#upgrade-back-up-or-restore)
on an isolated instance before changing production routing.
