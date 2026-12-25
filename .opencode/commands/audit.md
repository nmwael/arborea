---
description: Audit recent agent activity for loops, tool errors, overlapping gate runs and token burn
---

Run `python3 scripts/agent-audit.py $ARGUMENTS` (for example `--days 1`, `--section errors,overlap`, or `--session <id>` for one session's tool-call timeline). Report the findings in priority order, each with the evidence line and the fix idea the script prints. Do not change any files or settings yourself: propose the change and name the persona that owns it.
