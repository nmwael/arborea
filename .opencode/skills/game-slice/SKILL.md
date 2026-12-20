---
name: Game slice
description: Scope a game request into the smallest playable browser-testable slice. Use when a feature request is broad, vague, or risky.
---

# Playable slice planning

## When to use

Use this skill before implementing a new mechanic, system, or content area that could expand indefinitely.

## Steps

1. Restate the player-visible outcome in one sentence: "When I press X, I see Y."
2. Define the smallest version that can be played in the browser.
3. Write an explicit cut list of everything deferred.
4. Map the work to owning agents from `../../../AGENTS.md`; do not blur ownership.
5. Define done criteria: build passes, the behavior is visible in the browser, and QA has a smoke-test path.
6. Prefer reusing the current grid, raycaster, and HUD before adding new systems.

## Success criteria

- One mechanic or change, not several.
- A clear cut list exists.
- The slice can be verified with `npm run build` and a browser interaction.
- No agent is asked to edit outside its ownership area.
