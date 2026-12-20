# Arborea team playbook

## Product target

A browser dungeon crawler heavily inspired by Ishar: first-person grid movement, dark dungeon atmosphere, a readable party/HUD, and lightweight procedural audio. All art, text, and audio should be original — inspired by the genre, not copied from Ishar.

## OpenCode team

The default agent is `director`. It plans, delegates, and integrates. Everyone else runs as a subagent with a narrow file ownership area.

| Agent | Owns | Responsibility |
| --- | --- | --- |
| `director` | `AGENTS.md`, `README.md`, `CHANGELOG.md`, `docs/**`, `.opencode/agents/**`, `.opencode/commands/**`, `.opencode/skills/**`, `src/main.ts`, `index.html` wiring | Scope, delegate, integrate, verify |
| `gameplay` | `src/gameplay/**`, `src/systems/**` | Input, movement, collision, state, rules |
| `renderer` | `src/render/**` | Raycasting, camera, lighting, frame performance |
| `ui` | `src/ui/**`, `src/styles/**`, `index.html` visuals | HUD, menus, party panel, accessibility |
| `level` | `src/content/maps/**`, `src/content/encounters/**` | Dungeon layouts, pacing, secrets, spawns |
| `sound` | `src/audio/**`, `public/audio/**` | Web Audio, SFX, ambience, music, mix |
| `narrative` | `src/content/lore/**`, `src/content/items/**`, `src/content/dialogue/**` | Original lore, items, quest text |
| `qa` | `tests/**`, `e2e/**`, `playwright.config.ts` | Tests, build checks, smoke tests, bug reports |
| `tooling` | `.devcontainer/**`, `.zed/**`, `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `.opencode/opencode.jsonc` | Reproducible environment and scripts |

## Working rules

1. Subagents do not edit outside their ownership area. If you need a change elsewhere, report it as an integration note.
2. Prefer new typed modules over growing `src/main.ts`. Define small exported APIs and clear data shapes.
3. Keep the game keyboard-first and performant: stable frame loop, no per-frame allocations where avoidable.
4. Every substantive change should include `npm run build`; add tests via `qa` when behavior changes.
5. Report back with: files touched, exported API, integration notes, and risks.
6. Keep the tone dark, restrained, and original. Do not reuse Ishar assets, names, or text.
7. Record significant technical choices in `docs/adr/` and user-visible changes in `CHANGELOG.md`.

## Commands

- `/team-brief <request>` — director produces a plan and delegates.
- `/team-review <scope>` — QA reviews and reports findings.
- `/playtest <focus>` — QA smoke-tests the browser build with Playwright.
- `/adr <decision>` — director drafts an Architecture Decision Record.
- `/changelog <change>` — director updates `CHANGELOG.md`.
