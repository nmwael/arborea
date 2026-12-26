#!/usr/bin/env bash
# agent-run.sh - launch an OpenCode persona on the healthiest NIM model.
#
#   scripts/agent-run.sh <agent> <brief|@file> [--dir <workdir>] [--log <file>] [--model <provider/model>]
#
# 1. `nim-models.mjs --apply` re-pins every pinned persona to the first Healthy model of its preference list
#    (live data from nimstats, cached 5 min). --model skips this and forces one model for this run.
# 2. Runs `opencode run --agent <agent> --auto` in <workdir> (default: the repo; use a git worktree when the
#    main tree has someone else's uncommitted work), agent files copied into the worktree first.
# 3. If the run fails with a 429, timeout, jam or connection error, quarantines the model the run used
#    (`--down`, 20 min), re-pins, and retries once on the next healthiest model.
# Exit code is opencode's. The human commits; agents must not.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AGENT="${1:?usage: agent-run.sh <agent> <brief|@file> [--dir D] [--log F] [--model M]}"; BRIEF="${2:?brief}"; shift 2
DIR="$ROOT"; LOG="/tmp/agent-$AGENT.log"; FORCE=""
while [ $# -gt 0 ]; do case "$1" in
  --dir) DIR="$2"; shift 2;; --log) LOG="$2"; shift 2;; --model) FORCE="$2"; shift 2;; *) echo "unknown flag $1" >&2; exit 2;;
esac; done
[ "${BRIEF#@}" != "$BRIEF" ] && BRIEF="$(cat "${BRIEF#@}")"

pin() {
  [ -n "$FORCE" ] && return 0
  node "$ROOT/scripts/nim-models.mjs" --apply 2>&1 | grep -E "^  \S+ .* -> " || true
  [ "$DIR" != "$ROOT" ] && cp "$ROOT"/.opencode/agents/*.md "$DIR/.opencode/agents/"
}
run() {
  ( cd "$DIR" && opencode run --agent "$AGENT" ${FORCE:+--model "$FORCE"} --auto "$BRIEF" ) > "$LOG" 2>&1
}

pin
run; rc=$?
if grep -qiE "429|rate.?limit|too many requests|timed? ?out|ETIMEDOUT|ECONNRESET|jammed|503|502" "$LOG" \
   && ! grep -qE "^\s*(←|→) .*(Write|Edit)" "$LOG" || [ $rc -ne 0 ]; then
  used="$(grep -m1 -oE "> $AGENT · \S+" "$LOG" | sed "s/.* · //")"
  if [ -n "$used" ] && [ -z "$FORCE" ]; then
    echo "agent-run: $AGENT failed on $used; quarantining it and retrying once" >&2
    node "$ROOT/scripts/nim-models.mjs" --down "nvidia/$used" 2>&1 | tail -n 2 >&2
    pin; mv "$LOG" "$LOG.1"; run; rc=$?
  fi
fi
echo "agent-run: $AGENT exit $rc, log $LOG" >&2
exit $rc
