#!/usr/bin/env bash
# check-runtimes.sh - report which agent runtimes are usable in this checkout (ADR 0023-0025) and why not.
#   scripts/check-runtimes.sh        exit 1 when any runtime is missing
# opencode, typescript-mcp and goose are installed by .devcontainer/post-create.sh; ai and pi come from `npm install`.
cd "$(dirname "$0")/.." || exit 2
rc=0
row() { printf '%-9s %-8s %s\n' "$1" "$2" "$3"; [ "$2" = ok ] || rc=1; }

if command -v opencode >/dev/null 2>&1; then row opencode ok "$(opencode --version 2>&1 | head -1)"; else row opencode MISSING "npm i -g @opencode/cli (devcontainer feature)"; fi
if command -v typescript-mcp >/dev/null 2>&1; then row ts-mcp ok "typescript-mcp on PATH"; else row ts-mcp MISSING "npm i -g typescript-mcp@0.0.14 (opencode and ai runtimes use it)"; fi
if [ -d node_modules/ai ] && [ -d node_modules/@ai-sdk/openai-compatible ] && [ -d node_modules/yaml ]; then row ai ok "AI SDK $(node -p 'require("./node_modules/ai/package.json").version')"; else row ai MISSING "npm install"; fi
if [ -x node_modules/.bin/pi ]; then row pi ok "pi $(node_modules/.bin/pi --version 2>&1 | head -1)"; elif command -v pi >/dev/null 2>&1; then row pi ok "pi $(pi --version 2>&1 | head -1) (PATH)"; else row pi MISSING "npm install (@earendil-works/pi-coding-agent)"; fi
goose_bin="${GOOSE_BIN:-$(command -v goose || true)}"
[ -z "$goose_bin" ] && [ -x "$HOME/.local/bin/goose" ] && goose_bin="$HOME/.local/bin/goose"
if [ -n "$goose_bin" ]; then row goose ok "$("$goose_bin" --version 2>&1 | head -1)"; else row goose MISSING "see .devcontainer/post-create.sh (GOOSE_VERSION install script)"; fi
if [ -n "${NVIDIA_API_KEY:-}" ]; then row nim-key ok "NVIDIA_API_KEY set"; else row nim-key MISSING "export NVIDIA_API_KEY (ai, pi and goose need it)"; fi
exit $rc
