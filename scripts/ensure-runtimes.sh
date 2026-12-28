#!/usr/bin/env bash
# ensure-runtimes.sh - make every agent runtime usable; safe to run on every container start (does nothing when all are there).
# Called by the devcontainer's postStartCommand. Installs what can be installed without secrets: the Goose CLI and the npm
# dependencies of the ai and pi runtimes. opencode and typescript-mcp come from the devcontainer image/post-create.
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 0
if [ ! -x node_modules/.bin/pi ] || [ ! -d node_modules/ai ]; then
  echo "ensure-runtimes: installing npm dependencies (pi, ai)..."
  npm install --ignore-scripts --no-audit --no-fund >/dev/null 2>&1 || echo "WARN: npm install failed"
fi
if ! command -v goose >/dev/null 2>&1 && [ ! -x "$HOME/.local/bin/goose" ]; then
  echo "ensure-runtimes: installing the Goose CLI..."
  curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh \
    | GOOSE_VERSION="${GOOSE_VERSION:-1.64.0}" GOOSE_BIN_DIR="$HOME/.local/bin" CONFIGURE=false bash >/dev/null 2>&1 \
    || echo "WARN: goose install failed"
fi
bash scripts/check-runtimes.sh || true
exit 0
