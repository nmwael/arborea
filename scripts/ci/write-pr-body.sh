#!/usr/bin/env bash
# write-pr-body.sh - Generate a PR body from issue and build data.
#
# Usage: write-pr-body.sh <issue-number> <issue-title> <issue-body-file> <build-log-file> <out-file>
set -euo pipefail

ISSUE_NUMBER="${1:?usage: write-pr-body.sh <issue-number> <issue-title> <issue-body-file> <build-log-file> <out-file>}"
ISSUE_TITLE="${2:?issue title required}"
ISSUE_BODY_FILE="${3:?issue body file required}"
BUILD_LOG_FILE="${4:?build log file required}"
OUT_FILE="${5:?out file file required}"

# Read GitHub repository context
GITHUB_REPO="${GITHUB_REPOSITORY:-nmwael/arborea}"

# --- Closes #<issue-number> ---
printf "Closes #%s\n" "$ISSUE_NUMBER"

# --- Issue link ---
# Use printf with %s first arg to avoid leading - being parsed as option
printf '%s\n' "- Issue: ${GITHUB_REPO}/issues/${ISSUE_NUMBER}"

# --- Summary ---
# From build log: drop lines starting `[[` or `ai-runner:`, up to 15 lines.
# Fallback: first 12 lines of issue body.
SUMMARY=""
if [ -f "$BUILD_LOG_FILE" ]; then
  # Keep lines that do NOT start with [[ or ai-runner:, up to 15 lines
  SUMMARY=$(grep -vE '^\[\[|^ai-runner:' "$BUILD_LOG_FILE" | head -n 15 || true)
fi
if [ -z "$SUMMARY" ]; then
  # Fallback to first 12 lines of issue body
  SUMMARY=$(head -n 12 "$ISSUE_BODY_FILE" || true)
fi

printf "## Summary\n%s\n" "$SUMMARY"

# --- Changes ---
# git diff --stat origin/main...HEAD, wrapped in a code block
CHANGES=$(git diff --stat origin/main...HEAD 2>/dev/null || echo "no diff available")
printf "## Changes\n\`\`\`\n%s\n\`\`\`\n" "$CHANGES"

# --- Issue instructions ---
# title + first 40 lines of issue body
printf "## Issue instructions\n%s\n" "$ISSUE_TITLE"
head -n 40 "$ISSUE_BODY_FILE" | while IFS= read -r line; do
  printf '%s\n' "$line"
done

# --- Verification ---
# workflow run URL from GITHUB_SERVER_URL/GITHUB_REPOSITORY/GITHUB_RUN_ID
# CI gate note
if [ -n "${GITHUB_SERVER_URL:-}" ] && [ -n "${GITHUB_REPOSITORY:-}" ] && [ -n "${GITHUB_RUN_ID:-}" ]; then
  RUN_URL="${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
else
  RUN_URL="CI gate: check workflow logs"
fi
printf "## Verification\n%s\n" "$RUN_URL"
printf "CI gate note: review the build log for convergence.\n"