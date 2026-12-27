# Arborea team playbook

## Product target

A browser dungeon crawler heavily inspired by _Ishar 2: Messenger of Doom_: first-person grid exploration, party management, real-time combat, map discovery, and a dark day/night atmosphere. All art, text, and audio should be original — we borrow mechanics and mood, not names, story, maps, or assets.

## OpenCode agents and personas

The default agent is **`build`, a thin delegator** (`.opencode/agents/build.md`, ADR 0016). It plans, routes each unit to the subagent that owns the paths, runs the gate, reviews diffs, and commits. It may edit only `HANDOFF.md` and `docs/work-tracker.md`; permissions enforce this. Each persona is a **path-scoped subagent** that loads its `persona-*` skill; edit permissions are hard limits, and children cannot commit, push, or spawn agents.

| Persona     | Subagent          | Skill                                 | Owns (edit permission)                                                                                   | Responsibility                                                                                     |
| ----------- | ----------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Director    | `build` (primary) | `persona-director`                    | `HANDOFF.md`, `docs/work-tracker.md`                                                                     | Scope, route, gate, review, commit                                                                 |
| Integrator  | `integrator`      | `persona-director`, `persona-planner` | `src/main.ts`, `README.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/**` except lore                           | Wiring, ADRs, changelog, roadmap                                                                   |
| Developer   | `developer`       | `persona-developer`                   | `src/gameplay/**`, `src/systems/**`, `src/render/**`, `art/generated/effects/**`                         | Input, movement, collision, state, raycasting, performance                                         |
| UI          | `ui`              | `persona-ui`                          | `src/ui/**`, `src/styles/**`, `index.html`, `art/generated/items/**`                                     | HUD, menus, party panel, accessibility                                                             |
| Content     | `content`         | `persona-content`                     | `src/content/**`, `docs/lore/**`, `art/generated/{sprites,textures,portraits}/**`                        | Maps, encounters, lore, items, dialogue; GPU mobs, props, textures (`gpu-sprites`, `gpu-textures`) |
| Sound       | `sound`           | `persona-sound`                       | `src/audio/**`, `public/audio/**`, `dev/audio.*`                                                                      | Web Audio SFX, ambience, music, mix                                                                |
| QA          | `qa`              | `persona-qa`                          | `tests/**`, `e2e/**`, `playwright.config.ts`                                                             | Gherkin stories, BDD steps, unit tests, Playwright checks, bug reports                             |
| Tooling     | `tooling`         | `persona-tooling`                     | `.devcontainer/**`, `.zed/**`, `.opencode/**`, `scripts/**`, package/ts/vite/vitest config, `.gitignore` | Reproducible environment, scripts, agent config                                                    |
| Tier 2 lore | `lore-writer`     | `persona-content`                     | `docs/lore/**`, `src/content/**`                                                                         | Brief-driven lore batches (cheap pinned NIM model)                                                 |
| Tier 2 docs | `docs-worker`     | —                                     | `docs/research/**`, `docs/assets/**`, `docs/plans/**`                                                    | Mechanical docs chores (cheap pinned NIM model)                                                    |

## Working rules

