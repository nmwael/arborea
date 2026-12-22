#!/usr/bin/env bash
# menu.sh - numbered instruction menu for human→AI communication
#
# Presents a numbered list of common instructions a human can give to the AI.
# Each option maps to a clear action or work item. Follows the options-numbering
# rule in docs/commit-protocol.md: numeric choices (1‑N) that map to actions.
#
# Usage:
#   menu.sh           # interactive menu
#   menu.sh <n>       # jump directly to option n (non-interactive)

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || echo ".")
TRACKER="$REPO_ROOT/docs/work-tracker.md"

show_menu() {
  cat <<'MENU'
=== Arborea — Human → AI Instruction Menu ===

Choose what you want the AI to work on (type the number):

1)  Work on a system (HUD, Combat, Gameplay, Islands, Audio, Content, Tooling)
2)  Claim a work item for yourself (human) or assign to AI
3)  Check work status (list items by system or owner)
4)  Request AI asset generation (portrait — human runs on host)
5)  Run verification gate (npm test + test:bdd + build)
6)  Check session state (git status, HANDOFF.md, SESSION_START.md)
7)  Create an ADR (architecture decision record)
8)  Update CHANGELOG.md
9)  Playtest / smoke test the browser build
10) Exit (do nothing)

MENU
}

run_option() {
  local opt="$1"
  case "$opt" in
    1)
      echo ""
      echo "=== System selection ==="
      echo "1) HUD      (src/ui/, src/styles/)"
      echo "2) Combat   (src/gameplay/, combat logic)"
      echo "3) Gameplay (src/main.ts, save, assets, day/night)"
      echo "4) Islands  (docs/lore/islands.md, scenarios, characters)"
      echo "5) Audio    (src/audio/, music, ambience)"
      echo "6) Content  (src/content/, items, dialogue)"
      echo "7) Tooling  (scripts/, devcontainer/, opencode.jsonc)"
      echo ""
      read -rp "Pick a system (1-7): " sys
      case "$sys" in
        1) sys_name="HUD" ;;
        2) sys_name="Combat" ;;
        3) sys_name="Gameplay" ;;
        4) sys_name="Islands" ;;
        5) sys_name="Audio" ;;
        6) sys_name="Content" ;;
        7) sys_name="Tooling" ;;
        *) echo "Invalid system."; return 1 ;;
      esac
      echo ""
      echo "You selected: $sys_name"
      echo "Next: run 'work.sh list $sys_name' to see available items,"
      echo "      then 'work.sh claim <id> human' to claim one."
      ;;

    2)
      echo ""
      echo "=== Claim work item ==="
      echo "1) human  2) ai  3) unclaimed"
      read -rp "Item ID (e.g. HUD-02): " item_id
      read -rp "Owner (1/2/3): " owner_num
      case "$owner_num" in
        1) owner="human" ;;
        2) owner="ai" ;;
        3) owner="unclaimed" ;;
        *) echo "Invalid owner."; return 1 ;;
      esac
      bash "$REPO_ROOT/scripts/work.sh" claim "$item_id" "$owner"
      echo ""
      echo "Remember: git add docs/work-tracker.md && git commit"
      ;;

    3)
      echo ""
      echo "=== Work status ==="
      echo "1) All items    2) By system    3) By owner"
      read -rp "Pick view (1-3): " view
      case "$view" in
        1) bash "$REPO_ROOT/scripts/work.sh" list ;;
        2)
          echo ""
          echo "Systems: hud, combat, gameplay, islands, audio, content, tooling"
          read -rp "System name: " sys
          bash "$REPO_ROOT/scripts/work.sh" list "$sys"
          ;;
        3)
          echo ""
          echo "Owners: human, ai, unclaimed"
          read -rp "Owner name: " own
          bash "$REPO_ROOT/scripts/work.sh" list "$own"
          ;;
        *) echo "Invalid view."; return 1 ;;
      esac
      ;;

    4)
      echo ""
      echo "=== Request AI asset generation (portrait) ==="
      echo "The AI cannot run the GPU image generator itself."
      echo "This option prepares a request for you (the human) to run it on your host."
      bash "$REPO_ROOT/scripts/request-asset-gen.sh"
      ;;

    5)
      echo ""
      echo "=== Run verification gate ==="
      echo "Running: npm test && npm run test:bdd && npm run build"
      ( cd "$REPO_ROOT" && npm test && npm run test:bdd && npm run build )
      ;;

    6)
      echo ""
      echo "=== Session state ==="
      echo "--- git status ---"
      ( cd "$REPO_ROOT" && git status --short )
      echo ""
      echo "--- HANDOFF.md (last 20 lines) ---"
      if [[ -f "$REPO_ROOT/HANDOFF.md" ]]; then
        tail -n 20 "$REPO_ROOT/HANDOFF.md"
      else
        echo "(no HANDOFF.md yet)"
      fi
      echo ""
      echo "--- SESSION_START.md ---"
      if [[ -f "$REPO_ROOT/SESSION_START.md" ]]; then
        cat "$REPO_ROOT/SESSION_START.md"
      else
        echo "(no SESSION_START.md yet)"
      fi
      ;;

    7)
      echo ""
      echo "=== Create ADR ==="
      read -rp "ADR title (short, kebab-case): " adr_title
      if [[ -z "$adr_title" ]]; then
        echo "No title given, aborting."
        return 1
      fi
      # Find next ADR number
      last=$(ls -1 "$REPO_ROOT/docs/adr/" 2>/dev/null | grep -E '^0*[0-9]+-' | sort | tail -1 | sed -E 's/^0*([0-9]+)-.*/\1/')
      next=$(( ${last:-0} + 1 ))
      adr_num=$(printf "%04d" "$next")
      adr_file="$REPO_ROOT/docs/adr/${adr_num}-${adr_title}.md"
      cat > "$adr_file" <<ADR
# ADR ${adr_num}: ${adr_title}

## Status
Proposed

## Context
(To be filled)

## Decision
(To be filled)

## Alternatives
(To be filled)

## Consequences
(To be filled)

---
Recorded: $(date +%Y-%m-%d)
ADR
      echo "✅ Created $adr_file"
      echo "Remember: git add $adr_file && git commit"
      ;;

    8)
      echo ""
      echo "=== Update CHANGELOG.md ==="
      echo "CHANGELOG.md is at the repo root. Edit it manually or use /changelog command."
      echo "Path: $REPO_ROOT/CHANGELOG.md"
      ;;

    9)
      echo ""
      echo "=== Playtest / smoke test ==="
      echo "Running: npm run test:bdd (Playwright browser tests)"
      ( cd "$REPO_ROOT" && npm run test:bdd )
      ;;

    10)
      echo "Exiting menu. No action taken."
      return 0
      ;;

    *)
      echo "Invalid option: $opt"
      return 1
      ;;
  esac
}

main() {
  if [[ $# -ge 1 ]]; then
    run_option "$1"
    return $?
  fi

  while true; do
    show_menu
    read -rp "Enter option (1-10): " opt
    if [[ ! "$opt" =~ ^[0-9]+$ ]]; then
      echo "Please enter a number."
      continue
    fi
    run_option "$opt"
    echo ""
    read -rp "Return to menu? (y/n): " again
    if [[ ! "$again" =~ ^[Yy]$ ]]; then
      break
    fi
    echo ""
  done
}

main "$@"