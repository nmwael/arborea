#!/usr/bin/env bash
# groom-from-issue.sh - Scripted grooming of a GitHub issue into a tracker row.
#
# Usage: scripts/groom-from-issue.sh <issue-number>
#
# Outputs a tracker row to stdout and applies persona/tier labels to the issue.
# Deterministic: no model inference, only path matching and label rules.
set -euo pipefail

ISSUE_NUM="${1:?usage: groom-from-issue.sh <issue-number>}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
TRACKER="$REPO_ROOT/docs/work-tracker.md"

echo "groom-from-issue: fetching issue #$ISSUE_NUM" >&2

REPO_FULL="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"
ISSUE_JSON="$(gh issue view "$ISSUE_NUM" --json title,body,labels,state --repo "$REPO_FULL" 2>/dev/null || true)"
if [ -z "$ISSUE_JSON" ]; then
  echo "ERROR: could not fetch issue #$ISSUE_NUM" >&2
  exit 1
fi

TITLE="$(printf '%s' "$ISSUE_JSON" | jq -r .title)"
BODY="$(printf '%s' "$ISSUE_JSON" | jq -r '.body // ""')"

COMBINED="$(printf '%s\n%s' "$TITLE" "$BODY" | tr '[:upper:]' '[:lower:]')"

has_kw() {
  printf '%s' "$COMBINED" | grep -qiE "$1"
}

# ---- Determine system from title/body keywords ----
# Order matters: more specific systems first. Title matches weighted higher.
system="PLN"   # default to Planning

# Check title first (stronger signal)
if   printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'island|biome|marsh|saltwatch|thornhollow|emberfall|archipelago|scenario|landmark'; then system="ISL"
elif printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'hud|party strip|compass|viewport|overlay|title screen|pack overlay'; then system="HUD"
elif printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'combat|movement|collision|attack|damage|reach|monster|enemy'; then system="CMB"
elif printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'save|load|day.?night|fog|map|main\.ts|title state|performance|metrics'; then system="GPL"
elif printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'music|ambience|sound|sfx|audio|mute'; then system="AUD"
elif printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'puzzle|item def|item definition|monster|npc|companion|recruit|dialogue|lore'; then system="CNT"
elif printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'texture|sprite|portrait|gpu|asset|icon|effect|atlas|recipe'; then system="ASSET"
elif printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'roadmap|stage|plan|release|milestone|planning'; then system="PLN"
elif printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | grep -qiE 'script|devcontainer|gate|workflow|ci|opencode|zed|config|npm|vitest|playwright'; then system="TOL"
fi

# If title didn't match, fall back to body
if [ "$system" = "PLN" ]; then
  if has_kw 'island|biome|marsh|saltwatch|thornhollow|emberfall|archipelago|scenario|landmark'; then system="ISL"
  elif has_kw 'hud|party strip|compass|viewport|overlay|title screen|pack overlay'; then system="HUD"
  elif has_kw 'combat|movement|collision|attack|damage|reach|monster|enemy'; then system="CMB"
  elif has_kw 'save|load|day.?night|fog|map|main\.ts|title state|performance|metrics'; then system="GPL"
  elif has_kw 'music|ambience|sound|sfx|audio|mute'; then system="AUD"
  elif has_kw 'puzzle|item def|item definition|monster|npc|companion|recruit|dialogue|lore'; then system="CNT"
  elif has_kw 'texture|sprite|portrait|gpu|asset|icon|effect|atlas|recipe'; then system="ASSET"
  elif has_kw 'roadmap|stage|plan|release|milestone|planning'; then system="PLN"
  elif has_kw 'script|devcontainer|gate|workflow|ci|opencode|zed|config|npm|vitest|playwright'; then system="TOL"
  fi
fi

# ---- Determine active personas from file paths mentioned in issue ----
personas=""
if has_kw 'src/gameplay/|src/systems/|src/render/|effects/|movement|collision|attack|damage|raycaster'; then
  personas="developer"
