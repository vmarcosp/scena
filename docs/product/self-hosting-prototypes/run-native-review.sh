#!/usr/bin/env bash
set -euo pipefail

reference_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(git -C "$reference_dir" rev-parse --show-toplevel)"
baseline=6718b9f8d9992fb9dcd452ea50696320a7f9e10a
action="${1:-serve}"

case "$action" in
  serve|check) ;;
  *) printf 'Usage: %s [serve|check]\n' "$0" >&2; exit 2 ;;
esac

mkdir -p "$repo_root/.qa"
run_dir="$(mktemp -d "$repo_root/.qa/self-hosting-reference.XXXXXXXX")"
git -C "$repo_root" archive "$baseline" web src/preview-bridge.html | tar -xf - -C "$run_dir"
patch -s -p1 -d "$run_dir" < "$reference_dir/native-review.patch"
cp -R "$reference_dir/native-overlay/." "$run_dir/web"
cp -R "$reference_dir/fixture" "$run_dir"
printf 'Prototype workspace: %s\n' "$run_dir"

cd "$run_dir/web"
npm ci
if [[ "$action" == check ]]; then
  npm run typecheck
  npm run build
else
  exec npm run dev -- --host "${SCENA_PROTOTYPE_HOST:-127.0.0.1}" --port "${SCENA_PROTOTYPE_PORT:-4180}" --strictPort
fi
