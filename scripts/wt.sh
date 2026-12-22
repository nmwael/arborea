#!/usr/bin/env bash
# wt.sh - switch working directory to a named worktree

set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <worktree-name>"
  exit 1
fi

WORKTREE_NAME="$1"
REPO_ROOT=$(git rev-parse --show-toplevel)

if [[ ! -d "$REPO_ROOT/$WORKTREE_NAME" ]]; then
  echo "Error: Worktree '$WORKTREE_NAME' not found under $REPO_ROOT"
  exit 1
fi

cd "$REPO_ROOT/$WORKTREE_NAME" || exit 1
echo "Switched to worktree '$WORKTREE_NAME' at $(pwd)"