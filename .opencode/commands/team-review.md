---
description: QA review of current Arborea work (via qa)
---

Delegate to the `qa` subagent: review $ARGUMENTS

The brief should include the relevant `git diff --stat` and ask it to run `scripts/gate.sh`, use `playtest` for browser behavior when relevant, and report findings by severity with file:line references. It must not fix production code. Relay the findings and offer to route fixes to owners.
