#!/usr/bin/env bash
# pre-commit.sh - run the verification gate before committing
#
# Installed as .git/hooks/pre-commit (see scripts/install-hooks.sh).
# - docs/art only            -> gate skipped
# - anything that can change what the browser runs (src, e2e, index.html,
#   public, build/test config, dependencies) -> full gate incl. BDD
# - everything else (unit tests, scripts, agent config, CI) -> unit + build
# CI re-runs the full gate on every push, so the shortcut loses no coverage.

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

BDD_PATHS='^(src/|e2e/|public/|index\.html$|playwright\.config\.ts$|vite\.config\.ts$|tsconfig\.json$|package(-lock)?\.json$)'
if echo "$staged" | grep -qE "$BDD_PATHS"; then
  echo "pre-commit: running full gate (scripts/gate.sh)..."
  scripts/gate.sh
else
  echo "pre-commit: no runtime/e2e paths staged; running unit + build (BDD runs in CI)."
  scripts/gate.sh unit build
fi
