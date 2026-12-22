#!/usr/bin/env bash
# work.sh - list and claim work items from docs/work-tracker.md
#
# Usage:
#   work.sh list [system]        List items (optionally filtered by system name)
#   work.sh claim <id> <owner>   Claim an item (owner: human | ai | unclaimed)
#   work.sh status <id> <status> Change status (backlog | planned | in-progress | done | blocked)
#
# All user-facing choices use numeric options per docs/commit-protocol.md.

set -euo pipefail

TRACKER="docs/work-tracker.md"

if [[ ! -f "$TRACKER" ]]; then
  echo "Error: $TRACKER not found. Run from repo root."
  exit 1
fi

cmd="${1:-list}"

case "$cmd" in
  list)
    filter="${2:-}"
    if [[ -n "$filter" ]]; then
      echo "=== Work items: $filter ==="
    else
      echo "=== All work items ==="
    fi
    echo ""
    # Print the tracker sections, filtering if requested
    if [[ -n "$filter" ]]; then
      awk -v f="$filter" '
        /^## / { section=$0 }
        /^\| ID \|/ { in_table=1; print section; print; next }
        in_table && /^\|/ {
          if ($0 ~ f) print
        }
        in_table && !/^\|/ { in_table=0 }
      ' "$TRACKER"
    else
      cat "$TRACKER"
    fi
    ;;

  claim)
    id="${2:-}"
    owner="${3:-}"
    if [[ -z "$id" || -z "$owner" ]]; then
      echo "Usage: work.sh claim <id> <owner>"
      echo "Owners: 1) human  2) ai  3) unclaimed"
      exit 1
    fi
    # Map numeric owner choice to text
    case "$owner" in
      1) owner="human" ;;
      2) owner="ai" ;;
      3) owner="unclaimed" ;;
      human|ai|unclaimed) ;;
      *) echo "Error: owner must be human, ai, or unclaimed (or 1/2/3)"; exit 1 ;;
    esac
    if [[ ! "$owner" =~ ^(human|ai|unclaimed)$ ]]; then
      echo "Error: invalid owner '$owner'"
      exit 1
    fi
    # Replace the owner column for the row matching | ID |
    tmp=$(mktemp)
    awk -v id="$id" -v owner="$owner" '
      BEGIN { FS=OFS="|" }
      /^\| ID \|/ { print; next }
      /^\| [A-Z]+-[0-9]+ \|/ {
        cell = $2; gsub(/^ +| +$/, "", cell)
        if (cell == id) { $6 = " " owner " " }
      }
      { print }
    ' "$TRACKER" > "$tmp"
    mv "$tmp" "$TRACKER"
    echo "✅ Claimed $id → $owner"
    echo "   Remember: git add docs/work-tracker.md && git commit"
    ;;

  status)
    id="${2:-}"
    status="${3:-}"
    if [[ -z "$id" || -z "$status" ]]; then
      echo "Usage: work.sh status <id> <status>"
      echo "Statuses: 1) backlog  2) planned  3) in-progress  4) done  5) blocked"
      exit 1
    fi
    case "$status" in
      1) status="backlog" ;;
      2) status="planned" ;;
      3) status="in-progress" ;;
      4) status="done" ;;
      5) status="blocked" ;;
      backlog|planned|in-progress|done|blocked) ;;
      *) echo "Error: status must be backlog, planned, in-progress, done, or blocked (or 1-5)"; exit 1 ;;
    esac
    tmp=$(mktemp)
    awk -v id="$id" -v status="$status" '
      BEGIN { FS=OFS="|" }
      /^\| ID \|/ { print; next }
      /^\| [A-Z]+-[0-9]+ \|/ {
        cell = $2; gsub(/^ +| +$/, "", cell)
        if (cell == id) { $5 = " " status " " }
      }
      { print }
    ' "$TRACKER" > "$tmp"
    mv "$tmp" "$TRACKER"
    echo "✅ Set $id status → $status"
    echo "   Remember: git add docs/work-tracker.md && git commit"
    ;;

  *)
    echo "Usage: work.sh list [system] | claim <id> <owner> | status <id> <status>"
    echo ""
    echo "Owners: 1) human  2) ai  3) unclaimed"
    echo "Statuses: 1) backlog  2) planned  3) in-progress  4) done  5) blocked"
    exit 1
    ;;
esac