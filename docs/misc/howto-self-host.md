# Deploy Scena

Use one server, one persistent volume and two HTTPS hostnames. Reviewers sign
in on the app host. Their browser renders the artifact on the preview host.
Scena stores the HTML, revisions, threads and accounts in SQLite.

| Where do you want to run it? | Start here | Validation |
| --- | --- | --- |
| Linux server or VPS with Docker | [Compose](howto-authenticated-hosting.md) with Caddy or your own proxy | Local configuration and login tests |
| Docker Standalone with a web console | [Portainer](howto-portainer.md) | Local Compose runtime test, web console unverified |
| Managed Machine with a local disk | [Fly.io](howto-fly.md) | Offline configuration only |
| A trusted private network where everyone can edit | [Private server](howto-hosted-review.md) | No accounts or access controls |

Keep the private server off public networks. Use authenticated hosting for
shared instances. Plan for downtime during updates. A single volume gives
you persistence across restarts, not redundancy.

## Install the CLI

For Docker Compose, install Docker with the Compose plugin on your host.
Install Scena v0.5.0 or later on the same host. The wizard uses the matching
image from GitHub Container Registry by default.

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash
scena --version
```

If your shell cannot find Scena, add `$HOME/.local/bin` to `PATH`.
Continue to [generate a Compose directory](#generate-a-compose-directory)
or [choose a managed host](#generate-files-for-a-managed-host).

## Build from a checkout

Skip this section if you installed the release. To test changes from source,
build the CLI and server from the same checkout. Run from the repository root with
Rust, Node.js, npm and Docker installed.

```sh
npm --prefix web ci
npm --prefix web run build
cargo build --locked
export PATH="$PWD/target/debug:$PATH"
docker build -t scena:local .
scena hosted setup --help
```

Pass `--image scena:local` to setup on that Docker host. For a remote
host, push your build to a registry accessible to that host and supply
the full image reference. Never use a local-only tag on Fly.io.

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

Use the same release for the CLI and image. For a source build, follow the
[checkout instructions](#build-from-a-checkout).

Run `scena hosted setup` for prompts. The wizard shows the callback before
asking for your client ID. To preview a plan in a terminal or CI, replace
the two names and client ID below. Use DNS names your reviewers can resolve.
Choose public DNS names for automatic public certificates.

```sh
scena hosted setup --app scena.example.lan --preview scena-preview.example.lan \
  --issuer https://accounts.google.com --client-id YOUR_CLIENT_ID \
  --output scena-hosted --dry-run --json
```

Remove `--dry-run` to write the files. The output directory must be new.
For generic OIDC, use the exact issuer URL from the discovery document.
The plan prints the callback to register, the secret path and the next steps.

## Start Compose from the CLI

On the Docker host, save the client secret in a private file owned by you
with mode 0600. Use a local Docker socket and a trusted image. Prepare DNS
and the proxy before starting. This example uses an existing host proxy
that forwards both names to `127.0.0.1:8787` and preserves Host.

```sh
scena hosted setup --app reviews.example.org --preview preview.example.org \
  --issuer https://accounts.google.com --client-id YOUR_CLIENT_ID \
  --output scena-hosted --external-proxy \
  --deploy --secret-file "$HOME/.config/scena/client-secret"
```

- For Caddy, replace `--external-proxy` with `--bind-ip` and the local interface
  IP. The default loopback binding only accepts local traffic.
- Supply `--ca-file issuer-ca.pem` for a private issuer. This configures
  issuer trust inside Scena. Clients must trust the two server certificates too.
- Pass `--image "$(cat SCENA_IMAGE)"` from the hosting archive to use the
  release digest. For a checkout build, pass `--image scena:local`.
- Add `--dry-run --json` to inspect the plan without starting services or
  reading secret files. Deployment uses an isolated helper to assign the
  generated files to UID 568. It leaves the source secret alone.

If startup fails after generation, inspect `docker compose ps` and
`docker compose logs --tail 50` in the saved directory. Fix the cause and
run `docker compose up -d --wait` there. A new directory can create a different
database. Keep the original directory and project name during upgrades.

Complete [administrator bootstrap](howto-authenticated-hosting.md#bootstrap-and-share-a-review).
Sign in from your CLI and publish a sample.

```sh
export SCENA_REMOTE=https://reviews.example.org
scena auth login
scena hosted first-review --create-organization Product
```

For an existing organization, use `scena org list` and pass
`--organization ID` instead. The sample contains no local project files.
Open the review and invite someone to comment through **Manage access**.

## Generate files for a managed host

For [Portainer](howto-portainer.md), add `--target portainer --proxy-network ingress`
to the generation command. Use the actual shared Docker network name.
Import the generated stack and its `.env`. For [Fly.io](howto-fly.md), add
`--target fly --fly-app my-team-reviews --region gru`. The two TOML files use
the same app, image, region and volume. Follow the platform guide to
provision storage and transfer the provider files. Neither target creates
cloud resources or sends credentials to the provider.

## Check an installation

Run the first check as the service user on the server. Run the second from
a reviewer's network. With a private CA, set `SSL_CERT_FILE` to its PEM bundle.

```sh
docker compose exec scena scena hosted doctor --data-dir /data
scena hosted doctor --public-url https://reviews.example.org \
  --preview-origin https://preview.example.org --json
```

Local checks cover ownership, SQLite integrity, foreign keys and the
administrator. A missing administrator or missing snapshot produces a
warning. Use `scena hosted doctor --backup FILE` to check an exported snapshot.

Remote checks cover TLS, readiness, host roles, version compatibility,
anonymous login options and rejection of app requests on the preview host.
Repeat the remote check in the serving container with `--auth-config PATH`
to verify OIDC discovery and print the expected callbacks. Use the same
config, secret and CA as the running service. This cannot
verify the OAuth client's registered redirects or replace a real login.

Add `--review ID` after login to test event delivery with the saved CLI
credential. Only this probe sends the credential to the matching app host.
A failed check exits nonzero. Inspect the JSON checks, including warnings.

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
