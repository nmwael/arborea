# How it’s made

Arborea is built entirely in the browser, with original art, text, and audio throughout.

## Tech stack

| Layer | Tech |
| --- | --- |
| App framework | Vite + TypeScript (ES modules) |
| Renderer | PixiJS v8 (migrated from Canvas 2D; `preference: canvas` for headless browsers) |
| Audio | Procedural Web Audio engine — five original scores (intro / exploration / combat / death / victory) |
| Unit tests | Vitest + happy-dom |
| E2E / BDD | Playwright-BDD with Gherkin stories |
| Build | `tsc --noEmit && vite build`, served from `/arborea/` |
| Palette | 32-colour Amiga-style palette (`art/palette/arborea.gpl`) |

## Architecture

- **First-person raycaster** (`src/render/raycaster.ts`) — draws wall, floor, and ceiling strips plus a scrolling sky panorama for outdoor areas.
- **Sprite billboards** (`src/render/sprites.ts`) — depth-sorted, z-buffer occluded billboards for creatures and props.
- **Gameplay** (`src/gameplay/`) — grid step movement, entity collision, real-time combat, resonance magic.
- **Islands are data** (`src/content/islands/*.json`) — maps, enemies, sprites, and pickups live in per-island JSON; no island names leak into generic TypeScript.
- **Audio** (`src/audio/`) — gesture-gated Web Audio engine with typed event specs and a master/SFX/ambience/music mix.

## Build & release

1. Code changes land on `main` and must pass the [verification gate](https://github.com/nmwael/arborea/actions) (unit tests + BDD + build + coverage).
2. A release is cut by pushing a tag matching `package.json` (e.g. `v0.1.0-alpha.1`).
3. GitHub Actions builds the game, runs the full gate, and deploys to GitHub Pages at https://nmwael.github.io/arborea/.

## Development process

Arborea is built by a small team of AI agents under a human director:

- **build** — routes work, runs the gate, reviews, commits
- **developer** — input, movement, collision, raycaster, render
- **ui** — HUD, menus, overlays
- **content** — maps, lore, items, dialogue, GPU assets
- **sound** — Web Audio SFX and music
- **qa** — Gherkin stories, BDD, unit tests
- **tooling** — scripts, configs, devcontainer

Work is tracked in `docs/work-tracker.md` and planned with `/groom`, `/next`, `/team-brief`, and `/feedback`. Every commit passes `scripts/gate.sh` before it’s merged.

## Architecture Decision Records

Key decisions are recorded in `docs/adr/`:

- ADR 0001 — Vite + TypeScript + Canvas
- ADR 0002 — First-person grid raycaster
- ADR 0009 — BDD with Gherkin
- ADR 0011 — Procedural Web Audio
- ADR 0012 — Procedural music scores
- ADR 0016 — Thin delegator build agent
- ADR 0017 — GPU-generated game assets
- ADR 0020 — PixiJS v8 renderer migration
- ADR 0021 — Saltwatch reference island
- ADR 0026 — Islands are data

See `docs/adr/README.md` for the full list.
