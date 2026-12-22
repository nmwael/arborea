#!/usr/bin/env bash
# menu.sh - canonical numbered instruction menu for human→AI communication
#
# This file defines the canonical menu that the AI presents inside OpenCode
# chat. The human replies with a number; the AI acts on that choice.
# Follows the options-numbering rule in docs/commit-protocol.md.
#
# Usage:
#   menu.sh show           # print the numbered menu (for AI to display in chat)
#   menu.sh handle <n>     # (non-interactive) describe what option n means

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || echo ".")

show_menu() {
  cat <<'MENU'
=== Arborea — What would you like me to do? ===

Pick a number:

1)  Work on a system (HUD, Combat, Gameplay, Islands, Audio, Content, Tooling)
2)  Claim a work item (you = human, or assign to AI)
3)  Check work status (list items by system or owner)
4)  Request AI asset generation (portrait — you run on your host)
5)  Run verification gate (npm test + test:bdd + build)
6)  Check session state (git status, HANDOFF.md, work-tracker plans)
7)  Create an ADR (architecture decision record)
8)  Update CHANGELOG.md
9)  Playtest / smoke test the browser build
10) Search the web (research, roadmap references, asset pipeline info)
11) Do the next work item autonomously (/next) — or check NIM model health (/nim)
12) Exit (do nothing)

MENU
}

handle_option() {
  local opt="$1"
  case "$opt" in
    1)
      echo "Option 1 — Work on a system."
      echo ""
      echo "Systems:"
      echo "  1) HUD      (src/ui/, src/styles/)"
      echo "  2) Combat   (src/gameplay/, combat logic)"
      echo "  3) Gameplay (src/main.ts, save, assets, day/night)"
      echo "  4) Islands  (docs/lore/islands.md, scenarios, characters)"
      echo "  5) Audio    (src/audio/, music, ambience)"
      echo "  6) Content  (src/content/, items, dialogue)"
      echo "  7) Tooling  (scripts/, devcontainer/, opencode.jsonc)"
      echo ""
      echo "Reply with the system number, then I'll show available work items."
      ;;
    2)
      echo "Option 2 — Claim a work item."
      echo ""
      echo "Reply with: <item-id> <owner>"
      echo "  Example: HUD-02 human   (you claim it)"
      echo "  Example: ISL-02 ai      (I claim it)"
      echo "  Owners: human | ai | unclaimed"
      ;;
    3)
      echo "Option 3 — Check work status."
      echo ""
      echo "Reply with: all | <system-name> | <owner-name>"
      echo "  Example: all          (everything)"
      echo "  Example: islands      (only island items)"
      echo "  Example: human        (only items you own)"
      ;;
    4)
      echo "Option 4 — Request AI asset generation (portrait)."
      echo ""
      echo "If the host GPU API is up I generate it directly; otherwise"
      echo "I'll give you a command to run on your host."
      echo "Reply with a character slug (e.g. brannoc-tull) or 'list' to see all."
      ;;
    5)
      echo "Option 5 — Run verification gate."
      echo "I will run: scripts/gate.sh (npm test + test:bdd + build, compact output)"
      ;;
    6)
      echo "Option 6 — Check session state."
      echo "I will show git status, HANDOFF.md, and the Next session plans in docs/work-tracker.md."
      ;;
    7)
      echo "Option 7 — Create an ADR."
      echo "Reply with a short kebab-case title."
      ;;
    8)
      echo "Option 8 — Update CHANGELOG.md."
      echo "I'll help you draft the entry."
      ;;
    9)
      echo "Option 9 — Playtest / smoke test."
      echo "I'll run the Playwright browser tests."
      ;;
    10)
      echo "Option 10 — Search the web."
      echo "Reply with a search query, e.g. \"game development roadmap stages\""
      echo "I'll run web-search.sh and summarize the results."
      ;;
    11)
      echo "Option 11 — Autonomous work or model health."
      echo ""
      echo "  1) /next  pick the next ai/unclaimed tracker item and drive it to a commit"
      echo "  2) /nim   check NVIDIA NIM endpoint health and suggest models per task"
      ;;
    12)
      echo "Option 12 — Exit. No action taken."
      ;;
    *)
      echo "Invalid option: $opt"
      ;;
  esac
}

main() {
  if [[ $# -ge 1 ]]; then
    case "$1" in
      show) show_menu ;;
      handle) handle_option "${2:-}" ;;
      *) show_menu ;;
    esac
  else
    show_menu
  fi
}

main "$@"