1. `build` handles every request: it decomposes into cluster-sized units and routes each to its owner subagent with a self-contained BRIEF. A permission denial means the unit was mis-routed; split it, never widen permissions.
2. Before starting any work, read `HANDOFF.md` and `docs/work-tracker.md` (its "Next session" section holds the human's plans), and run `node scripts/nim-models.mjs --check`. Only take items with owner `unclaimed` or `ai`; never touch an item owned by `human` unless the human releases it.
3. A subagent edits only its ownership area and reports anything outside as an integration note.
4. Load technical skills on demand (`web-search` for any fact outside the repo, run through `scripts/web-search.sh`; `gpu-inference` then `gpu-sprites`, `gpu-textures` or `gpu-items-fx` for any GPU art; `game-slice`, `bdd-tdd`, `gherkin-stories`, `raycaster`, `game-ui-ux`, `web-audio`, `playtest`, `game-feel`, `content-originality`, `adr`, `changelog`); do not inline every skill into every prompt.
5. Work test-first and BDD-first: `qa` describes player-visible behavior as a Gherkin scenario in `e2e/features/` (or a Vitest unit test for pure logic) and watches it fail; owners implement until it passes.
6. Prefer new typed modules over growing `src/main.ts`. Define small exported APIs and clear data shapes.
7. Keep the game keyboard-first and performant: stable frame loop, no per-frame allocations where avoidable.
8. Every substantive change passes `scripts/gate.sh` (`npm test`, `npm run test:bdd`, `npm run build`, compact output); never weaken a scenario to make it pass.
9. Report back with: agents used, files touched, exported API, integration notes, and risks.
10. Keep the tone dark, restrained, and original. Do not reuse Ishar 2 assets, names, story, or text. This rule only applies to copyrighted things not folklore or lore in general.
11. Saltwatch is the reference island (ADR 0021): other islands are held to its visual and renderer bar, and texture settings ship only after an in-game A/B (`gpu-textures` skill). Record significant technical choices in `docs/adr/` and user-visible changes in `CHANGELOG.md` (via `integrator`).
12. Commit in logical work clusters per `docs/commit-protocol.md`: one intent per commit, Conventional Commit messages, gate before each commit, never a red tree. Only `build` commits and pushes.
13. Keep sessions light: maintain a rolling `HANDOFF.md` per the `session-handoff` skill (the post-commit hook keeps only a bounded "Recent commits" block in it); suggest `/new` at cluster boundaries and task switches.
14. Triage with `work-triage`: Tier 1 persona subagents on the session model for code, design, BDD, and integration; Tier 2 `lore-writer`/`docs-worker` on a cheap pinned NIM model only for clear, mechanical, low-risk, independent units; Tier 3 `explore` for read-only sweeps.
15. NIM endpoints are unstable. Do not delegate to an agent whose pinned model is not Healthy (`scripts/nim-models.mjs`); route to its session-model fallback (`lore-writer` → `content`, `docs-worker` → `integrator`). Do not retry against a Jammed endpoint.
16. VS Code CLI: opening individual files with `code <file>` or `code -r <file>` is fine. Never pass folder/directory paths to the `code` CLI (e.g. `code art/generated`) — that can replace the user's current workspace window. Report directory paths in chat instead.
17. Scheduling (OpenCode 2.4+ automations) exists only if the tool is registered in the session; use it only when it is in your tool list, and never retry after "No tool named ...". Subagent calls are synchronous (read the report); long commands run in the foreground or write a log that is checked in the same turn. If work is unfinished, say what is running and how to check it.
18. Loop guard (measured: sessions of 600 to 1,300 tool calls with no file changed, one running the same `git diff --stat` 96 times). Stop and report to the human when the same shell command has run three times in a row without any file changing in between, or when 40 tool calls pass without a file change. Never poll with repeated `sleep` + `ps`/`pgrep`: run the command in the foreground with a timeout, or in the background and read its log once when it is done.
19. Failed edits: after "Could not find oldString", re-read the region of the file before retrying, and use an anchor of at least three unique lines. Never retry the same `oldString`. A path-permission denial means the work belongs to another persona: hand it over, do not try another tool on the same path.
20. One gate at a time: run `scripts/gate.sh` (it takes a lock and queues behind a running gate); never start `npm run test:bdd`, `playwright test` or a second gate yourself while one is running. Check with `/audit --section overlap`.

20. Mob sprites are one creature per install: idle, attack and hurt frames come from ONE candidate through `asset-recipes.py install mob:<name> --variant N`. Never write sprite variants into `art/generated/sprites/` directly (the client's `x-0.png`/`x-1.png` collide with the idle frame names and leave attack/hurt frames from an older run: the Wretch shipped as three monsters). After installing, view idle0, idle1, attack1 and hurt0 together and confirm one creature. `tests/spriteConsistency.test.ts` fails the gate on mixed frame sizes or stray `x-0-0.png` files.
21. Launch personas through `scripts/agent-run.sh <agent> <brief|@file> [--dir <worktree>]`: it re-pins every persona to the healthiest NIM model first (`nim-models.mjs --apply`) and, on a 429/timeout/jam, quarantines that model and retries once. Do not call `opencode run --agent` by hand. Every persona has a `model:` pin; `build` is the only one that inherits the session model.
22. For unattended persona runs, prefer `scripts/agent-run.sh <agent> <brief> --dir <worktree> --runtime ai` (the AI SDK runner, ADR 0023, `docs/library/ai-runner.md`): it fails over between healthy NIM models inside the run, ends a spent step budget with a written report, stops a looping model and logs every step as JSONL. Same agent files and permissions as opencode; needs `NVIDIA_API_KEY`. A run that ends `budget` or `stuck` is not finished: read its report and re-brief the remainder, never mark the unit done.
23. `--runtime pi` (Pi coding agent, ADR 0024, `docs/library/pi-runner.md`) is the third option, with the same agent files and permissions enforced by `scripts/pi-runner/gate.mjs`. Prefer `--runtime ai` when the persona needs the typescript MCP tools; Pi's fail-over restarts the run between models rather than continuing the conversation, so brief it for work that can resume from the working tree.
24. `--runtime goose` (Goose CLI, ADR 0025, `docs/library/goose-runner.md`) is the fourth option, with the same agent files and permissions enforced by a guarded MCP tool server (`scripts/goose-runner/tools-mcp.mjs`, shared gate). Same advice as rule 23 on resumable briefs; no typescript MCP.
25. Islands are data (ADR 0026): never name an island in TypeScript outside `src/content/` (and the music registry `src/audio/scores.ts`). Textures, sprite prefix, map and enemies come from `src/content/islands/<id>.json`; `tests/content/islands.test.ts` enforces it.

## Commands

- `/next [guidance]` — autonomously pick the next AI-eligible tracker item and drive it to a reviewed commit.
- `/triage <request>` — split a request into units and run them across the roster.
- `/persona <role> <request>` — route one request to a single persona subagent.
- `/idea <text>` — capture an idea in the tracker's Ideas inbox; nothing is started.
- `/feedback <text>` — shape look-and-feel feedback: screenshot, a few numbered questions, optional variants, then concrete tracker items.
- `/groom [focus]` — turn inbox ideas and stale backlog into ready-to-build tracker items (and plan docs for big ideas).
- `/team-brief <request>` — plan units and agent pipeline without executing.
- `/team-review <scope>` — `qa` reviews and reports findings.
- `/playtest <focus>` — `qa` smoke-tests the browser build with Playwright.
- `/gate [unit|bdd|build]` — run the verification gate with compact output.
- `/audit [--days N] [--section ...] [--session id]` — find loops, tool errors, overlapping gate runs and token burn in recent agent sessions (`scripts/agent-audit.py`, reads opencode's own database).
- `/nim` — live NIM endpoint health and model suggestions per task profile (nimstats.aathil.com).
- `/adr <decision>` — `integrator` drafts an Architecture Decision Record.
- `/changelog <change>` — `integrator` updates `CHANGELOG.md`.
- `/planner <scope>` — `integrator` plans stage-by-stage roadmaps with `persona-planner`.
- `/handoff` — write or update `HANDOFF.md` and suggest clearing (`/new`) or compacting the session.
- `/work` — list or claim work items from `docs/work-tracker.md` (see `scripts/work.sh`).
- `/menu` — present the numbered instruction menu to the human (see `scripts/menu.sh`).
- `/asset-gen <slug|job>` — when the GPU server is down, hand a portrait (`<slug>`) or game asset job (`mob:wretch`, `texture:wall`, `group:mobs`, …) to the human (see `scripts/request-asset-gen.sh`).
- `/search <query>` — search the web using lynx + DuckDuckGo (see `scripts/web-search.sh` and the `web-search` skill, which agents load themselves; `--read <url>` opens a result).

## Human → AI menu (inside OpenCode chat)

When the human needs to give instructions, the AI presents `scripts/menu.sh show`
as a numbered list (1–12). The human replies with a number. The AI then
interprets the choice via `scripts/menu.sh handle <n>` and acts accordingly.

**Asset generation:** GPU generation runs on the human's host (`host.docker.internal:8188`) and is only available while that server is up. Agents check `$VGI_API_BASE/health` once (`gpu-inference` skill): if it is up they generate directly; if not, they present `scripts/request-asset-gen.sh <slug|job>` output in chat and continue other work. Game assets (mobs, props, textures, outdoor kit) are generated with `scripts/asset-recipes.py run <job>`, which holds the exact endpoint and flags per asset; the portrait endpoint is only for companion faces (contract: `docs/assets/gpu-assets.md`, ADR 0017). The human runs the printed command on their host, then tells the AI to commit the result and update the work tracker. The host service (arborea-gpu) has endpoints for portraits, seamless textures (dungeon tiles, and outdoor sky panoramas and forest/cliff faces with `--tiling x`), sprites (cut-out mobs with `--kind figure`, trees/bushes/rocks with `--kind object`), palette extraction, music/ambience and SFX. Never make game sprites or textures with the raw `image` command: SDXL breaks down far below 1024 px. It returns finished retro assets (palette-locked to `art/palette/arborea.gpl`, 8-bit Amiga-style audio) plus a `.recipe.json` that is committed next to each asset. Clients: `.devcontainer/gpu-api.py` and `.devcontainer/arborea-portrait.py`. Masters live at `art/generated/portraits/<slug>.png`, busts at `<slug>.bust.png`, sprites at `art/generated/sprites/`, and textures and audio under `art/generated/`. Only human-approved assets are copied to `public/` (in-game busts at `public/portraits/`).

## Code intelligence

opencode v2.6.6 does not run language servers, so semantic navigation comes from the `typescript` MCP server (`.opencode/opencode.jsonc`): use `typescript_find_references`, `typescript_get_definitions`, `typescript_get_diagnostics` and the `typescript_get_type_*` tools before grepping. Its refactoring tools (rename, delete, move) are denied because they bypass path-scoped edit permissions; make those edits through the owning persona. Run `npm run build` (tsc) for the authoritative typecheck.
