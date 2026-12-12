#!/bin/sh
set -eu

cd "$(dirname "$0")"

if [ ! -f web/dist/index.html ] || [ ! -d web/dist/assets ]; then
    npm --prefix web ci
    npm --prefix web run build
fi
cargo build --locked --target-dir target

demo_dir=$(mktemp -d "${TMPDIR:-/tmp}/scena-update.XXXXXXXX")
trap 'rm -r -- "$demo_dir"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

SCENA_PROFILE="$demo_dir/profile" SCENA_BIN_DIR="$demo_dir/bin" \
    ./target/debug/scena update
