#!/usr/bin/env bash
# diagnose.sh - generate a diagnostic snapshot

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
SESSION_ID="${OPENCODE_SESSION_ID:-unknown}"
BRANCH=$(git rev-parse --abbrev-ref HEAD)
COMMIT_SHA=$(git rev-parse HEAD)

# Gather git status
GIT_STATUS=$(git status --porcelain)

# Get list of modified files
MODIFIED_FILES=$(git diff --name-only)

# Get recent tool logs (last 10 lines)
TOOL_LOG=$(tail -n 10 /tmp/opcode_tool.log 2>/dev/null || echo "No tool log found")

cat <<EOF

=== Diagnostic Snapshot ===
Repository: $REPO_ROOT
Session ID: $SESSION_ID
Branch: $BRANCH
Commit SHA: $COMMIT_SHA
Date: $(date)

Git Status:
$GIT_STATUS

Modified Files:
$MODIFIED_FILES

Recent Tool Output (last 10 lines):
$TOOL_LOG

EOF