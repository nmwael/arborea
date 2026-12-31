#!/usr/bin/env bash
# write-pr-body.sh - build a descriptive PR body for agent-generated PRs.
#
# Usage: write-pr-body.sh <issue-number> <issue-title> <issue-body-file> <build-log-file> <out-file>
#
# Reads GITHUB_REPOSITORY, GITHUB_SERVER_URL, GITHUB_RUN_ID from env (with fallbacks).
set -euo pipefail

ISSUE_NUMBER="${1:?issue number required}"
ISSUE_TITLE="${2:?issue title required}"
ISSUE_BODY_FILE="${3:?issue body file required}"
BUILD_LOG="${4:?build log file required}"
OUT_FILE="${5:?out file required}"

REPO="${GITHUB_REPOSITORY:-nmwael/arborea}"
SERVER="${GITHUB_SERVER_URL:-https://github.com}"
RUN_ID="${GITHUB_RUN_ID:-}"

# printf with a format string starting with '-' is misread as an option, so
# lines whose text begins with '-' are emitted via printf '%s\n' with the text
# as an argument instead.
{
  printf '%s\n' "Closes #$ISSUE_NUMBER"
  printf '%s\n' "- Issue: $REPO/issues/$ISSUE_NUMBER"
  printf '\n'
  printf '## Summary\n'
  if [ -f "$BUILD_LOG" ]; then
    BUILD_SUMMARY=$(grep -v '^\[\[' "$BUILD_LOG" 2>/dev/null | grep -v '^ai-runner:' | head -15 || true)
    if [ -n "$BUILD_SUMMARY" ]; then
      printf '%s\n' "$BUILD_SUMMARY"
    else
      head -12 "$ISSUE_BODY_FILE"
    fi
  else
    head -12 "$ISSUE_BODY_FILE"
  fi
  printf '\n'
  printf '## Changes\n'
  printf '\`\`\`\n'
  git diff --stat origin/main...HEAD 2>/dev/null || printf '(no diff available)\n'
  printf '\`\`\`\n'
  printf '\n'
  printf '## Issue instructions\n'
  printf '%s\n' "$ISSUE_TITLE"
  printf '\n'
  head -40 "$ISSUE_BODY_FILE"
  printf '\n'
  printf '## Verification\n'
  if [ -n "${GITHUB_SERVER_URL:-}" ] && [ -n "${GITHUB_REPOSITORY:-}" ] && [ -n "${GITHUB_RUN_ID:-}" ]; then
    printf '%s\n' "- Workflow run: $SERVER/$REPO/actions/runs/$RUN_ID"
  else
    printf '%s\n' "- Workflow run: see GitHub Actions logs"
  fi
  printf '%s\n' "- CI gate is dispatched and automated review will approve+merge or request changes and spawn a fix agent."
} > "$OUT_FILE"
