#!/usr/bin/env bash
# pre-commit.sh - run tests and build before committing

set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)

echo "Running pre‑commit checks..."

# Run unit tests
echo "▶️ Running npm test..."
npm test

# Run BDD tests
echo "▶️ Running npm run test:bdd..."
npm run test:bdd

# Build the project
echo "▶️ Running npm run build..."
npm run build

echo "✅ All checks passed. Proceeding with commit."