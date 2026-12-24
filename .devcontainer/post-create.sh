#!/usr/bin/env bash
set -euo pipefail

echo "Installing npm dependencies..."
npm install

echo "Installing Chromium for Playwright..."
npx playwright install chromium

echo "Installing code-intelligence tools (typescript MCP server and TypeScript language server)..."
npm install -g typescript-mcp@0.0.14 typescript-language-server@6.1.0 \
  || echo "WARN: code-intelligence install failed; opencode's typescript MCP server will be unavailable."

echo "Installing opencode-subagent-statusline plugin..."
opencode plugin add opencode-subagent-statusline \
  || echo "WARN: opencode-subagent-statusline install failed; run it again by hand to see the subagent sidebar."

echo "Linking versioned git hooks..."
scripts/install-hooks.sh
