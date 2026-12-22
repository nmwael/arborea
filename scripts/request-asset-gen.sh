#!/usr/bin/env bash
# request-asset-gen.sh - AI requests human to run AI asset generation on host
#
# The AI cannot run the GPU image generator itself. This script prepares a
# clear request for the human to run portrait generation on their host machine.
#
# Usage:
#   request-asset-gen.sh          # interactive: pick a character
#   request-asset-gen.sh <id>     # jump directly: generate portrait for <char-slug>
#
# Follows the options-numbering rule: numeric choices map to actions.

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || echo ".")
CHAR_DIR="$REPO_ROOT/docs/lore/characters"
OUT_DIR="$REPO_ROOT/art/generated/portraits"
PORTRAIT_SCRIPT="$REPO_ROOT/.devcontainer/arborea-portrait.py"

# Characters that need portraits (from roster index, island order)
declare -A CHARACTERS=(
  [brannoc-tull]="saltwatch/brannoc-tull"
  [edda-vane]="saltwatch/edda-vane"
  [ospra-kell]="saltwatch/ospra-kell"
  [dain-harrow]="saltwatch/dain-harrow"
  [maud-wick]="briarwick/maud-wick"
  [corin-brack]="briarwick/corin-brack"
  [tessle-orr]="briarwick/tessle-orr"
  [fenlow]="briarwick/fenlow"
  [ivo-marrow]="thornhollow/ivo-marrow"
  [sella-quince]="thornhollow/sella-quince"
  [rook-tallow]="thornhollow/rook-tallow"
  [holloway]="thornhollow/holloway"
  [vera-stell]="highmarch/vera-stell"
  [bram-coalfoot]="highmarch/bram-coalfoot"
  [jessa-ironhand]="highmarch/jessa-ironhand"
  [lorcan-pike]="highmarch/lorcan-pike"
  [archivist-noll]="highmarch/archivist-noll"
  [kesh-varn]="emberfall/kesh-varn"
  [orla-cinder]="emberfall/orla-cinder"
  [holt-ashby]="emberfall/holt-ashby"
  [the-unhammered]="emberfall/the-unhammered"
  [nerissa-vale]="stillmere/nerissa-vale"
  [tobin-marsh]="stillmere/tobin-marsh"
  [brother-calden]="stillmere/brother-calden"
  [mira-latewater]="stillmere/mira-latewater"
  [dario-voss]="lumenfall/dario-voss"
  [pella-sly]="lumenfall/pella-sly"
  [master-quill]="lumenfall/master-quill"
  [isolde-fen]="lumenfall/isolde-fen"
  [garrick-dune]="lumenfall/garrick-dune"
  [ysolde-sarn]="bonegate/ysolde-sarn"
  [anselm-crowe]="bonegate/anselm-crowe"
  [rill]="bonegate/rill"
  [voss-gravewarden]="bonegate/voss-gravewarden"
  [juniper-sable]="glassharbor/juniper-sable"
  [lucien-marr]="glassharbor/lucien-marr"
  [maren-thea]="glassharbor/maren-thea"
  [cael-oss]="mournhaven/cael-oss"
  [sister-morrow]="mournhaven/sister-morrow"
  [nadia-vey]="mournhaven/nadia-vey"
)

check_portrait_exists() {
  local slug="$1"
  local out="$OUT_DIR/${slug}.png"
  [[ -f "$out" ]]
}

show_menu() {
  cat <<'MENU'
=== AI Asset Generation Request ===

The AI cannot run the GPU image generator. This prepares a request for you
(the human) to run portrait generation on your host machine.

Choose a character to request a portrait for (type the number):
MENU
}

list_characters() {
  local i=1
  for slug in "${!CHARACTERS[@]}"; do
    echo ""
  done
  # Sort by island order (roughly the roster order)
  local ordered=(
    brannoc-tull edda-vane ospra-kell dain-harrow
    maud-wick corin-brack tessle-orr fenlow
    ivo-marrow sella-quince rook-tallow holloway
    vera-stell bram-coalfoot jessa-ironhand lorcan-pike archivist-noll
    kesh-varn orla-cinder holt-ashby the-unhammered
    nerissa-vale tobin-marsh brother-calden mira-latewater
    dario-voss pella-sly master-quill isolde-fen garrick-dune
    ysolde-sarn anselm-crowe rill voss-gravewarden
    juniper-sable lucien-marr maren-thea
    cael-oss sister-morrow nadia-vey
  )
  local idx=1
  for slug in "${ordered[@]}"; do
    local rel="${CHARACTERS[$slug]}"
    local exists=""
    if check_portrait_exists "$slug"; then exists=" [DONE]"; else exists=" [PENDING]"; fi
    echo "$idx) $slug ($rel)$exists"
    idx=$((idx + 1))
  done
  echo ""
  echo "$idx) Cancel / go back"
}

generate_request() {
  local slug="$1"
  local rel="${CHARACTERS[$slug]}"
  local out="$OUT_DIR/${slug}.png"

  if [[ -z "$rel" ]]; then
    echo "Error: unknown character slug '$slug'"
    return 1
  fi

  if check_portrait_exists "$slug"; then
    echo "✅ Portrait already exists: $out"
    return 0
  fi

  cat <<REQ

=== Portrait Generation Request: $slug ===

Character file: docs/lore/characters/$rel.md
Output path:    art/generated/portraits/$slug.png

Command to run on your host:

  python .devcontainer/arborea-portrait.py \\
    --repo /workspaces/arborea \\
    --character $rel \\
    --out art/generated/portraits/$slug.png

Environment needed:
  VGI_API_URL=http://host.docker.internal:8188/v1/images/generate
  (or the default from .devcontainer/devcontainer.json)

After generation:
  1. Verify the PNG appears at art/generated/portraits/$slug.png
  2. Run: work.sh status <item-id> done   (if a work-tracker item exists)
  3. git add art/generated/portraits/$slug.png && git commit

REQ

  # Log the request in HANDOFF.md if it exists
  if [[ -f "$REPO_ROOT/HANDOFF.md" ]]; then
    {
      echo ""
      echo "## Asset Generation Request"
      echo "- Character: $slug"
      echo "- File: docs/lore/characters/$rel.md"
      echo "- Output: art/generated/portraits/$slug.png"
      echo "- Requested by: AI (via request-asset-gen.sh)"
      echo "- Date: $(date +%Y-%m-%d %H:%M:%S)"
      echo ""
    } >> "$REPO_ROOT/HANDOFF.md"
    echo "📝 Request logged to HANDOFF.md"
  fi

  echo ""
  echo "Next: Run the command above on your host, then commit the result."
}

main() {
  if [[ $# -ge 1 ]]; then
    generate_request "$1"
    return $?
  fi

  while true; do
    show_menu
    list_characters
    local total=$(( ${#ordered[@]} + 1 ))
    read -rp "Enter option (1-$total): " opt
    if [[ ! "$opt" =~ ^[0-9]+$ ]]; then
      echo "Please enter a number."
      continue
    fi
    if [[ "$opt" -eq "$total" ]]; then
      echo "Cancelled."
      return 0
    fi
    if [[ "$opt" -lt 1 || "$opt" -gt $((${#ordered[@]})) ]]; then
      echo "Invalid option."
      continue
    fi
    local slug="${ordered[$((opt - 1))]}"
    generate_request "$slug"
    echo ""
    read -rp "Request another portrait? (y/n): " again
    if [[ ! "$again" =~ ^[Yy]$ ]]; then
      break
    fi
    echo ""
  done
}

main "$@"