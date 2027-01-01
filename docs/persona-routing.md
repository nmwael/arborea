# Arborea Persona Routing Document

## Quick-Reference Summary Table

| Persona | Paths (exact globs) | Tier | Primary Skills |
| --- | --- | --- | --- |
| **build** | `HANDOFF.md`, `docs/work-tracker.md` | 0 (orchestrator) | Session-model inheritance, gate, commit, nim-models.mjs |
| **integrator** | `src/main.ts`, `README.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/**` (not `docs/lore/`) | 1 (session model) | `persona-director`, `persona-planner`, `adr`, `changelog`, `web-search` |
| **developer** | `src/gameplay/**`, `src/systems/**`, `src/render/**`, `art/generated/effects/**` | 1 (session model) | `persona-developer`, `bdd-tdd`, `raycaster`, `game-feel`, `web-search`, `gpu-inference`, `gpu-items-fx`, `gpu-textures`, `gpu-sprites` |
| **ui** | `src/ui/**`, `src/styles/`, `index.html`, `art/generated/items/**` | 1 (session model) | `persona-ui`, `bdd-tdd`, `game-ui-ux`, `game-feel`, `web-search`, `gpu-inference`, `gpu-items-fx` |
| **content** | `src/content/**`, `docs/lore/**`, `art/generated/{sprites,textures,portraits}/**` | 1/2 (session model for code, cheap NIM for lore/art) | `persona-content`, `content-originality`, `game-slice`, `web-search`, `gpu-inference`, `gpu-sprites`, `gpu-textures` |
| **sound** | `src/audio/**`, `public/audio/`, `dev/audio.*` | 1 (session model) | `persona-sound`, `web-audio`, `game-feel`, `web-search`, `gpu-inference` |
| **qa** | `tests/**`, `e2e/**`, `playwright.config.ts` | 1 (session model) | `persona-qa`, `gherkin-stories`, `bdd-tdd`, `playtest`, `web-search` |
| **tooling** | `.devcontainer/**`, `.zed/**`, `.opencode/**`, `scripts/**`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore` | 1 (session model) | `persona-tooling`, `adr` (draft only), `web-search`, `gpu-sprites` (recipe changes) |
| **lore-writer** | `docs/lore/**`, `src/content/**` | 2 (cheap pinned NIM) | `persona-content` (with `content-originality`), batch lore generation |
| **docs-worker** | `docs/research/**`, `docs/assets/**`, `docs/plans/**` | 2 (cheap pinned NIM) | Mechanical docs chores: cross-links, registries, reformatting |
| **explore** | read-only (no edit paths) | 3 (read-only) | Locate files, APIs, `file:line` pointers |

---

## Build-Only Responsibilities

The `build` agent (orchestrator) owns only the following and must **never** edit anything else:

- `HANDOFF.md` — rolling session state; post-commit hook keeps a bounded "Recent commits" block
- `docs/work-tracker.md` — work tracker; human edits between sessions; agents read it first
- Routing units to the correct persona subagent via the `task` tool
- Running the verification gate: `scripts/gate.sh` (compacts output, prints log path)
- Committing and pushing per `docs/commit-protocol.md`: one intent per commit, Conventional Commit messages, gate before each commit
- Checking model health: `node scripts/nim-models.mjs --check` at session start; `--apply` to re-pin unhealthy models
- Never bypass path-scoped permissions; a denial means the unit was mis-routed — split and re-delegate

If a child agent fails (timeout/429/5xx/empty response), build:
1. Runs `node scripts/nim-models.mjs --down <agent>` to quarantine the model
2. Re-runs `--apply` to re-pin
3. For 429: sleeps 60s, then re-delegates once

Build delegates to subagents all implementation work: code, docs, assets, tests, and GPU generation. It never writes game code, assets, or docs itself (except `HANDOFF.md` and `docs/work-tracker.md`).

---

## Permission Boundaries

`build` is **DENIED** (edit `*` denied) on these resource categories. Any request that falls here must be delegated to the owning persona:

| Category | Reasons | Delegated To |
| --- | --- | --- |
| `src/**` (gameplay, systems, render, gameplay) | Core game logic, raycaster, combat, effects | `developer` |
| `src/ui/**`, `src/styles/`, `index.html` | HUD, menus, overlays, accessibility | `ui` |
| `src/content/**`, `docs/lore/**` | Maps, encounters, items, dialogue, lore | `content` / `lore-writer` |
| `art/generated/**` (sprites, textures, portraits) | GPU-generated art assets | `content` / `tooling` via `asset-recipes.py` |
| `src/audio/**`, `public/audio/`, `dev/audio.*` | Web Audio SFX, ambience, music | `sound` |
| `tests/**`, `e2e/**`, `playwright.config.ts` | Unit tests, BDD scenarios, Playwright smoke tests | `qa` |
| `.devcontainer/**`, `.zed/**`, `.opencode/**`, `scripts/**` | Devcontainer, editor, build scripts, CI config | `tooling` |
| `docs/**` (excluding lore) | ADRs, changelog, roadmap, plans | `integrator` |
| `docs/lore/**` | Lore, scenarios, characters | `lore-writer` (Tier 2) / `content` (Tier 1) |
| `HANDOFF.md`, `docs/work-tracker.md` | Session state, work tracker | `build` only |
| Root config files (`package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`) | Build/test tooling | `tooling` |

No persona may widen their edit permissions. If a task falls outside a persona's owned paths, the integrator (or build) must route it to the correct owner or report it as an integration note.

---

## Per-Persona Documentation

### build
- **Role:** Thin delegator and Arborea director. Plans, routes every unit to a path-scoped persona subagent via `task`, runs the gate, and commits. Never edits game code itself.
- **Owned paths:** `HANDOFF.md`, `docs/work-tracker.md`
- **Tier:** 0 (orchestrator) — inherits the session model; no personal NIM pin
- **Model pin / health source:** `scripts/nim-models.mjs --check`; inherits session model; `--apply` re-pins from session state
- **Skills loaded:** `persona-director` (at start); `persona-planner` (on demand); `adr`, `changelog`; `web-search` (research notes, ADR context); `scripts/nim-models.mjs` (check/apply/down/plan); `scripts/gate.sh`; `scripts/work.sh`
- **GPU assets they can generate:** N/A — build delegates all GPU generation
- **Typical commands/scripts:** `scripts/gate.sh`, `node scripts/nim-models.mjs --check`, `node scripts/nim-models.mjs --apply`, `task <persona> <brief>`, `npm run build`, `npm test`, `git status`, `git diff`, `git commit`, `git push`
- **What build should delegate to them vs. handle itself:** Delegates ALL implementation (code, docs, assets, tests, GPU gen). Handles only routing, gating, committing, and NIM model health checks.
- **Fallback routing if pinned model is unhealthy:** N/A — build inherits the session model. If the session model is unhealthy, build reports and waits; it does not fall back to another agent.

---

### integrator
- **Role:** Integration and docs. Wires persona exports into `src/main.ts`, writes ADRs, `CHANGELOG.md`, `README.md`, `AGENTS.md`, roadmap and plans in `docs/` (not lore).
- **Owned paths:** `src/main.ts`, `README.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/**` (not `docs/lore/`)
- **Tier:** 1 (session model)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (from `.opencode/agents/integrator.md`); health checked via `scripts/nim-models.mjs --check`; fallback via `--apply` re-pins to first healthy model in preference list `[LIGHT, Q4, SUPER, NANO]`
- **Skills loaded:** `persona-director` (at start); `persona-planner` (on demand); `adr` (draft text only — integrator files it); `changelog`; `web-search` (research notes, ADR context)
- **GPU assets they can generate:** N/A (coordinates GPU gen but does not generate directly)
- **Typical commands/scripts:** `npm run build`, `scripts/gate.sh`, `/adr <decision>`, `/changelog <change>`, `task developer <brief>`, `task content <brief>`, `npm test`, `git diff`
- **What build should delegate to them:** Wiring exports in `src/main.ts`, updating `CHANGELOG.md`, writing ADRs when needed, roadmap/planning docs, `AGENTS.md` maintenance
- **Fallback routing if pinned model is unhealthy:** `lore-writer` → `content` (if lore paths are touched); otherwise re-pin to next healthy model in preference list

---

### developer
- **Role:** Gameplay and rendering engineer. Implements logic, movement, collision, state, raycasting, and performance inside `src/gameplay`, `src/systems`, `src/render`.
- **Owned paths:** `src/gameplay/**`, `src/systems/**`, `src/render/**`, `art/generated/effects/**`
- **Tier:** 1 (session model)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (from `.opencode/agents/developer.md`); preference list `[Q4, SUPER, LIGHT, NANO]`; health checked via `scripts/nim-models.mjs --check`; `--apply` re-pins
- **Skills loaded:** `persona-developer` (at start); `bdd-tdd`; `raycaster` (on demand); `game-feel` (on demand); `web-search` (Canvas and algorithm facts); `gpu-inference` (then `gpu-items-fx` for combat effects via `asset-recipes.py run effect:<name>`); `gpu-textures` / `gpu-sprites` when renderer consumes variant sets or billboards
- **GPU assets they can generate:** Via `gpu-sprites`, `gpu-textures`, `gpu-items-fx` — generate mob sprites, wall/floor textures, combat effects using `python3 scripts/asset-recipes.py run <job>` and install picks
- **Typical commands/scripts:** `npm run build`, `scripts/gate.sh`, `task qa <brief>`, `task integrator <brief>`, `python3 scripts/asset-recipes.py run effect:<name>`, `python3 scripts/asset-recipes.py install mob:<name> --variant N`, `npm run sprites:export`
- **What build should delegate to them:** Core game logic, movement, collision, state, raycasting, performance, effects, renderer wiring
- **Fallback routing if pinned model is unhealthy:** No explicit fallback in config; would re-pin to next healthy model in `[Q4, SUPER, LIGHT, NANO]` via `--apply`

---

### ui
- **Role:** UI/UX engineer. Builds HUD, menus, party panel, overlays, styles, and accessibility inside `src/ui`, `src/styles`, `index.html`.
- **Owned paths:** `src/ui/**`, `src/styles/`, `index.html`, `art/generated/items/**`
- **Tier:** 1 (session model)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (from `.opencode/agents/ui.md`); preference list `[Q4, SUPER, LIGHT, NANO]`; health checked via `scripts/nim-models.mjs --check`; `--apply` re-pins
- **Skills loaded:** `persona-ui` (at start); `bdd-tdd`; `game-ui-ux` (on demand); `game-feel` (on demand); `web-search` (accessibility and CSS facts); `gpu-inference` (then `gpu-items-fx` for pack, equipment and spell icons — generate with `scripts/asset-recipes.py run item:<name>`, install the pick, wire it into the UI)
- **GPU assets they can generate:** Via `gpu-items-fx` — generate item icons and equipment icons using `asset-recipes.py`
- **Typical commands/scripts:** `npm run build`, `scripts/gate.sh`, `task developer <brief>`, `task content <brief>`, `python3 scripts/asset-recipes.py run item:<name>`, `npm run sprites:export`
- **What build should delegate to them:** HUD, menus, party panel, accessibility, item icons, overlay styling
- **Fallback routing if pinned model is unhealthy:** Re-pin to next healthy model in `[Q4, SUPER, LIGHT, NANO]` via `--apply`

---

### content
- **Role:** Level and narrative designer for judgment-heavy content: maps, encounters, items, dialogue, lore in `src/content` and `docs/lore`. Use `lore-writer` instead for brief-driven batches.
- **Owned paths:** `src/content/**`, `docs/lore/**`, `art/generated/{sprites,textures,portraits}/**`
- **Tier:** 1/2 (session model for code paths, cheap NIM for lore/art GPU assets)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b` (from `.opencode/agents/content.md`); not in `PREFERENCES` dict but pinned directly; health checked via `scripts/nim-models.mjs --check`; `--apply` re-pins to first healthy model in `[LIGHT, Q4, SUPER, NANO]` (from lore-writer preferences, as content is lore-adjacent)
- **Skills loaded:** `persona-content` (at start); `content-originality`; `game-slice` (on demand); `web-search` (real-world facts for lore; never to copy another game); `gpu-inference` (router); then `gpu-sprites` (mobs, creatures, props), `gpu-textures` (tiles, water, sky, outdoor faces, variant sets)
- **GPU assets they can generate:** Via `gpu-sprites`, `gpu-textures` — generate mob sprites, wall/floor/ground textures, outdoor kit using `python3 scripts/asset-recipes.py run <job>`; load `gpu-inference` first, then the matching skill
- **Typical commands/scripts:** `npm run build`, `scripts/gate.sh`, `python3 scripts/asset-recipes.py run <job>` (list, install), `npm run sprites:export`, `task developer <brief>`, `task integrator <brief>`, `task lore-writer <brief>` for brief-driven batches
- **What build should delegate to them:** Maps, encounters, items, dialogue, lore, GPU sprite/texture/portrait generation, island JSON data, island loading & transitions
- **Fallback routing if pinned model is unhealthy:** If Tier 2 lore task: `lore-writer` takes over `docs/lore/**` and `src/content/**` lore batches. If Tier 1 code task: re-pin to next healthy model

---

### sound
- **Role:** Sound designer. Procedural Web Audio SFX, ambience, music, mix inside `src/audio` and `public/audio`.
- **Owned paths:** `src/audio/**`, `public/audio/`, `dev/audio.*`
- **Tier:** 1 (session model)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (from `.opencode/agents/sound.md`); preference list `[LIGHT, Q4, NANO, SUPER]`; health checked via `scripts/nim-models.mjs --check`; `--apply` re-pins
- **Skills loaded:** `persona-sound` (at start); `web-audio`; `game-feel` (on demand); `web-search` (Web Audio techniques); `gpu-inference` (for generated music, ambience or SFX)
- **GPU assets they can generate:** N/A — generates procedural Web Audio, not GPU assets
- **Typical commands/scripts:** `npm run build`, `scripts/gate.sh`, `task developer <brief>`, `task integrator <brief>`, `npm test`, `node scripts/snap.mjs` (for sign-off: visual items)
- **What build should delegate to them:** Web Audio SFX, ambience, music, mix, gesture-gated unlock, mute controls
- **Fallback routing if pinned model is unhealthy:** Re-pin to next healthy model in `[LIGHT, Q4, NANO, SUPER]` via `--apply`

---

### qa
- **Role:** QA engineer. Writes failing Gherkin scenarios, step definitions, and Vitest tests first; verifies changes and reports findings by severity. Owns tests, e2e, playwright.config.ts.
- **Owned paths:** `tests/**`, `e2e/**`, `playwright.config.ts`
- **Tier:** 1 (session model)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (from `.opencode/agents/qa.md`); preference list `[Q4, SUPER, LIGHT, NANO]`; health checked via `scripts/nim-models.mjs --check`; `--apply` re-pins
- **Skills loaded:** `persona-qa` (at start); `gherkin-stories`; `bdd-tdd`; `playtest` (on demand); `web-search` (test-tool and browser behaviour)
- **GPU assets they can generate:** N/A
- **Typical commands/scripts:** `npm run build`, `scripts/gate.sh`, `npm test`, `npm run test:bdd`, `playwright test`, `task developer <brief>`, `task integrator <brief>`
- **What build should delegate to them:** Gherkin scenarios, BDD steps, unit tests, Playwright smoke tests, console checks, severity-ordered bug reports
- **Fallback routing if pinned model is unhealthy:** Re-pin to next healthy model in `[Q4, SUPER, LIGHT, NANO]` via `--apply`

---

### tooling
- **Role:** Build engineer. Devcontainer, Zed, scripts, package/TypeScript/Vite/Vitest config, .gitignore, and OpenCode agent config.
- **Owned paths:** `.devcontainer/**`, `.zed/**`, `.opencode/**`, `scripts/**`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`
- **Tier:** 1 (session model)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (from `.opencode/agents/tooling.md`); preference list `[LIGHT, Q4, NANO, SUPER]`; health checked via `scripts/nim-models.mjs --check`; `--apply` re-pins
- **Skills loaded:** `persona-tooling` (at start); `adr` (draft text only — integrator files it); `web-search` (tool versions, error messages); `gpu-sprites` (when changing `scripts/export-sprites.mjs` or `scripts/asset-recipes.py` — the recipe table is the single source of asset commands)
- **GPU assets they can generate:** Via `gpu-sprites` — changes to sprite export scripts and asset recipe table
- **Typical commands/scripts:** `npm run build`, `scripts/gate.sh`, `scripts/pre-commit.sh`, `scripts/work.sh claim <id> human|ai`, `node scripts/nim-models.mjs --check`, `node scripts/nim-models.mjs --apply`, `task <persona> <brief>`, `git commit`, `git push`
- **What build should delegate to them:** Devcontainer config, editor settings, build/test scripts, CI/container tooling, atlas export, recipe table maintenance
- **Fallback routing if pinned model is unhealthy:** Re-pin to next healthy model in `[LIGHT, Q4, NANO, SUPER]` via `--apply`

---

### lore-writer
- **Role:** Writes original lore, scenario, and companion content from a fixed brief, scoped to `docs/lore` and `src/content`. Run only via the work-triage skill.
- **Owned paths:** `docs/lore/**`, `src/content/**`
- **Tier:** 2 (cheap pinned NIM)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (from `.opencode/agents/lore-writer.md`); preference list `[LIGHT, Q4, SUPER, NANO]`; health checked via `scripts/nim-models.mjs --check`; `--apply` re-pins; noted as a Tier 2 agent running on a cheap pinned NIM model
- **Skills loaded:** `persona-content` (with `content-originality`); `content-originality` (must load before writing); `bdd-tdd` (not typically; for testing lore-informed behavior); `web-search` (research notes, ADR context) — loaded on demand
- **GPU assets they can generate:** N/A — lore-only; does not generate GPU assets directly
- **Typical commands/scripts:** `scripts/work.sh claim <id> ai`, `npm run build`, `task content <brief>` for non-lore content; `scripts/agent-run.sh lore-writer <brief> --dir <worktree> --runtime ai` (unattended, fails over between healthy NIM models); `scripts/gate.sh`
- **What build should delegate to them:** Brief-driven lore batches, scenario write-ups, companion content from fixed templates
- **Fallback routing if pinned model is unhealthy:** **Critical: `lore-writer` → `content`** (if lore-writer's model is unhealthy, content can cover `docs/lore/**` and `src/content/**` lore work; alternatively, route to integrator for doc-side mechanical changes via `docs-worker`). Per rule 15 of AGENTS.md: "Do not delegate to an agent whose pinned model is not Healthy; route to its session-model fallback (`lore-writer` → `content`, `docs-worker` → `integrator`)."

---

### docs-worker
- **Role:** Performs mechanical docs chores (cross-links, registries, research-note formatting) scoped to `docs/research`, `docs/assets`, and `docs/plans`.
- **Owned paths:** `docs/research/**`, `docs/assets/**`, `docs/plans/**`
- **Tier:** 2 (cheap pinned NIM)
- **Model pin / health source:** `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (from `.opencode/agents/docs-worker.md`); preference list `[LIGHT, Q4, SUPER, NANO]`; health checked via `scripts/nim-models.mjs --check`; `--apply` re-pins; noted as a Tier 2 agent running on a cheap pinned NIM model
- **Skills loaded:** None hard-coded; loads `persona-tooling` on demand; uses `adr`, `changelog` for text shaping; `web-search` for linking research notes
- **GPU assets they can generate:** N/A — mechanical docs only
- **Typical commands/scripts:** `scripts/work.sh claim <id> ai`, `npm run build`, `task integrator <brief>` for wiring; does NOT run shell commands, does NOT commit, does NOT push
- **What build should delegate to them:** Cross-linking docs, updating registries and indexes, normalizing table and heading shapes, reformatting research notes to match existing examples, adding links to new files
- **Fallback routing if pinned model is unhealthy:** **Critical: `docs-worker` → `integrator`** (per rule 15 of AGENTS.md: "route to its session-model fallback (`lore-writer` → `content`, `docs-worker` → `integrator`)"). If the docs-worker's model is unhealthy, integrator handles the mechanical docs chores directly.

---

### explore
- **Role:** Read-only locate. Locates files, APIs, and `file:line` pointers; does not read full source files.
- **Owned paths:** read-only (no edit paths)
- **Tier:** 3 (read-only)
- **Model pin / health source:** Inherits the session model; no personal NIM pin
- **Skills loaded:** `persona-director` (for locate tasks); `web-search` (for API facts outside repo)
- **GPU assets they can generate:** N/A
- **Typical commands/scripts:** `task <persona> <brief>` with explore intent; `scripts/agent-run.sh explore <brief> --dir <worktree>`; `git ls-files`, `git grep`, `grep` for symbol lookup
- **What build should delegate to them:** Locate files, APIs, `file:line` pointers; find where a symbol is defined; discover code structure
- **Fallback routing if pinned model is unhealthy:** N/A — inherits session model; if unhealthy, build reports and waits

---

## Model Preference Summary (from `scripts/nim-models.mjs`)

| Agent | Preference List (order) | Current Pin |
| --- | --- | --- |
| developer | `[Q4, SUPER, LIGHT, NANO]` | `LIGHT` (`nemotron-3.5-lightning-30b-a3b`) |
| ui | `[Q4, SUPER, LIGHT, NANO]` | `LIGHT` |
| qa | `[Q4, SUPER, LIGHT, NANO]` | `LIGHT` |
| tooling | `[LIGHT, Q4, NANO, SUPER]` | `LIGHT` |
| sound | `[LIGHT, Q4, NANO, SUPER]` | `LIGHT` |
| lore-writer | `[LIGHT, Q4, SUPER, NANO]` | `LIGHT` |
| docs-worker | `[LIGHT, Q4, SUPER, NANO]` | `LIGHT` |
| build | inherits session model | session model |
| content | pinned `SUPER` (`nemotron-3.5-super-vl-120b-a12b`) in `.md` file | `SUPER` |

**Fallback routing rules (from AGENTS.md rule 15):**
- `lore-writer` → `content` (if lore-writer's pinned model is not Healthy)
- `docs-worker` → `integrator` (if docs-worker's pinned model is not Healthy)
- Do not delegate to an agent whose pinned model is not Healthy
- Session-model agents (Tier 1) re-pin via `--apply` to the first healthy model in their preference list