# Arborea team playbook

## Product target

A browser dungeon crawler heavily inspired by *Ishar 2: Messenger of Doom*: first-person grid exploration, party management, real-time combat, map discovery, and a dark day/night atmosphere. All art, text, and audio should be original — we borrow mechanics and mood, not names, story, maps, or assets.

## OpenCode personas

OpenCode uses the built-in `thin-delegator` agent as the default. This agent does not perform work itself; it forwards requests to the appropriate persona skill or sub‑agent and logs the hand‑off in `HANDOFF.md`. Disciplines are lightweight, on‑demand persona skills in `.opencode/skills/persona-*`. Load one with `@persona-<role>` or `/persona <role>` when that discipline is needed; the default is `persona-director`.

**Thin‑delegator pattern** – The default agent simply delegates; it never blocks the primary session. Sub‑agents may be spawned for content, documentation, testing, or any task that benefits from a specialized model. Every delegation is recorded in `HANDOFF.md` for auditability.

| Persona | Skill ID | Owns | Responsibility |
| --- | --- | --- | --- |
| Director | `persona-director` | `AGENTS.md`, `README.md`, `CHANGELOG.md`, `docs/**`, `src/main.ts`, `index.html` wiring | Scope, sequence personas, integrate, verify |
| Developer | `persona-developer` | `src/gameplay/**`, `src/systems/**`, `src/render/**` | Input, movement, collision, state, raycasting, performance |
| UI | `persona-ui` | `src/ui/**`, `src/styles/**`, `index.html` visuals | HUD, menus, party panel, accessibility |
| Content | `persona-content` | `src/content/**` | Maps, encounters, lore, items, dialogue |
| Sound | `persona-sound` | `src/audio/**`, `public/audio/**` | Web Audio SFX, ambience, music, mix |
| QA | `persona-qa` | `tests/**`, `e2e/**`, `playwright.config.ts` | Gherkin stories, BDD steps, unit tests, Playwright checks, bug reports |
| Tooling | `persona-tooling` | `.devcontainer/**`, `.zed/**`, `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `.opencode/opencode.jsonc` | Reproducible environment and scripts |
| Planner | `persona-planner` | `docs/plans/roadmap.md`, stage definitions, milestone criteria, work-tracker-to-stage mapping | Stage-by-stage roadmap planning, visual + technical milestone pairing, release sequencing |

## Working rules

1. Start with `@persona-director` for ambiguous or multi-area requests; it chooses the next persona or personas in sequence.
2. Before starting any work, read `SESSION_START.md` and `docs/work-tracker.md`. Only take items with owner `unclaimed` or `ai`; never touch an item owned by `human` unless the human releases it.
3. While a persona is active, edit only its ownership area. Report anything outside as an integration note for the director.
3. Load technical skills on demand (`game-slice`, `bdd-tdd`, `gherkin-stories`, `raycaster`, `game-ui-ux`, `web-audio`, `playtest`, `game-feel`, `content-originality`, `adr`, `changelog`); do not inline every skill into every prompt.
4. Work test-first and BDD-first: describe player-visible behavior as a Gherkin scenario in `e2e/features/` (or a Vitest unit test for pure logic), watch it fail, then implement until it passes. Load `bdd-tdd` and `gherkin-stories` before starting.
5. Prefer new typed modules over growing `src/main.ts`. Define small exported APIs and clear data shapes.
6. Keep the game keyboard-first and performant: stable frame loop, no per-frame allocations where avoidable.
7. Every substantive change should include `npm test`, `npm run test:bdd`, and `npm run build`; never weaken a scenario to make it pass.
8. Report back with: persona used, files touched, exported API, integration notes, and risks.
9. Keep the tone dark, restrained, and original. Do not reuse Ishar 2 assets, names, story, or text.
10. Record significant technical choices in `docs/adr/` and user-visible changes in `CHANGELOG.md`.
11. Commit in logical work clusters per `docs/commit-protocol.md`: one intent per commit, Conventional Commit messages, verification gate before each commit, never a red tree.
12. Keep sessions light: maintain a rolling `HANDOFF.md` per the `session-handoff` skill; suggest `/new` or compaction at cluster boundaries and task switches; new sessions read `HANDOFF.md` first and reconcile it against git.
13. Sub-agent triage: use the `work-triage` skill to score work units on spec clarity, judgment load, risk area, and independence; route Tier 2 units (clear brief, mechanical, low-risk, independent) to the path-scoped sub-agents `lore-writer` and `docs-worker` on `nemotron-3.5-bolt-e4b`; all code, design, BDD, integration, and commits remain Tier 1 in the primary session. Children never commit or push; the director reviews diffs, runs gates, and commits per the commit protocol.
14. VS Code CLI: opening individual files with `code <file>` or `code -r <file>` is fine. Never pass folder/directory paths to the `code` CLI (e.g. `code art/generated`) — that can replace the user's current workspace window. Report directory paths in chat instead.

## Commands

- `/persona <role>` — load one persona skill: `director`, `developer`, `ui`, `content`, `sound`, `qa`, or `tooling`.
- `/team-brief <request>` — director produces a scoped brief and persona sequence.
- `/team-review <scope>` — QA reviews and reports findings.
- `/playtest <focus>` — QA smoke-tests the browser build with Playwright.
- `/adr <decision>` — director drafts an Architecture Decision Record.
- `/changelog <change>` — director updates `CHANGELOG.md`.
- `/handoff` — write or update `HANDOFF.md` and suggest clearing (`/new`) or compacting the session.
- `/work` — list or claim work items from `docs/work-tracker.md` (see `scripts/work.sh`).
- `/menu` — present the numbered instruction menu to the human (see `scripts/menu.sh`).
- `/asset-gen <slug>` — request the human to run AI portrait generation on their host (see `scripts/request-asset-gen.sh`).
- `/search <query>` — search the web using lynx + DuckDuckGo (see `scripts/web-search.sh`).
- `/planner` — adopt the Planner persona to design stage-by-stage roadmaps (see `.opencode/skills/persona-planner/SKILL.md`).

## Human → AI menu (inside OpenCode chat)

When the human needs to give instructions, the AI presents `scripts/menu.sh show`
as a numbered list (1–11). The human replies with a number. The AI then
interprets the choice via `scripts/menu.sh handle <n>` and acts accordingly.

**Asset generation:** The AI cannot run the GPU image generator. When a portrait
is needed, the AI presents `scripts/request-asset-gen.sh <slug>` output in chat.
The human runs the printed command on their host, then tells the AI to commit
the result and update the work tracker.

