# Arborea team playbook

## Product target

A browser dungeon crawler heavily inspired by *Ishar 2: Messenger of Doom*: first-person grid exploration, party management, real-time combat, map discovery, and a dark day/night atmosphere. All art, text, and audio should be original — we borrow mechanics and mood, not names, story, maps, or assets.

## OpenCode personas

OpenCode uses the built-in `build` agent as the default. There are no custom agents and no subagents. Disciplines are lightweight, on-demand persona skills in `.opencode/skills/persona-*`. Load one with `@persona-<role>` or `/persona <role>` when that discipline is needed; the default is `persona-director`.

| Persona | Skill ID | Owns | Responsibility |
| --- | --- | --- | --- |
| Director | `persona-director` | `AGENTS.md`, `README.md`, `CHANGELOG.md`, `docs/**`, `src/main.ts`, `index.html` wiring | Scope, sequence personas, integrate, verify |
| Developer | `persona-developer` | `src/gameplay/**`, `src/systems/**`, `src/render/**` | Input, movement, collision, state, raycasting, performance |
| UI | `persona-ui` | `src/ui/**`, `src/styles/**`, `index.html` visuals | HUD, menus, party panel, accessibility |
| Content | `persona-content` | `src/content/**` | Maps, encounters, lore, items, dialogue |
| Sound | `persona-sound` | `src/audio/**`, `public/audio/**` | Web Audio SFX, ambience, music, mix |
| QA | `persona-qa` | `tests/**`, `e2e/**`, `playwright.config.ts` | Builds, unit tests, Playwright smoke tests, bug reports |
| Tooling | `persona-tooling` | `.devcontainer/**`, `.zed/**`, `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `.opencode/opencode.jsonc` | Reproducible environment and scripts |

## Working rules

1. Start with `@persona-director` for ambiguous or multi-area requests; it chooses the next persona or personas in sequence.
2. While a persona is active, edit only its ownership area. Report anything outside as an integration note for the director.
3. Load technical skills on demand (`game-slice`, `raycaster`, `game-ui-ux`, `web-audio`, `playtest`, `game-feel`, `content-originality`, `adr`, `changelog`); do not inline every skill into every prompt.
4. Prefer new typed modules over growing `src/main.ts`. Define small exported APIs and clear data shapes.
5. Keep the game keyboard-first and performant: stable frame loop, no per-frame allocations where avoidable.
6. Every substantive change should include `npm run build`; QA adds tests when behavior changes.
7. Report back with: persona used, files touched, exported API, integration notes, and risks.
8. Keep the tone dark, restrained, and original. Do not reuse Ishar 2 assets, names, story, or text.
9. Record significant technical choices in `docs/adr/` and user-visible changes in `CHANGELOG.md`.

## Commands

- `/persona <role>` — load one persona skill: `director`, `developer`, `ui`, `content`, `sound`, `qa`, or `tooling`.
- `/team-brief <request>` — director produces a scoped brief and persona sequence.
- `/team-review <scope>` — QA reviews and reports findings.
- `/playtest <focus>` — QA smoke-tests the browser build with Playwright.
- `/adr <decision>` — director drafts an Architecture Decision Record.
- `/changelog <change>` — director updates `CHANGELOG.md`.
