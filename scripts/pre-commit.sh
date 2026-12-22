#!/usr/bin/env bash
# pre-commit.sh - run the verification gate before committing
#
# Installed as .git/hooks/pre-commit (see scripts/install-hooks.sh).
# Skips the gate when every staged path is documentation or tracker state, so
# docs/lore clusters commit quickly. Anything else runs scripts/gate.sh.

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
cd "$REPO_ROOT"

staged=$(git diff --cached --name-only --diff-filter=ACMRD)
if [[ -z "$staged" ]]; then
  exit 0
fi

if ! echo "$staged" | grep -qvE '^(docs/|art/|[A-Za-z_-]+\.md$)'; then
  echo "pre-commit: docs-only change, gate skipped."
  exit 0
fi

echo "pre-commit: running gate (scripts/gate.sh)..."
scripts/gate.sh
