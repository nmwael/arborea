#!/usr/bin/env bash
# issue.sh - create a new GitHub issue and add a link to HANDOFF.md

set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <issue-title>"
  exit 1
fi

ISSUE_TITLE="$1"
REPO_ROOT=$(git rev-parse --show-toplevel)
HANDOFF_FILE="${REPO_ROOT}/HANDOFF.md"

# Create the issue using gh (GitHub CLI)
ISSUE_URL=$(gh issue create --title "$ISSUE_TITLE" --body "Related to session: $(date)" --repo "$(git rev-parse --show-toplevel)" --silent)

if [[ -z "$ISSUE_URL" ]]; then
  echo "Failed to create issue."
  exit 1
fi

echo "Issue created: $ISSUE_URL"

# Append reference to HANDOFF.md
{
  echo ""
  echo "## Related Issue"
  echo "- [$ISSUE_TITLE]($ISSUE_URL)"
  echo ""
} >> "$HANDOFF_FILE"

echo "✅ Issue reference added to $HANDOFF_FILE"