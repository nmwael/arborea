---
description: Autonomously pick up the next AI-eligible work item and drive it to a commit
---

Run the autonomous loop for the next work item. Extra guidance: $ARGUMENTS

1. Read `HANDOFF.md` (Next steps) and `docs/work-tracker.md` ("Next session" human plans first, then the system tables). Reconcile with `git status --short` and `git log --oneline -5`.
2. Pick the first eligible item, in this order: an in-flight item from `HANDOFF.md`; a `planned` item owned by `ai`; a `planned` item owned by `unclaimed`; then `backlog` items. Never take an item owned by `human`. If guidance was given above, honor it first.
3. Claim it: `scripts/work.sh claim <id> ai` and `scripts/work.sh status <id> in-progress`.
4. Run the default pipeline: `qa` failing scenario → owner subagents → `integrator` wiring/changelog → `scripts/gate.sh` → review → commit (include the tracker change in the cluster or a final `chore(tracker)` commit).
5. Mark it `done` (or `blocked` with the reason in `HANDOFF.md`), update `HANDOFF.md`, push.
6. Report in one short block, then offer: 1) continue with the next item, 2) stop here and `/new`.
