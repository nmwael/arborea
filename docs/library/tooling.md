# Tooling best practices — Arborea

Date: 2026-12-24

Status: drafted

Advice for the build engineer / tooling persona. Covers devcontainer, Vite, Vitest, TypeScript, scripts, NIM health, gate output, HANDOFF upkeep, and agent configuration. Owns `.devcontainer/**`, `.zed/**`, `.opencode/**`, `scripts/**`, package/ts/vite/vitest config, `.gitignore`.

This is advice only — not an architectural decision. It captures the conventions the tooling persona is expected to follow when touching build tooling, scripts, agent config, and reproducible environments. Significant changes that cross into code or change an ADR go through `scripts/gate.sh` before commit.

## TL;DR

| Rule | Detail |
|---|---|
| Scripts are the source of truth | `package.json` scripts (`dev`, `build`, `preview`, `test`, `test:bdd`, `gate`, `nim`, `snap`) are the single source of truth for dev/build/test commands; scripts/ holds the operational tooling they delegate to. |
| Reproducible devcontainer | Zed-compatible devcontainer with Node 22, Playwright/Chromium, pinned OpenCode CLI `@opencode/cli` 2.6.6; runs as `root` on Windows bind mounts (ADR 0004). |
| Gate green before commit | `scripts/gate.sh` runs `npm test`, `npm run test:bdd`, `npm run build`, prints compact one-line results and the log path; never commit on a red tree. |
| Type-checked build | `build` runs `tsc --noEmit && vite build`; type errors block the build. |
| Two test layers | `test` runs `vitest run` (happy-dom, discrete logic); `test:bdd` runs `bddgen && playwright test` (real-time/canvas/audio layer). |
| NIM health gate | Run `node scripts/nim-models.mjs --check` before delegating to Tier 2 agents; fallbacks lore-writer→content, docs-worker→integrator; no retry on Jammed endpoints. |
| Web-search externally | `scripts/web-search.sh` (lynx + DuckDuckGo) for facts outside the repo; AGENTS.md rule 4. |
| HANDOFF upkeep | Update `HANDOFF.md` after each post-commit cluster; suggest `/new` at cluster boundaries. |
| Permissions are hard limits | Path-scoped personas own defined path sets (AGENTS.md); a permission denial means the unit was mis-routed — split it, never widen. |

## Scripts

| Script | Purpose |
|---|---|
| `dev` | Starts the Vite dev server (`vite --host 0.0.0.0`) for browser iteration on the Canvas 2D raycaster client. |
| `build` | Runs `tsc --noEmit && vite build`. TypeScript type-checking blocks the build; Vite then bundles the production output. |
| `preview` | Serves the built production output (`vite preview --host 0.0.0.0`) for local sign-off after a build. |
| `test` | Runs `vitest run` — the Vitest unit layer on happy-dom (ADR 0018) covering discrete logic (movement, collision, combat, pack, audio lock/mute, HUD snapshot). |
| `test:watch` | Runs `vitest` in watch mode for iterative unit-test development. |
| `test:bdd` | Runs `bddgen && playwright test` — Playwright-BDD scenarios (real-time enemy ticks, canvas/resize, `/dev/audio.html`). |
| `gate` | Runs `scripts/gate.sh` — the full verification gate (`npm test`, `npm run test:bdd`, `npm run build`) with compact output; stops at first failure unless `--all`. |
| `nim` | Runs `node scripts/nim-models.mjs` — live NVIDIA NIM endpoint health from nimstats.aathil.com plus model suggestions per task profile. |
| `snap` | Runs `node scripts/snap.mjs` — captures screenshots of the running game (game/map/pack views) for `/feedback` before/after visual sign-off; starts its own Vite dev server unless `--url` is given. |
| `web-search.sh` | `scripts/web-search.sh <query>` — lynx + DuckDuckGo HTML search without a paid API; prints top results with links. `--read <url>` reads one page as text (first 150 lines, http/https only). |
| `nim-models.mjs` | `scripts/nim-models.mjs` — reads the nimstats.aathil.com fleet table (Markdown view, no auth), joins with `opencode models`, ranks usable models per task profile (orchestrator/code/batch/fast), checks the pins in `.opencode/agents/*.md`. Flags: `--check` (exit 1 if a pin is not Healthy), `--agent`, `--profile`, `--json`, `--refresh`. Caches per the site's guidance (~10 min probe interval); falls back to stale cache and reports when unreachable. |
| `snap.mjs` | `scripts/snap.mjs` — boots the game the same way BDD steps do (open `/`, wait for `window.__arborea` and sprite atlas), optionally opens an overlay, saves PNGs to `${TMPDIR:-/tmp}/arborea-snap/` unless `--out`. Views: `game`, `map`, `pack`, `all`; `--size`, `--query`, `--label`, `--title`, `--port`, `--url`. |
| `asset-recipes.py` | `scripts/asset-recipes.py` — exact GPU commands for Arborea's game assets (ADR 0015, ADR 0017). `list` shows every job and its `[ok]`/`[REDO]` status; `show <job>` prints the copy-pasteable command for the human's host; `run <job>` runs it now (GPU server must be up); `install <job> --variant N` copies the picked variant to the shipped names `scripts/export-sprites.mjs` reads; `preview <texture>` renders a mixed variant strip. Jobs are `mob:`, `texture:`, `prop:`, `item:`, `effect:` plus `group:`. Never compose `gpu-api.py` flags by hand — pick a job here. |
| `request-asset-gen.sh` | `scripts/request-asset-gen.sh <slug\|job>` — hands a GPU asset job to the human when `$VGI_API_BASE/health` is down from the devcontainer. Companion portraits (`<slug>`, e.g. `brannoc-tull`) go through `.devcontainer/arborea-portrait.py`; game assets (`mob:wretch`, `texture:wall`, `group:mobs`, …) print `asset-recipes.py show` output for the human to run on their host. Logs portrait requests to `HANDOFF.md`. |

