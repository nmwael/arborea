#!/usr/bin/env bash
set -euo pipefail

echo "Installing npm dependencies..."
npm install

echo "Installing Chromium for Playwright..."
npx playwright install chromium

echo "Installing opencode-subagent-statusline plugin..."
opencode plugin add opencode-subagent-statusline \
  || echo "WARN: opencode-subagent-statusline install failed; run it again by hand to see the subagent sidebar."

echo "Linking versioned git hooks..."
scripts/install-hooks.sh
