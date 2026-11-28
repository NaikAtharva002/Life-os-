#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMMAND="${1:-status}"
if [[ $# -gt 0 ]]; then
  shift
fi

exec node "${SCRIPT_DIR}/git-sync.mjs" "${COMMAND}" "$@"
