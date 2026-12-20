#!/usr/bin/env bash
set -euo pipefail

echo "Installing npm dependencies..."
npm install

echo "Installing Chromium for Playwright..."
npx playwright install chromium
