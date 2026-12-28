#!/usr/bin/env bash
# agent-chat.sh - work interactively inside any agent runtime, the way you do with opencode or Claude Code.
#
#   scripts/agent-chat.sh <opencode|ai|pi|goose> [--agent developer] [--dir <workdir>] [--model <nim id>] [first message]
#   npm run chat -- pi --agent integrator
#
# Every runtime reads the same persona (.opencode/agents/<agent>.md): its prompt and its path permissions.
#   opencode  the opencode TUI in <dir>; switch persona with Tab. Models are pinned to the healthiest NIM model first.
#   ai        scripts/ai-runner/chat.mjs: a line-based chat with the persona's tools, typescript MCP and model fail-over.
#   pi        Pi's own TUI behind the permission gate (Ctrl+P cycles the healthy models).
#   goose     `goose session` with only the guarded tool server.
# Needs a terminal and NVIDIA_API_KEY. Default persona: developer (it edits src/gameplay, systems, render).
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUNTIME="${1:-}"; shift || true
case "$RUNTIME" in opencode|ai|pi|goose) ;; *) sed -n 2,14p "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 2;; esac
AGENT=developer; DIR="$ROOT"; MODEL=""; ARGS=()
while [ $# -gt 0 ]; do case "$1" in
  --agent) AGENT="$2"; shift 2;; --dir) DIR="$2"; shift 2;; --model) MODEL="$2"; shift 2;; *) ARGS+=("$1"); shift;;
esac; done
[ -t 0 ] && [ -t 1 ] || { echo "agent-chat: needs a terminal (use docker exec -it ...)" >&2; exit 2; }
if [ "$RUNTIME" != opencode ] && [ -z "${NVIDIA_API_KEY:-}" ]; then echo "agent-chat: NVIDIA_API_KEY is not set" >&2; exit 2; fi

case "$RUNTIME" in
  opencode)
    [ -z "$MODEL" ] && node "$ROOT/scripts/nim-models.mjs" --apply 2>&1 | grep -E "^  \S+ .* -> " || true
    cd "$DIR" && OPENCODE_CONFIG_CONTENT="{\"default_agent\":\"$AGENT\"}" exec opencode ${MODEL:+--model "$MODEL"} ${ARGS[@]:+--prompt "${ARGS[*]}"};;
  ai)   exec node "$ROOT/scripts/ai-runner/chat.mjs" --agent "$AGENT" --dir "$DIR" ${MODEL:+--models "$MODEL"} "${ARGS[@]:-}";;
  pi)   exec node "$ROOT/scripts/pi-runner/run.mjs" --chat --agent "$AGENT" --dir "$DIR" ${MODEL:+--models "$MODEL"} "${ARGS[@]:-}";;
  goose) exec node "$ROOT/scripts/goose-runner/run.mjs" --chat --agent "$AGENT" --dir "$DIR" ${MODEL:+--models "$MODEL"} "${ARGS[@]:-}";;
esac
