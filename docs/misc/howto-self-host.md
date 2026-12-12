# Deploy Scena

Use one server, one persistent volume and two HTTPS hostnames. Reviewers sign
in on the app host. Their browser renders the artifact on the preview host.
Scena stores the HTML, revisions, threads and accounts in SQLite.

| Where do you want to run it? | Start here | Validation |
| --- | --- | --- |
| Linux server or VPS with Docker | [Compose](howto-authenticated-hosting.md) with Caddy or your own proxy | Local configuration and login tests |
| Docker Standalone with a web console | [Portainer](howto-portainer.md) | Compose configuration only |
| Managed Machine with a local disk | [Fly.io](howto-fly.md) | Offline configuration only |
| A trusted private network where everyone can edit | [Private server](howto-hosted-review.md) | No accounts or access controls |

Keep the private server off public networks. Use authenticated hosting for
shared instances. Plan for downtime during updates. A single volume gives
you persistence across restarts, not redundancy.

## Start with an agent

Install the [CLI](howto-install.md) and the operator skill separately.

```sh
npx skills add vmarcosp/scena --skill scena-self-host
```

Ask your agent to prepare a deployment. For example, “Set up Scena on this
VPS using our existing proxy and Google. Check the two hosts and show me
where to put the secret.” Register the OAuth client and complete sign-in
yourself. Keep the client secret and bootstrap code out of chat.

## Generate a Compose directory

Use a CLI built from the same release as the image. The first release with
this workflow will include a hosting archive. For a source build, use the
[checkout instructions](howto-authenticated-hosting.md#configure-dns-tls-and-sign-in).

Run `scena hosted setup` for prompts. To preview a plan in a terminal or CI,
replace the two names and client ID in this example.

```sh
scena hosted setup --app scena.example.lan --preview scena-preview.example.lan \
  --issuer https://accounts.google.com --client-id YOUR_CLIENT_ID \
  --output scena-hosted --dry-run --json
```

Remove `--dry-run` to create a new directory. Add `--external-proxy` for a
proxy running on the Docker host. The command leaves any existing directory
untouched. It prints the exact callback, secret path and remaining steps.
For generic OIDC, supply the issuer URL from the discovery document.

Follow [the sign-in and bootstrap steps](howto-authenticated-hosting.md#bootstrap-and-share-a-review).
Finish by publishing a review and receiving a comment from a second account.

## Check an installation

Run the first check as the service user on the server. Run the second from
a reviewer's network. With a private CA, set `SSL_CERT_FILE` to its PEM bundle.

```sh
docker compose exec scena scena hosted doctor --data-dir /data
scena hosted doctor --public-url https://reviews.example.org \
  --preview-origin https://preview.example.org --json
```

The local check inspects ownership, mode, SQLite integrity and administrator
status. A missing administrator produces a warning. The remote check tests
TLS, readiness on both hosts, the anonymous provider list and rejection of
app API requests on the preview host. A failed check exits nonzero.
Use a real login to verify the OAuth callback and a live review to verify
event delivery. The diagnostic sends no credentials.

## Bring another platform

Use the same image on Coolify, Dokploy, TrueNAS or another container host.
These are compatibility guidelines. We haven't tested those platforms.

- Run one replica with arguments `--authenticated --init-if-empty`. Disable
  overlapping deployments. Mount persistent local storage at `/data` with
  owner 568:568 and mode 0700. Avoid shared network filesystems.
- Mount the provider JSON and secrets read-only. Pass `SCENA_AUTH_CONFIG`,
  `SCENA_PUBLIC_URL` and `SCENA_PREVIEW_ORIGIN` as in the
  [Portainer stack](../../deploy/portainer/compose.yaml). A provider may use
  `client_secret_env` with an environment variable name instead of
  `client_secret_file`.
- Route both hosts to port 8787. Preserve Host and stream events without
  buffering. Serve HTTPS on both hosts. Never expose the backend directly.
- Probe `/healthz` for process health. Send the actual hostname to
  `/readyz` to check routing and database access.
- Keep access to a shell or an equivalent command runner for bootstrap and
  [recovery](howto-authenticated-hosting.md). Verify a restore on separate
  storage before relying on the deployment.
