#!/usr/bin/env bash
set -euo pipefail

echo "Installing npm dependencies..."
npm install

echo "Installing Chromium for Playwright..."
npx playwright install chromium

echo "Installing code-intelligence tools (typescript MCP server and TypeScript language server)..."
npm install -g typescript-mcp@0.0.14 typescript-language-server@6.1.0 \
  || echo "WARN: code-intelligence install failed; opencode's typescript MCP server will be unavailable."

echo "Installing the Goose CLI (the 'goose' agent runtime, docs/library/goose-runner.md)..."
if ! command -v goose >/dev/null 2>&1; then
  curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh \
    | GOOSE_VERSION="${GOOSE_VERSION:-1.64.0}" GOOSE_BIN_DIR=/usr/local/bin CONFIGURE=false bash \
    || echo "WARN: goose install failed; --runtime goose will be unavailable."
fi

echo "Installing opencode-subagent-statusline plugin..."
opencode plugin add opencode-subagent-statusline \
  || echo "WARN: opencode-subagent-statusline install failed; run it again by hand to see the subagent sidebar."

echo "Linking versioned git hooks..."
scripts/install-hooks.sh

echo "Agent runtimes:"
bash scripts/check-runtimes.sh || echo "NOTE: some runtimes above are missing; the others still work."
