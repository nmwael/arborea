#!/usr/bin/env bash
# web-search.sh - search the web from inside OpenCode/devcontainer
#
# Uses lynx (text browser) + DuckDuckGo HTML endpoint to perform web searches
# without requiring a paid search API. Results are printed to stdout so the AI
# can read them and incorporate findings into chat.
#
# Usage:
#   web-search.sh <query>
#   web-search.sh "game development roadmap stages vertical slice"
#
# Follows the options-numbering rule: when used from the menu, the AI presents
# numbered results and the human picks one.

set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: web-search.sh <query>"
  echo "Example: web-search.sh \"game development roadmap stages\""
  exit 1
fi

QUERY="$*"
ENCODED=$(printf '%s' "$QUERY" | jq -sRr @uri)
URL="https://duckduckgo.com/html/?q=${ENCODED}"

echo "=== Web search: $QUERY ==="
echo ""

if command -v lynx >/dev/null 2>&1; then
  lynx -dump -width=120 "$URL" 2>/dev/null | sed -n '1,80p'
else
  echo "lynx not installed. Install it in the devcontainer (apt-get install lynx)"
  echo "Or open this URL in a browser: $URL"
  exit 1
fi
