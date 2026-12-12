#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
export LC_ALL=C
umask 022

tag=${1:-}
if [[ ! $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  printf 'Usage: %s vX.Y.Z\n' "$0" >&2
  exit 1
fi

source=deploy/authenticated
archive="scena-hosting-$tag.tar.gz"
mkdir -p target
stage=$(mktemp -d target/.hosting.XXXXXXXX)
trap 'rm -rf -- "$stage"' EXIT
mkdir "$stage/recipe"

git -C "$source" ls-files -z -- . ':(exclude).gitignore' \
  | tar -C "$source" --null -T - -cf - \
  | tar -C "$stage/recipe" -xf -

env_file="$stage/recipe/.env.example"
if ! grep -q '^SCENA_IMAGE=' "$env_file"; then
  printf '%s must define SCENA_IMAGE.\n' "$source/.env.example" >&2
  exit 1
fi
sed "s|^SCENA_IMAGE=.*|SCENA_IMAGE=ghcr.io/vmarcosp/scena:$tag|" "$env_file" > "$stage/.env.example"
mv -- "$stage/.env.example" "$env_file"

tar --sort=name --format=gnu --mtime=@0 --numeric-owner --owner=0 --group=0 \
  -C "$stage/recipe" -cf - . | gzip -n > "$stage/$archive"
mv -f -- "$stage/$archive" "target/$archive"
printf '%s\n' "target/$archive"
