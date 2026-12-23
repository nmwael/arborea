#!/usr/bin/env bash
# request-asset-gen.sh - hand a GPU asset job to the human when the GPU server
# is not reachable from the devcontainer.
#
# When $VGI_API_BASE/health is up, agents generate directly (gpu-inference
# skill; game assets via scripts/asset-recipes.py run <job>). Only when it is
# down does this script print a copy-pasteable command for the human's host.
#
# Usage:
#   request-asset-gen.sh <character-slug>   # companion portrait (arborea-portrait.py)
#   request-asset-gen.sh mob:wretch         # game asset job: mob:, texture:, prop:, group:
#   request-asset-gen.sh list               # portraits and game asset jobs with status

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || echo ".")
CHAR_DIR="$REPO_ROOT/docs/lore/characters"
OUT_DIR="$REPO_ROOT/art/generated/portraits"
PORTRAIT_SCRIPT="$REPO_ROOT/.devcontainer/arborea-portrait.py"

# Ordered character list (island order from roster)
ORDERED=(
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

declare -A PATHS=(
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

portrait_exists() {
  local slug="$1"
  [[ -f "$OUT_DIR/${slug}.png" ]]
}

show_list() {
  echo "=== Characters — portrait status ==="
  echo ""
  local i=1
  for slug in "${ORDERED[@]}"; do
    local rel="${PATHS[$slug]}"
    local mark="[PENDING]"
    if portrait_exists "$slug"; then mark="[DONE ]"; fi
    printf "  %2d) %-18s %s (%s.md)\n" "$i" "$slug" "$mark" "$rel"
    i=$((i + 1))
  done
  echo ""
  echo "Usage: request-asset-gen.sh <slug>"
  echo "Example: request-asset-gen.sh brannoc-tull"
}

generate_request() {
  local slug="$1"
  local rel="${PATHS[$slug]:-}"

  if [[ -z "$rel" ]]; then
    echo "Unknown character: $slug"
    echo "Run: request-asset-gen.sh list"
    return 1
  fi

  if portrait_exists "$slug"; then
    echo "✅ Portrait already exists: art/generated/portraits/${slug}.png"
    return 0
  fi

  cat <<REQ

=== Portrait Generation Request: $slug ===

The GPU API is not reachable from the devcontainer right now. Please run this on your host:

  python .devcontainer/arborea-portrait.py \\
    --repo /workspaces/arborea \\
    --character $rel \\
    --out art/generated/portraits/${slug}.png

Character file: docs/lore/characters/$rel.md
Output path:    art/generated/portraits/${slug}.png

After generation:
  1. Verify the PNG exists at art/generated/portraits/${slug}.png
  2. Tell me which work-tracker item (if any) to mark done
  3. I'll commit the new portrait

REQ

  # Log the request in HANDOFF.md
  if [[ -f "$REPO_ROOT/HANDOFF.md" ]]; then
    {
      echo ""
      echo "## Asset Generation Request"
      echo "- Character: $slug"
      echo "- Character file: docs/lore/characters/$rel.md"
      echo "- Output: art/generated/portraits/${slug}.png"
      echo "- Requested by: AI (via request-asset-gen.sh)"
      echo "- Date: $(date '+%Y-%m-%d %H:%M:%S')"
      echo ""
    } >> "$REPO_ROOT/HANDOFF.md"
    echo "📝 Request logged to HANDOFF.md"
  fi
}

main() {
  if [[ $# -eq 0 ]]; then
    show_list
    return 0
  fi

  if [[ "$1" == "list" ]]; then
    show_list
    echo ""
    python3 "$REPO_ROOT/scripts/asset-recipes.py" list
    return 0
  fi

  # Game assets (mobs, textures, props, outdoor): never the portrait tool.
  if [[ "$1" == *:* ]]; then
    echo ""
    echo "=== GPU asset request: $* ==="
    echo "The GPU API is not reachable from the devcontainer right now. Please run on your host (repo root):"
    echo ""
    python3 "$REPO_ROOT/scripts/asset-recipes.py" show "$@"
    echo "Then tell me which variant to install; I'll install it, re-export and commit."
    return 0
  fi

  generate_request "$1"
}

main "$@"