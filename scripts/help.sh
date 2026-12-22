#!/usr/bin/env bash
# help.sh - display usage information for the Opcode harness

cat <<'ENDHELP'

=== Opcode Harness Help ===

Available commands (run from any directory):
  /help               Show this help message
  /diagnose           Generate a diagnostic snapshot (git status, session info, etc.)
  /wt <worktree>      Switch to a worktree by name (updates working directory)
  /issue <title>      Create a new GitHub issue and link to HANDOFF.md
  /auto-handoff       (internal) Auto‑append commit info to HANDOFF.md after git commit

Additional utilities:
  post-commit.sh      Git hook that auto‑updates HANDOFF.md (installed in .git/hooks)
  pre-commit.sh       Pre‑commit hook that runs tests and build (installed in .git/hooks)

For more details, see the README in /workspaces/arborea/README.md
ENDHELP