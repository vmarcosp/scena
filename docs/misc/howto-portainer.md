# Run Scena in a Portainer stack

Use a Docker Standalone environment and an existing HTTPS reverse proxy
on the same Docker host. The proxy and Scena share a Docker network. Two
DNS names, one for the app and one for isolated previews, point to the
proxy. SQLite stays in a private directory on the Docker host.

The stack starts in Docker Standalone with Docker Compose and Keycloak.
Both hostnames pass readiness checks after a restart. This recipe still
needs a deployment test through the Portainer interface.

## Prepare the Docker host

Run these commands on the Docker host that Portainer manages. The
[stack](../../deploy/portainer/compose.yaml) uses absolute host paths.
Update the bind sources in the stack if you use a different directory.

Use the [OIDC setup guide](howto-authenticated-hosting.md#configure-dns-tls-and-sign-in)
to prepare the files. Register `https://reviews.example.org/auth/callback/local`
for the example OIDC provider. Replace the hostname and use the provider
ID from your configuration. Mount the secret using the filename referenced
by `client_secret_file`. The examples use paths under `/secrets` in the
container. If the provider uses a private CA, copy its bundle to the same
directory and point `ca_file` at the container path.

```sh
sudo install -d -m 0700 -o 568 -g 568 /srv/scena/data /srv/scena/config /srv/scena/secrets
sudo install -m 0400 -o 568 -g 568 ./auth.json /srv/scena/config/auth.json
sudo install -m 0400 -o 568 -g 568 ./secrets/oidc-client-secret /srv/scena/secrets/oidc-client-secret
```

## Deploy the stack

1. Download and extract the hosting archive from the
   [Scena release](https://github.com/vmarcosp/scena/releases) you want to run.
   Install the matching Scena CLI on your computer.
   Keep the image reference in its `SCENA_IMAGE` file.
2. In Portainer, select the Docker Standalone environment. Open **Stacks**
   and choose **Add stack**. Set the name to `scena`.
3. Paste [compose.yaml](../../deploy/portainer/compose.yaml) into the
   **Web editor**. Set the following environment variables in Portainer.
4. Choose **Deploy the stack**. Check that the container becomes healthy.
   Inspect the container logs if it exits or stays unhealthy.
   [Portainer stack editor](https://docs.portainer.io/user/docker/stacks/add)

| Variable | Value |
| --- | --- |
| `SCENA_IMAGE` | The full image reference in the release archive's `SCENA_IMAGE` file. |
| `SCENA_PUBLIC_URL` | The HTTPS app origin, such as `https://reviews.example.org`. |
| `SCENA_PREVIEW_ORIGIN` | The distinct HTTPS preview origin, such as `https://preview.example.org`. |
| `SCENA_PROXY_NETWORK` | The existing Docker network that the proxy uses. |

## Route both hostnames

Use the same upstream, `http://scena:8787`, for both hosts. Preserve the
original Host header and terminate TLS for both names at the proxy. Keep
port 8787 private. For server-sent events (SSE), disable response buffering
and allow long-lived requests.

For Caddy on the shared Docker network, both sites can use one block.
Caddy preserves the Host header for this HTTP upstream and streams SSE
responses. [Caddy reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

```caddyfile
reviews.example.org, preview.example.org {
	reverse_proxy http://scena:8787
}
```

Verify both names from the author's computer.

```sh
curl -fsS https://reviews.example.org/healthz
curl -fsS https://preview.example.org/healthz
scena hosted doctor --public-url https://reviews.example.org \
  --preview-origin https://preview.example.org --json
```

## Bootstrap the administrator

Sign in using the app hostname. In Portainer, open the Scena container's
**Console** and connect using `/bin/sh` as user `scena`. Run the following.

```sh
scena hosted bootstrap --data-dir /data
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
without a reload. The review event stream should return `text/event-stream`
and stay open in the browser's Network panel.

## Upgrade and recover

Take a SQLite snapshot before updating `SCENA_IMAGE` in the stack. Run these
commands on the Docker host with the current release archive. Use a fresh
filename for each snapshot and a fresh directory for each restore.

```sh
SCENA_IMAGE=$(cat ./SCENA_IMAGE)
SCENA_SNAPSHOT="scena-$(date -u +%Y%m%dT%H%M%SZ).sqlite3"
sudo install -d -m 0700 -o 568 -g 568 /srv/scena/backups
docker run --rm --entrypoint scena \
  --mount type=bind,src=/srv/scena/data,dst=/data \
  --mount type=bind,src=/srv/scena/backups,dst=/backups \
  "$SCENA_IMAGE" hosted backup --data-dir /data --backup "/backups/$SCENA_SNAPSHOT"

sudo install -d -m 0700 -o 568 -g 568 /srv/scena/restore
docker run --rm --entrypoint scena \
  --mount type=bind,src=/srv/scena/restore,dst=/data \
  --mount type=bind,src=/srv/scena/backups,dst=/backups,readonly \
  "$SCENA_IMAGE" hosted restore --data-dir /data --backup "/backups/$SCENA_SNAPSHOT"
```

Copy snapshots to protected storage off the Docker host. Keep a protected
copy of the auth configuration and secret files separately. Complete the
[restore rehearsal](howto-authenticated-hosting.md#upgrade-back-up-or-restore)
on an isolated instance before changing production routing.
