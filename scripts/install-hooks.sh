#!/usr/bin/env bash
# install-hooks.sh - link versioned git hooks into .git/hooks (idempotent)

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
HOOK_DIR=$(git rev-parse --git-path hooks)
mkdir -p "$HOOK_DIR"

for hook in pre-commit post-commit; do
  ln -sf "$REPO_ROOT/scripts/$hook.sh" "$HOOK_DIR/$hook"
  chmod +x "$REPO_ROOT/scripts/$hook.sh"
  echo "linked $HOOK_DIR/$hook -> scripts/$hook.sh"
done
