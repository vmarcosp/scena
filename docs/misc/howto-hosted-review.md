# How to run a hosted Scena review

Host reviews on a trusted private network so teammates can comment while you're offline.
[Choose a deployment](howto-self-host.md) for Compose, Portainer or Fly.io.

> Anyone who can reach this server can read, publish, edit, and download all reviews. For sign-in and roles, use [authenticated hosting](howto-authenticated-hosting.md).

## Requirements

- Give Scena a dedicated storage directory. Local and hosted profiles cannot share a database.
- Use separate hostnames for the app and preview. Route both to the same Scena process.

## Build and run with Docker

Run this from the root of the [Scena repository](https://github.com/vmarcosp/scena).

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

## Verify the deployment

Publish a file and open the review URL.

```sh
scena publish ./proposal.html --title "Architecture proposal"
```

Post a comment, run `docker restart scena-hosted`, and reopen the link. Check that the artifact and comment are still there.

Publish another revision with the same review ID to keep the link and threads.
