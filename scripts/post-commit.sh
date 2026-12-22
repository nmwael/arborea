#!/usr/bin/env bash
# post-commit.sh - keep a bounded "Recent commits" block in HANDOFF.md
#
# Installed as .git/hooks/post-commit (see scripts/install-hooks.sh).
# HANDOFF.md is a rolling, hand-written file (session-handoff skill), so this
# hook never appends: it replaces one marked block with the last 5 commits.
# Everything outside the markers is left untouched.

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
HANDOFF_FILE="${REPO_ROOT}/HANDOFF.md"
BEGIN="<!-- auto:recent-commits -->"
END="<!-- /auto:recent-commits -->"

block=$(
  echo "$BEGIN"
  echo "## Recent commits (auto, $(git rev-parse --abbrev-ref HEAD))"
  git log -5 --format='- `%h` %s'
  echo "$END"
)

if [[ ! -f "$HANDOFF_FILE" ]]; then
  printf '# Handoff\n> Rolling handoff. A new session reads this first. Keep under 60 lines.\n\n%s\n' "$block" > "$HANDOFF_FILE"
  exit 0
fi

tmp=$(mktemp)
if grep -qF "$BEGIN" "$HANDOFF_FILE"; then
  awk -v b="$BEGIN" -v e="$END" -v blk="$block" '
    $0 == b { print blk; skip = 1; next }
    $0 == e { skip = 0; next }
    !skip { print }
  ' "$HANDOFF_FILE" > "$tmp"
else
  { cat "$HANDOFF_FILE"; echo; echo "$block"; } > "$tmp"
fi
mv "$tmp" "$HANDOFF_FILE"
