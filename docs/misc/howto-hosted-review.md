# How to run a hosted Scena review

[Choose a deployment](howto-self-host.md) for Compose, Portainer or Fly.io.
For sign-in, organizations, and private artifact access, follow the
[authenticated hosting guide](howto-authenticated-hosting.md).

Hosted mode runs a persistent single-node Scena server on a trusted private network so published artifacts and review threads stay online when the author is away.

> **Trust boundary:** This first hosted cut has no user accounts or per-review roles. Every client that can reach the hosted server on the private network shares the same permissions to view the catalog, publish or update artifacts, comment, reply, resolve threads, and download HTML.

## Requirements

- **Dedicated storage directory:** Pass `--data-dir` or `SCENA_DATA_DIR`. Scena records the store mode in SQLite on first use. Each mode rejects the other mode's store, including profiles created before the mode was recorded.
- **Separate preview origin:** Pass both `--public-url` (`SCENA_PUBLIC_URL`) and `--preview-origin` (`SCENA_PREVIEW_ORIGIN`) with distinct hosts/origins, per [ADR 0003](../architecture/adr/0003-isolated-preview.md). The same binary serves both hosts:
  - The app origin serves the catalog, review shell, and `/api/*` with `frame-src <preview-origin>`.
  - The preview origin serves only `/preview/<artifact>/<revision>` with `sandbox allow-scripts` and `frame-ancestors <app-origin>`.

## Build and run with Docker

Build the multi-stage image directly from a clean checkout:

```sh
docker build -t scena .
```

### Loopback test (no reverse proxy)

Use `127.0.0.1` for the app origin and `localhost` for the preview origin so the browser treats them as separate origins:

```sh
docker volume create scena-data
docker run -d --name scena-hosted \
  -p 127.0.0.1:8787:8787 \
  -v scena-data:/data \
  -e SCENA_LISTEN=0.0.0.0:8787 \
  -e SCENA_DATA_DIR=/data \
  -e SCENA_PUBLIC_URL=http://127.0.0.1:8787 \
  -e SCENA_PREVIEW_ORIGIN=http://localhost:8787 \
  scena
export SCENA_REMOTE=http://127.0.0.1:8787
```

### Behind a reverse proxy on a private network

Point both hostnames at a reverse proxy on the Docker host with certificates trusted by browsers and the CLI. Route both names to `127.0.0.1:8787`. Preserve the original `Host` and strip client-supplied `X-Forwarded-Host`, or replace it with the original host at the proxy. Forward event streams as they arrive so open reviews can refresh.

```sh
docker volume create scena-data
docker run -d --name scena-hosted \
  --restart unless-stopped \
  -p 127.0.0.1:8787:8787 \
  -v scena-data:/data \
  -e SCENA_LISTEN=0.0.0.0:8787 \
  -e SCENA_DATA_DIR=/data \
  -e SCENA_PUBLIC_URL=https://scena.example.lan \
  -e SCENA_PREVIEW_ORIGIN=https://scena-preview.example.lan \
  scena
export SCENA_REMOTE=https://scena.example.lan
```

To use a bind mount, create the host directory first. The image runs as UID and GID 568, so set the directory owner to `568:568` and mode to `0700` before mounting it.

## Full end-to-end run

1. **Publish an artifact from the CLI.** Use the app URL set in `SCENA_REMOTE` for the deployment above.

   ```sh
   scena publish ./proposal.html --title "Architecture proposal"
   ```

2. **Comment in the browser:** Open the printed `Review URL` (or browse the catalog at `$SCENA_REMOTE`), switch to **Comment**, pick an element or text passage, and post a comment.
3. **Update on the same link.** Set `review_id` to the printed review ID and edit `./proposal.html`. Republish to that ID.

   ```sh
   scena publish ./proposal.html --review "$review_id"
   ```

   Open tabs refresh automatically via SSE while keeping existing threads.
4. **Read or reply from the CLI.** Set `thread_ref` to the full review and thread reference copied from the browser.

   ```sh
   scena list
   scena threads list "$review_id" --json
   scena threads show "$thread_ref" --json
   scena threads reply "$thread_ref" --body "Updated in the next revision."
   ```

5. **Restart the server and verify persistence:**

   ```sh
   docker restart scena-hosted
   ```

   Reopen the same `Review URL` in a fresh browser tab and confirm the artifact, threads, and replies are still intact.
6. **Export portable HTML:**

   ```sh
   scena export "$review_id" -o ./exported.html
   ```
