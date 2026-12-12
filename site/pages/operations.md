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

## Back up the volume

Stop writes before you copy the data. Set `container` and `volume` from
your deployment, then run the backup from a private directory. Choose a
fresh filename for each snapshot.

```sh
umask 077
docker stop "$container"
docker run --rm -v "$volume:/data:ro" alpine tar -C /data -czf - . > scena-data.tar.gz
tar -tzf scena-data.tar.gz
docker start "$container"
```

Keep the archive private. It contains the hosted artifacts and conversations. Keep a separate copy of the author's working HTML.

## Rehearse a restore

Create a new, empty volume. Substitute a new name if this one already exists.

```sh
docker volume create scena-restore-test
docker run --rm -i -v scena-restore-test:/data alpine tar -C /data -xzf - < scena-data.tar.gz
```

Run the [loopback example](/docs/self-hosting/#loopback-test-no-reverse-proxy) with the restored volume, a different container name, and an unused port. Change the host port in both URLs as well. Check the catalog, a published revision, and an existing thread before you rely on the backup.

## Update the server

Test the new release image with the restored volume first. Back up the
running server. For a Compose project, change the image in the original
`compose.yaml` and run `docker compose up -d --wait` in that directory.
For a manual deployment, start the replacement with the original volume
and URLs. Check the catalog and publish a test revision. To roll back,
run the previous image with a fresh restore of its backup.

[Update the CLI](/docs/update/) separately on each author's machine.
