#!/usr/bin/env bash
set -euo pipefail

if [[ $(uname -s) != Linux ]]; then
  printf 'Run this command on Linux. Use ./package.sh on macOS.\n' >&2
  exit 1
fi
exec "$(dirname -- "${BASH_SOURCE[0]}")/../package.sh" "$@"
