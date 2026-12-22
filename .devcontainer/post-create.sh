#!/usr/bin/env bash
set -euo pipefail

echo "Installing npm dependencies..."
npm install

echo "Installing Chromium for Playwright..."
npx playwright install chromium

echo "Installing opencode-subagent-statusline plugin..."
opencode plugin add opencode-sub-agent-statusline 2>/dev/null || true

echo "Linking versioned git hooks..."
scripts/install-hooks.sh
