---
description: Check live NVIDIA NIM endpoint health and suggest models per task
---

Run `node scripts/nim-models.mjs $ARGUMENTS` (data from nimstats.aathil.com, cached 5 minutes).

Present it compactly:
1. Fleet state and last probe time.
2. Suggested model per profile: orchestrator (build / your session model), code (persona subagents on the session model), batch (`lore-writer`, `docs-worker`), fast (`explore`).
3. Any agent pinned to a model that is not Healthy, with the suggested replacement.

Then offer a numbered choice:
1) Switch the session model: the human picks it in the TUI model picker (`/models` or the model switcher). Name the suggested `provider/model` ID.
2) Re-pin agents: delegate to `tooling` a BRIEF to change the `model:` line in the named `.opencode/agents/*.md` files, then commit as `chore(opencode)`.
3) Route around for this session only: send work for agents with unhealthy pins to their session-model fallback (`lore-writer` → `content`, `docs-worker` → `integrator`). No config change.
4) Do nothing.
