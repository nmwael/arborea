#!/usr/bin/env bash
# gate.sh - run the verification gate with compact, agent-friendly output
#
# Runs `npm test`, `npm run test:bdd`, and `npm run build`, writing full logs
# to disk and printing only a one-line result per step (plus the tail of the
# log for a failing step). Keeps agent context small.
#
# Usage:
#   scripts/gate.sh            # all three steps, stop at first failure
#   scripts/gate.sh unit       # npm test only
#   scripts/gate.sh bdd        # npm run test:bdd only
#   scripts/gate.sh build      # npm run build only
#   scripts/gate.sh --all      # run every step even after a failure
#
# Env: GATE_LOG_DIR (default: ${TMPDIR:-/tmp}/arborea-gate), GATE_TAIL (40)

set -uo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel)
cd "$REPO_ROOT"

LOG_DIR="${GATE_LOG_DIR:-${TMPDIR:-/tmp}/arborea-gate}"
TAIL="${GATE_TAIL:-40}"
mkdir -p "$LOG_DIR"

# One gate at a time. BDD runs are CPU-bound: overlapping runs (several agents, the pre-commit hook, VS Code)
# starve each other into spurious 30 s timeouts. Later callers wait for the lock instead of running in parallel.
LOCK_FILE="${GATE_LOCK:-${TMPDIR:-/tmp}/arborea-gate.lock}"
LOCK_WAIT="${GATE_LOCK_WAIT:-900}"
if command -v flock >/dev/null 2>&1; then
  exec 9>"$LOCK_FILE"
  if ! flock -n 9; then
    echo "gate: another gate run holds $LOCK_FILE; waiting up to ${LOCK_WAIT}s..."
    flock -w "$LOCK_WAIT" 9 || { echo "gate: still locked after ${LOCK_WAIT}s; not running in parallel"; exit 3; }
  fi
fi

keep_going=0
steps=()
for arg in "$@"; do
  case "$arg" in
    --all) keep_going=1 ;;
    unit|bdd|build) steps+=("$arg") ;;
    *) echo "Usage: gate.sh [unit|bdd|build]... [--all]"; exit 2 ;;
  esac
done
[[ ${#steps[@]} -eq 0 ]] && steps=(unit bdd build)

summary_line() {
  # Pull a short result line out of the tool output.
  local name="$1" log="$2"
  case "$name" in
    unit)  grep -E '^\s*Tests\s' "$log" | tail -1 | sed 's/^ *//' ;;
    bdd)   grep -E '^\s*[0-9]+ (passed|failed|flaky|skipped)' "$log" | tr -s ' ' | paste -sd',' - ;;
    build) grep -E 'built in|error TS' "$log" | tail -1 ;;
  esac
}

failed=0
for step in "${steps[@]}"; do
  case "$step" in
    unit)  cmd=(npm run test:coverage) ;;
    bdd)   cmd=(npm run test:bdd) ;;
    build) cmd=(npm run build) ;;
  esac
  log="$LOG_DIR/$step.log"
  start=$(date +%s)
  "${cmd[@]}" >"$log" 2>&1
  rc=$?
  secs=$(( $(date +%s) - start ))
  info=$(summary_line "$step" "$log")
  if [[ $rc -eq 0 ]]; then
    echo "PASS $step (${secs}s) ${info}"
  else
    failed=1
    echo "FAIL $step (${secs}s) ${info}"
    echo "---- last ${TAIL} relevant lines of $log ----"
    # Drop ANSI colour codes and blank lines to save context.
    sed -e 's/\x1b\[[0-9;]*m//g' "$log" | grep -v '^\s*$' | tail -n "$TAIL"
    echo "---- full log: $log ----"
    [[ $keep_going -eq 0 ]] && break
  fi
done

if [[ $failed -eq 0 ]]; then
  echo "GATE GREEN"
else
  echo "GATE RED"
fi
exit $failed