## Devcontainer

| Rule | Detail |
|---|---|
| Reproducible | Zed-compatible devcontainer based on `mcr.microsoft.com/devcontainers/typescript-node:1-22-bookworm` (Node 22). Runs as `root` because Windows bind mounts rejected `chmod`/`mkdir` for the `node` user and a named `node_modules` volume failed with root-owned volume contents (ADR 0004). Installs OpenCode via the `ghcr.io/devcontainers-extra/features/npm-package` feature pinned to `@opencode/cli` 2.6.6, so the OpenCode version is reproducible across machines. Exposes Vite port 5173 through both `forwardPorts` and `appPort`. |
| Forwarded secrets only | Forwards only `OPENCODE_API_KEY` and `NVIDIA_API_KEY` from the host — for OpenCode Console/Go and NVIDIA NIM respectively. No other host secrets enter the container. |
| Zed tasks | Project tasks for `dev server`, `build`, `test`, and `test watch`, so the same commands run inside and outside the container with identical flags. |
| Validation | Re-test `docker build` and `npm install && npm run build` after any devcontainer or version-pin change (ADR 0004 validation). |
| Why root | The non-root `node` user failed with `EPERM`/`EACCES` on Windows mounts; a named `node_modules` volume still failed with root-owned volume contents. Running as root is the accepted trade-off (less minimal, but reliable) and is documented in ADR 0004's consequences. |

## Vite

| Rule | Detail |
|---|---|
| Build command | `build` runs `tsc --noEmit && vite build`; `preview` serves the built output (`vite preview --host 0.0.0.0`). TypeScript type errors block Vite from ever producing output. |
| Dev server | `dev` runs `vite --host 0.0.0.0` for browser iteration. `snap.mjs` starts its own Vite dev server on a configurable port unless `--url` points at an already-running instance. |
| Canvas stack | First-person grid dungeon raycaster on Canvas 2D (`src/render/**`); Vite bundles the client and serves `index.html`. |
| Config ownership | Vite config (`vite.config.ts`) is tooling-owned; the tooling persona may edit it, no other persona touches build-time config without going through `tooling`. |

## Vitest

| Rule | Detail |
|---|---|
| Test command | `test` runs `vitest run`. `test:watch` runs `vitest` in watch mode. |
| happy-dom | Vitest runs with happy-dom for the unit layer (ADR 0018) — no browser, no dev server, fast and deterministic for discrete logic. |
| Discrete logic | Movement, turning, collision, attack, pack, audio lock/mute, HUD snapshot, and title logic go in `tests/` as Vitest scenarios. Real-time enemy move/damage ticks, canvas pixel/resize assertions, and `/dev/audio.html` stay in Playwright-BDD. |
| Import-safe | `src/main.ts` exports `createGame(container): GameAPI` (start, snapshot, keydown, setElapsed, tick, render, dispose) with nothing auto-running at import, so Vitest can construct and dispose games per test (ADR 0018). |
| Gate | Both layers run through `scripts/gate.sh`; a red tree blocks commits. |

## TypeScript

| Rule | Detail |
|---|---|
| Type-checked build | `tsc --noEmit` is part of `build`; type errors block the build before Vite ever runs. `build` cannot produce output on a type error. |
| Small typed modules | Prefer small typed modules with exported APIs over growing `src/main.ts`. Define clear data shapes; export functions, not side-effect-heavy scripts. |
| No per-frame allocations | Hot paths (raycaster, render, input sampling) avoid `new`, `{}`, `[]`, closures that capture per-frame data, and `Array.from`. Preallocate buffers once at boot and reuse. |
| Config ownership | TypeScript config (`tsconfig.json`) is tooling-owned; only `tooling` edits it. |

