#!/usr/bin/env bash
# post-commit.sh - auto-generate HANDOFF.md entry after a git commit
# Called by git post-commit hook
# Reads the latest commit message from git log

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
BRANCH=$(git rev-parse --abbrev-ref HEAD)
COMMIT_MSG=$(git log -1 --format=%s)

HANDOFF_FILE="${REPO_ROOT}/HANDOFF.md"

# Ensure HANDOFF.md exists
if [[ ! -f "$HANDOFF_FILE" ]]; then
  echo "# Arborea Session Hand-off" > "$HANDOFF_FILE"
  echo "" >> "$HANDOFF_FILE"
fi

# Append a new section
{
  echo "## $(date +"%Y-%m-%d %H:%M:%S") – Commit on $BRANCH"
  echo ""
  echo "**Mission:**"
  echo "- $COMMIT_MSG"
  echo ""
  echo "**State:**"
  echo "- Branch: $BRANCH"
  echo "- Commit SHA: $(git rev-parse HEAD)"
  echo ""
  echo "**Decisions:**"
  echo "- (to be filled)"
  echo ""
  echo "**Next Steps:**"
  echo "- (to be filled)"
  echo ""
  echo "**Next Human Work:**"
  echo "- (system + item ID from docs/work-tracker.md, or 'none')"
  echo ""
  echo "---"
  echo ""
} >> "$HANDOFF_FILE"

echo "✅ HANDOFF.md updated with commit info."