#!/usr/bin/env bash
# run-agent.sh - CI helper to run Arborea agents with optional mock AI endpoint.
#
# Usage: run-agent.sh <agent> <brief-file> [--fixture <name>] [--log <log-path>]
#
# If --fixture is given, starts a local mock AI server inside the container,
# polls until it responds, then runs the agent with
#   NVIDIA_BASE_URL=http://127.0.0.1:18080/v1
# so the agent talks to the mock instead of a live NIM endpoint.
# Without --fixture, runs the agent against the live NIM (NVIDIA_API_KEY required).
set -euo pipefail

AGENT="${1:?usage: run-agent.sh <agent> <brief-file> [--fixture <name>] [--log <log-path>]}"
BRIEF_FILE="${2:?brief file required}"
FIXTURE=""
LOG_PATH="/tmp/agent-${AGENT}.log"
JSONL_PATH="/tmp/agent-${AGENT}.log.jsonl"

shift 2

while [ $# -gt 0 ]; do
  case "$1" in
    --fixture) FIXTURE="$2"; shift 2 ;;
    --log) LOG_PATH="$2"; JSONL_PATH="${LOG_PATH%.log}.log.jsonl"; shift 2 ;;
    *) echo "unknown flag $1" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Start the container
CONTAINER_ID=$(docker run -d --rm --user "$(id -u):$(id -g)" \
  -e HOME=/tmp/agent-home \
  -v "${PWD}:/workspaces/arborea" -w /workspaces/arborea \
  -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0=/workspaces/arborea \
  ghcr.io/nmwael/arborea-agent-runner:latest tail -f /dev/null)

docker exec "$CONTAINER_ID" mkdir -p /tmp/agent-home

# Copy the brief file into the container
docker cp "$BRIEF_FILE" "$CONTAINER_ID:/tmp/instructions.txt"

if [ -n "$FIXTURE" ]; then
  # Start the mock AI server inside the container
  docker exec -d "$CONTAINER_ID" node scripts/ai-runner/mock-server.mjs --fixture "$FIXTURE" --port 18080

  # Poll the mock server until it responds or we hit 30 attempts
  for i in $(seq 1 30); do
    if curl -sf http://127.0.0.1:18080/chat/completions >/dev/null 2>&1; then
      break
    fi
    sleep 1
  done

  # Run the agent with the mock AI endpoint
  docker exec -e NVIDIA_API_KEY=mock-key \
    -e GITHUB_TOKEN="${GITHUB_TOKEN:-}" \
    -e GH_TOKEN="${GH_TOKEN:-}" \
    -e NVIDIA_BASE_URL=http://127.0.0.1:18080/v1 \
    "$CONTAINER_ID" scripts/agent-run.sh "$AGENT" @/tmp/instructions.txt --runtime ai
  AGENT_EXIT=$?
else
  # Run the agent against the live NIM endpoint
  docker exec -e NVIDIA_API_KEY="${NVIDIA_API_KEY:-}" \
    -e GITHUB_TOKEN="${GITHUB_TOKEN:-}" \
    -e GH_TOKEN="${GH_TOKEN:-}" \
    "$CONTAINER_ID" scripts/agent-run.sh "$AGENT" @/tmp/instructions.txt --runtime ai
  AGENT_EXIT=$?
fi

set -e

# Copy logs out of the container
docker cp "$CONTAINER_ID:/tmp/agent-${AGENT}.log" "$LOG_PATH"
docker cp "$CONTAINER_ID:/tmp/agent-${AGENT}.log.jsonl" "$JSONL_PATH"

# Stop the container (it's --rm so it will be removed, but be explicit)
docker stop "$CONTAINER_ID" >/dev/null 2>&1 || true

exit "$AGENT_EXIT"