## NIM health gate

NVIDIA NIM endpoints used by pinned Tier 2 agents are unstable — a pinned model can be down for hours without anyone noticing (ADR 0016). The tooling persona enforces a health gate before any Tier 2 delegation:

1. **Check before delegating.** Run `node scripts/nim-models.mjs --check` at session start and before routing to `lore-writer` or `docs-worker`. Exit code 1 means a pinned model is not Healthy.
2. **Route around, don't re-pin.** Agents with an unhealthy pinned model are routed to their session-model fallback (`lore-writer` → `content`, `docs-worker` → `integrator`). Models are not auto-repinned from nimstats — config churn and noisy commits as the fleet fluctuates are avoided (ADR 0016).
3. **No retry on Jammed.** Do not retry against a Jammed endpoint; the script reports status from nimstats.aathil.com and falls back to a stale cache when unreachable, saying so explicitly.
4. **Cache behavior.** The fleet table and `opencode models` output are cached per the site's guidance (probes ~every 10 minutes). When nimstats is unreachable the script uses the stale cache and prints a `WARN` line; `--refresh` ignores caches.
5. **Pins.** Model pins live in `.opencode/agents/*.md` frontmatter (`model:`). `nim-models.mjs --check` validates each pin against the fleet and exits 1 if any pin is not Healthy (or not tracked / not NIM where applicable).

## Scripts catalog

Operational scripts are written once, as versioned files, and stored where they belong — `scripts/` for asset/build tooling run from the repository root, `.devcontainer/` for devcontainer/host integration tools (ADR 0015). Inline shell is reserved for genuinely one-off commands. Scripts should be idempotent (skip outputs that already exist), log failures instead of swallowing them, and document usage in a header comment. Discoverable aliases (`npm run <job>`) may wrap them.

| Script | What it does | How it's invoked |
|---|---|---|
| `scripts/gate.sh` | Runs `npm test`, `npm run test:bdd`, `npm run build`; writes full logs to `GATE_LOG_DIR` (default `${TMPDIR:-/tmp}/arborea-gate`); prints one-line `PASS`/`FAIL` per step plus tail of failing log; stops at first failure unless `--all`. | `scripts/gate.sh [unit\|bdd\|build]... [--all]` |
| `scripts/work.sh` | Lists and claims work items from `docs/work-tracker.md`. `list [system]`, `claim <id> <owner>`, `status <id> <status>`. Owners: human/ai/unclaimed; statuses: backlog/planned/in-progress/done/blocked. | `scripts/work.sh list\|claim\|status …` |
| `scripts/nim-models.mjs` | Live NIM health + model suggestions per task profile; pin check for `.opencode/agents/*.md`. | `node scripts/nim-models.mjs [--check\|--agent\|--profile\|--json\|--refresh]` |
| `scripts/web-search.sh` | lynx + DuckDuckGo search for facts outside the repo. | `scripts/web-search.sh <query>\|--read <url>` |
| `scripts/snap.mjs` | Screenshots of the running game for `/feedback` and before/after visual sign-off. | `node scripts/snap.mjs [--view …] [--size …] [--out …]` |
| `scripts/asset-recipes.py` | Exact GPU commands per mob/texture/prop/item/effect job; list/show/run/install/preview. | `python3 scripts/asset-recipes.py list\|show\|run\|install\|preview …` |
| `scripts/request-asset-gen.sh` | Hands a portrait slug or game asset job to the human when the GPU server is down. | `scripts/request-asset-gen.sh <slug\|job\|list>` |
| `scripts/menu.sh` | Canonical numbered human→AI instruction menu (1–12) with `show`/`handle`. | `scripts/menu.sh show\|handle <n>` |

Scripts that are not part of `package.json` (`gate.sh`, `work.sh`, `nim-models.mjs`, `web-search.sh`, `snap.mjs`, `asset-recipes.py`, `request-asset-gen.sh`, `menu.sh`) are operational tooling owned by `tooling`; `package.json` scripts are the single source of truth for dev/build/test commands and may alias them.

## Agent config

