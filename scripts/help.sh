#!/usr/bin/env bash
# help.sh - list the Arborea OpenCode commands and helper scripts

cat <<'ENDHELP'

=== Arborea harness ===

Default agent: build (thin delegator; see .opencode/agents/build.md, ADR 0016)

OpenCode commands:
  /next [guidance]      Pick the next ai/unclaimed tracker item, drive it to a commit
  /triage <request>     Split into units and run them across the persona subagents
  /persona <role> <req> Route one request to one persona subagent
  /idea <text>          Capture an idea in the tracker inbox (no work started)
  /feedback <text>      Shape look/feel feedback into concrete work (screenshots + questions)
  /groom [focus]        Turn ideas/backlog into ready-to-build tracker items
  /team-brief <req>     Plan units and pipeline only
  /team-review <scope>  QA review       /playtest <focus>  Browser smoke test
  /gate [unit|bdd|build] Verification gate (compact)
  /nim                  NIM endpoint health + model suggestions
  /adr  /changelog  /planner  /handoff  /work  /menu  /asset-gen  /search

Scripts (scripts/):
  gate.sh               npm test + test:bdd + build; one line per step, logs on disk
  snap.mjs              Screenshot the game (game|map|pack|all) for feedback and sign-off
  nim-models.mjs        nimstats.aathil.com health -> ranked models, pin check (--check)
  work.sh               list/claim/status work items in docs/work-tracker.md
  install-hooks.sh      link pre-commit (gate) and post-commit (HANDOFF block) hooks
  issue.sh <title>      gh issue create + link in HANDOFF.md
  diagnose.sh           git/session snapshot
  menu.sh               numbered human menu
  request-asset-gen.sh  print the host command for GPU portrait generation
  web-search.sh         lynx + DuckDuckGo search
ENDHELP
