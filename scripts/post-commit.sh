#!/usr/bin/env bash
# post-commit.sh - auto-generate HANDOFF.md entry after a git commit
# Called by git post-commit hook
# $1 = commit message (first line)

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
COMMIT_MSG="$1"
BRANCH=$(git rev-parse --abbrev-ref HEAD)
COMMIT_SHA=$(git rev-parse HEAD)

# Ensure HANDOFF.md exists
if [[ ! -f "${REPO_ROOT}/HANDOFF.md" ]]; then
  echo "# Arborea Session Hand-off" > "${REPO_ROOT}/HANDOFF.md"
  echo "" >> "${REPO_ROOT}/HANDOFF.md"
fi

# Append a new section
{
  echo "## $(date +%Y-%m-%d %H:%M:%S) – Commit on $BRANCH"
  echo ""
  echo "**Mission:**"
  echo "- $(echo \"$COMMIT_MSG\" | head -n1)"
  echo ""
  echo "**State:**"
  echo "- Branch: $BRANCH"
  echo "- Commit SHA: $COMMIT_SHA"
  echo ""
  echo "**Decisions:**"
  echo "- (to be filled)"
  echo ""
  echo "**Next Steps:**"
  echo "- (to be filled)"
  echo ""
  echo "---"
  echo ""
} >> "${REPO_ROOT}/HANDOFF.md"

echo "✅ HANDOFF.md updated with commit info."