| Rule | Detail |
|---|---|
| Path-scoped personas | Each persona subagent owns a defined path set (see `AGENTS.md`); edit permissions are hard limits enforced by OpenCode, not just instructions. The tooling persona owns `.devcontainer/**`, `.zed/**`, `.opencode/**`, `scripts/**`, package/ts/vite/vitest config, `.gitignore`. |
| Default agent | `build` is a thin delegator (ADR 0016): it plans, routes each unit to a path-scoped persona subagent (`qa`, `developer`, `ui`, `content`, `sound`, `tooling`, `integrator`) running on the session model, runs the gate, reviews diffs, and commits. `build` may edit only `HANDOFF.md` and `docs/work-tracker.md`. Children may run tests and builds but no mutating git commands. |
| Load skills on demand | Load `adr`, `changelog`, `persona-planner`, `web-search`, `gpu-inference`, etc. only when relevant — do not inline every skill into every prompt (AGENTS.md rule 4). |
| NIM health gate | Do not delegate to an agent whose pinned model is not Healthy (`scripts/nim-models.mjs --check`); route to its session-model fallback (`lore-writer` → `content`, `docs-worker` → `integrator`). Do not retry against a Jammed endpoint. |
| No per-frame allocations | Applies to tooling-generated code and any scripts touching the render loop; preallocate, reuse, avoid `new` in hot paths. |
| Only `build` commits | `build` commits and pushes per `docs/commit-protocol.md` (Conventional Commits, logical work clusters, gate green before each commit); subagents never commit, push, stage, stash, or switch branches. |
| HANDOFF + tracker | Update `HANDOFF.md` after each post-commit cluster; `docs/work-tracker.md` holds Next session plans and work-item claims. Suggest `/new` at cluster boundaries and task switches (session-handoff skill). |

## Arborea conventions

- `package.json` scripts are the single source of truth for dev/build/test commands; operational scripts in `scripts/` are delegated to by them.
- `scripts/gate.sh` runs the full gate (`npm test`, `npm run test:bdd`, `npm run build`); never commit on a red tree.
- `build` commits and pushes; subagents never commit, push, stage, stash, or switch branches.
- `.opencode/`, `.zed/`, `.devcontainer/` are tooling-owned; do not edit outside `docs/library/` from this persona.
- NIM endpoints are unstable; check health before delegating to Tier 2 agents (`lore-writer`, `docs-worker`).
- A permission denial means the unit was mis-routed: split it, never widen permissions (AGENTS.md rule 1).
- Type-check (`tsc --noEmit`) blocks the build; small typed modules with exported APIs over growing `src/main.ts`; no per-frame allocations in hot paths.
- Original content: no *Ishar 2* names, story, text, maps, or assets — borrow mechanics and mood only (AGENTS.md rule 10).

## Sources

- [Arborea AGENTS.md — team playbook, ownership, scripts](AGENTS.md) (repo-internal)
- [Arborea ADR 0004 — Devcontainer, Zed, OpenCode](docs/adr/0004-devcontainer-zed-opencode.md) (repo-internal)
- [Arborea ADR 0015 — Operational scripts written once](docs/adr/0015-operational-scripts-written-once.md) (repo-internal)
- [Arborea ADR 0016 — Thin-delegator build agent](docs/adr/0016-thin-delegator-build-agent.md) (repo-internal)
- [Arborea ADR 0017 — GPU-generated game assets](docs/adr/0017-gpu-generated-game-assets.md) (repo-internal)
- [Arborea ADR 0018 — Vitest + happy-dom port](docs/adr/0018-vitest-happy-dom-port.md) (repo-internal)
- [Arborea docs/assets/gpu-assets.md — GPU asset contract](docs/assets/gpu-assets.md) (repo-internal; ADR 0017)
- [Arborea docs/commit-protocol.md — Commit Protocol: Logical Work Clusters](docs/commit-protocol.md) (repo-internal)
- [Arborea docs/work-tracker.md — work items, next-session claims](docs/work-tracker.md) (repo-internal)
- [Arborea HANDOFF.md — rolling session handoff](HANDOFF.md) (repo-internal)
- [Arborea scripts/gate.sh — verification gate](scripts/gate.sh) (repo-internal)
- [Arborea scripts/work.sh — list and claim work items](scripts/work.sh) (repo-internal)
- [Arborea scripts/nim-models.mjs — NIM health and model suggestions](scripts/nim-models.mjs) (repo-internal)
- [Arborea scripts/web-search.sh — lynx + DuckDuckGo search](scripts/web-search.sh) (repo-internal)
- [Arborea scripts/snap.mjs — game screenshots for feedback](scripts/snap.mjs) (repo-internal)
- [Arborea scripts/asset-recipes.py — GPU asset job commands](scripts/asset-recipes.py) (repo-internal)
- [Arborea scripts/request-asset-gen.sh — hand GPU job to human](scripts/request-asset-gen.sh) (repo-internal)
- [Arborea scripts/menu.sh — human→AI numbered menu](scripts/menu.sh) (repo-internal)
- [Arborea package.json — dev/build/test scripts](package.json) (repo-internal)
