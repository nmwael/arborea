---
description: Groom a GitHub issue into a tracker item with active agent personas
---

Groom a GitHub issue into a work-tracker item, assigning which agent personas
should be active based on the file paths the issue touches.

Usage: /groom-from-issue <issue-number>

1. Fetch the GitHub issue (title, body, labels, state) via `gh issue view <n> --json title,body,labels,state`.
2. Determine the system from the issue content/title (HUD, CMB, GPL, ISL, AUD, CNT, ASSET, PLN, TOL).
3. Assign the next free ID in that system.
4. Determine active **agent personas** from the file paths the issue would touch:
   - `developer`: src/gameplay/**, src/systems/**, src/render/**, art/generated/effects/**
   - `ui`: src/ui/**, src/styles/**, index.html, art/generated/items/**
   - `content`: src/content/**, docs/lore/**, art/generated/{sprites,textures,portraits}/**
   - `sound`: src/audio/**, public/audio/**, dev/audio.*
   - `qa`: tests/**, e2e/**, playwright.config.ts
   - `tooling`: .devcontainer/**, .zed/**, .opencode/**, scripts/**, .gitignore, .github/workflows/**
   - `integrator`: src/main.ts, README.md, CHANGELOG.md, AGENTS.md, docs/** (not docs/lore/)
5. Assign Tier:
   - Tier 0: build (planning, routing, gate, commits)
   - Tier 1: qa, developer, ui, content, sound, tooling, integrator (session model)
   - Tier 2: lore-writer, docs-worker (cheap pinned NIM model)
6. Set status `backlog`, owner `unclaimed`.
7. Add a one-line **Done when** (player-visible where possible) in Links.
8. Split anything that would exceed ~10 files. Merge duplicates.
9. Flag anything that conflicts with `content-originality` (no Ishar 2 names, story, assets).
10. Ensure the GitHub issue has labels `agent:run` and `status:backlog` (add if missing).
   Also apply `persona:<name>` labels for each active persona and `tier:<n>` for the tier.
11. For items too large for one item, propose a plan doc: delegate to `integrator`
    (with `game-slice`) to write `docs/plans/<slug>.md`.
12. Present the proposal compactly, then offer a numbered choice:
    1) apply all, 2) apply some (list numbers), 3) adjust, 4) discard.
13. On apply: edit the tracker (rows added), update GitHub issue labels,
    then commit as `chore(tracker): groom issue #<n> into item` and push.

Ask the human only about genuine product questions (what the player should experience).
Decide technical details yourself.