fi
if has_kw 'src/ui/|src/styles/|index\.html|items/|hud|pack overlay|compass|party strip'; then
  personas="${personas:+$personas, }ui"
fi
if has_kw 'src/content/|docs/lore/|sprites/|textures/|portraits/|island|biome|puzzle|item|reagent|companion|dialogue|slice'; then
  personas="${personas:+$personas, }content"
fi
if has_kw 'src/audio/|public/audio/|dev/audio|music|ambience|sfx|sound|mute'; then
  personas="${personas:+$personas, }sound"
fi
if has_kw 'tests/|e2e/|playwright|vitest|bdd|gherkin|feature file|__tests__|\.test\.|\.spec\.|npm test'; then
  personas="${personas:+$personas, }qa"
fi
if has_kw '\.devcontainer|\.zed|\.opencode|scripts/|\.gitignore|\.github/workflows|gate|workflow|ci|npm|vitest|config'; then
  personas="${personas:+$personas, }tooling"
fi
if has_kw 'src/main\.ts|readme|changelog|agents\.md|docs/|main\.ts wiring|gate input'; then
  personas="${personas:+$personas, }integrator"
fi

# docs/lore/ belongs to content, not integrator
if has_kw 'docs/lore/'; then
  personas="$(printf '%s' "$personas" | sed 's/, *integrator//; s/integrator, //; s/integrator//')"
fi

# Default: if no personas matched, default to tooling (build agent handles it)
if [ -z "$personas" ]; then personas="tooling"; fi

# ---- Determine tier ----
# Tier 2 = cheap pinned NIM models: lore-writer (docs/lore), docs-worker (docs/research/assets/plans)
# Everything else is Tier 1 (session model)
tier="1"
if has_kw 'docs/lore/|lore|companion|character|slice\.ts|content/'; then
  tier="2"
elif has_kw 'docs/research/|docs/assets/|docs/plans/|mechanical|docs chore'; then
  tier="2"
fi

# ---- Next free ID for the system ----
next_id() {
  local sys="$1"
  local max=0
  while IFS= read -r line; do
    local id
    id="$(printf '%s' "$line" | sed -n 's/^| \([A-Z]\{2,3\}-[0-9][0-9]*\) |.*/\1/p')"
    if [ -n "$id" ]; then
      local prefix="${id%%-*}"
      local num="${id##*-}"
      num="${num##0}"   # strip leading zeros to avoid octal interpretation
      [ -z "$num" ] && num=0
      if [ "$prefix" = "$sys" ] && [ "$num" -gt "$max" ] 2>/dev/null; then
        max="$num"
      fi
    fi
  done < <(grep '^| [A-Z]' "$TRACKER")
  echo "$sys-$((max + 1))"
}

NEW_ID="$(next_id "$system")"
TODAY="$(date +%F)"

# ---- Build tracker row ----
SHORT_TITLE="$(printf '%s' "$TITLE" | head -c 80)"
ROW="| ${NEW_ID} | ${TITLE} | ${system} | backlog | unclaimed | ${personas} | · GitHub issue: #${ISSUE_NUM} · Done when: ${SHORT_TITLE} implemented; CI gate green |"

echo ""
echo "=== Groomed tracker row ==="
echo "$ROW"
echo ""

# ---- Apply labels to issue ----
echo "groom-from-issue: applying labels to issue #$ISSUE_NUM" >&2
gh label add "$ISSUE_NUM" "agent:run" 2>/dev/null || true
gh label add "$ISSUE_NUM" "status:backlog" 2>/dev/null || true
for p in $personas; do
  gh label add "$ISSUE_NUM" "persona:${p}" 2>/dev/null || true
done
gh label add "$ISSUE_NUM" "tier:${tier}" 2>/dev/null || true

echo "groom-from-issue: done" >&2
