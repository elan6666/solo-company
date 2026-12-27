#!/usr/bin/env bash
# Cross-platform thin wrapper around install.mjs (preserves ./install.sh CLI compatibility).
# Usage: ./install.sh [--workbuddy] [--all] [--target DIR]... [--with-byte] [--with-qa] [--check]
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js (>=22.0.0) is required to install solo-company." >&2
  exit 1
fi

exec node "$REPO_DIR/install.mjs" "$@"
