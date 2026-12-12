# Maintain a hosted instance

For authenticated servers, follow the recovery steps for [Compose](/docs/authenticated-hosting/#upgrade-back-up-or-restore), [Portainer](/docs/portainer/#upgrade-and-recover) or [Fly.io](/docs/fly/#upgrade-and-recover). The commands below apply to a trusted private server.

Plan a maintenance window before changing the server. Reviews live in the data directory. The image and the author's local files are separate.

## Record the running configuration

For the [Docker deployment](/docs/self-hosting/), keep the current image ID, volume name, listening address, and both origins. Save the reverse proxy configuration alongside those settings.

```sh
docker inspect --format '{{.Image}}' scena-hosted
docker volume inspect scena-data
```

## Back up the volume

Stop writes before you copy the data. The example uses the named volume from the Docker guide. Run it from a private backup directory. Choose a fresh filename each time.

```sh
docker stop scena-hosted
docker run --rm -v scena-data:/data:ro alpine tar -C /data -czf - . > scena-data.tar.gz
tar -tzf scena-data.tar.gz
docker start scena-hosted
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

Build the new Docker image from the release checkout. Test it with the restored volume first. After the final backup, stop the old container and start the replacement with the original volume and URLs. Check the catalog and publish a test revision. If you need to roll back, use the previous image with a fresh restore of its backup.

[Update the CLI](/docs/update/) separately on each author's machine.
