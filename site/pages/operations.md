# Maintain a hosted instance

For authenticated servers, follow the recovery steps for [Compose](/docs/authenticated-hosting/#upgrade-back-up-or-restore), [Portainer](/docs/portainer/#upgrade-and-recover) or [Fly.io](/docs/fly/#upgrade-and-recover). The commands below apply to a trusted private server.

Plan a maintenance window before changing the server. Reviews live in the data directory. The image and the author's local files are separate.

## Record the running configuration

For a [private-IP Compose deployment](/docs/self-hosting/), keep a copy of
`compose.yaml`. It contains the image reference, project name, and both
URLs. In the project directory, use `docker compose ps` to find the
container. Get its named volume by inspecting the `/data` mount.

```sh
container=$(docker compose ps -q scena)
docker inspect --format '{{.Image}}' "$container"
docker inspect --format '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' "$container"
```

For the manual Docker example, the container is `scena-hosted` and the
volume is `scena-data`. Save any reverse proxy configuration separately.

## Back up and rehearse recovery

Follow [the recovery guide](/docs/hardening/#back-up-before-an-upgrade).
Private servers running v0.6.0 need an offline volume copy. From v0.6.1,
use `scena hosted backup` for either access mode and test the snapshot on a
new volume. Check a known review and comment before you upgrade.

## Update the server

Test the new release image with the restored volume first. Back up the
running server. For a Compose project, change the image in the original
`compose.yaml` and run `docker compose up -d --wait` in that directory.
For a manual deployment, start the replacement with the original volume
and URLs. Check the catalog and publish a test revision. To roll back,
run the previous image with a fresh restore of its backup.

[Update the CLI](/docs/update/) separately on each author's machine.
