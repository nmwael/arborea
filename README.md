# Arborea

Development container and starter project for a browser dungeon crawler inspired by *Ishar 2: Messenger of Doom*.

**Early alpha:** https://nmwael.github.io/arborea/ — deployed from version tags (`v*`). Desktop keyboard, one Saltwatch room slice; expect rough edges.

Licence: [MIT](LICENSE).

![Arborea — Saltwatch Signal Room](docs/screenshots/01-signal-room.png)

## Why this repo exists

The Arborea repository serves as the foundation for a browser dungeon crawler development project, integrating path-scoped subagent workflows, Git-governed CI/CD pipelines, and a local GPU asset microservice for content generation. It is a Retro TypeScript/PixiJS crawler featuring first-person grid exploration, real-time combat, and map discovery, with all art, text, and audio original. The project employs Git-governed multi-agent CI/CD pipelines via AGENTS.md for automated triage, build, and review workflows using Vitest and Playwright BDD. Additionally, a companion local GPU asset server (nmwael/arborea-gpu) enables SDXL, IP-Adapter, and ACE-Step content generation with deterministic Amiga AGA palette/audio post-processing and recipe.json provenance.

## Getting started

The devcontainer forwards three host environment variables into the container:

- `OPENCODE_API_KEY` — OpenCode Console/Go key (`opencode/...` models).
- `NVIDIA_API_KEY` — NVIDIA NIM key (`nvidia/...` models).
<!-- NVIDIA test -->
- `GH_TOKEN` — GitHub token so `gh` works inside the container.

Set them on your host before opening the container, then recreate the container if they change. Only references are stored in the repo; no key values are committed. If you change a key after OpenCode's shared service has started, run `opencode service set env NAME value` or start with `opencode --standalone`.

### Controls
The game is keyboard-first and mouse-free.

- `W` / `S` or `↑` / `↓` — walk forward / back
- `A` / `D` — strafe
- `←` / `→` — turn
- `Space` / `Enter` — interact
- `F` — first aid
- `M` — map overlay (`Esc` closes)
- `I` — pack overlay (`Esc` closes)
- `1`–`5` — select party slot
- `N` — mute / unmute sound (or click the Sound chip)

### Run the game

```bash
npm run dev
```

Then open `http://localhost:5173`.

### Audio workbench

To audition the procedural sounds, run the dev server and open the dev-only page:

```bash
npm run dev
# then open http://localhost:5173/dev/audio.html
```

It lets you enable audio, mute, adjust master/SFX/ambience/music volumes, toggle ambience, play each event in `src/audio/specs.ts`, and audition the five music scores in `src/audio/scores.ts` (whistle, trumpet, drums, and a twangy electric guitar). The page lives in `dev/` and is not included in the production build.

## Development

### Tests and BDD stories

Behavior is specified as Gherkin stories in `e2e/features/` and executed with Playwright-BDD:

```bash
npm test            # Vitest unit tests
npm run test:bdd    # bddgen + Playwright browser scenarios
npm run build       # typecheck + production build for /arborea/
npm run preview     # serve production build at http://localhost:4173/arborea/
```

Work test-first: add or update a failing scenario, then implement until it passes. See the `bdd-tdd` and `gherkin-stories` skills.

You can also run these tasks:

- `dev server`
- `build`
- `test`
- `test watch`

### Sprites

Sprite sources are authored as original pixel art in `scripts/export-sprites.mjs` and packed into `public/sprites/atlas.png` + `atlas.json`:

```bash
npm run sprites:export
```

Palette, briefs, and provenance live in `docs/assets/`. Re-run the export after editing sprite art.

The packed sprite sheet is `public/sprites/atlas.png`.

## Screenshots

- `docs/screenshots/01-signal-room.png` — starting view with wretch, Saltglass shard, and HUD
- `docs/screenshots/02-map-overlay.png` — map overlay with discovered tiles
- `docs/screenshots/03-pack-saltglass.png` — pack overlay after collecting Saltglass
- `docs/screenshots/04-resized-960x540.png` — resized viewport
- `docs/screenshots/05-archipelago-map.png` — rendered high-level Vesper Chain map plan
- `docs/screenshots/06-sound-muted.png` — sound chip showing muted state and HUD message
- `docs/screenshots/07-audio-workbench.png` — dev-only audio workbench for auditioning sounds

### Stack

- Vite + TypeScript
- PixiJS raycaster using PIXI.Container billboard sprites with PIXI.Texture frames and app.render() loop
- DOM/CSS HUD overlays with keyboard-first controls
- Vitest for unit tests
- Playwright + Playwright-BDD for Gherkin browser scenarios

The dev container lives in `.devcontainer/`. Adjust ports, extensions, or system packages there. VS Code customizations are also included for compatibility.

## CI/CD & Autonomous Agent Control Plane

| Workflow | Trigger | Action |
|---|---|---|
| `.github/workflows/ci.yml` | Every push to main and PR | Runs unit (+ Vitest), BDD (+ Playwright), and build gates |
| `.github/workflows/deploy.yml` | Push version tags `v*` | Deploys alpha to GitHub Pages |
| `.github/workflows/devcontainer.yml` | Push to main/tags `v*` / `workflow_dispatch` | Builds & pushes `ghcr.io/nmwael/arborea-devcontainer:latest` + `sha-<sha>`; devcontainer pulls from ghcr.io |
| `.github/workflows/agent-image.yml` | Push to `.devcontainer/Dockerfile.agent` / `workflow_dispatch` | Builds & pushes `ghcr.io/nmwael/arborea-agent-runner:latest` + `sha-<sha>` |
| `.github/workflows/agent-triage.yml` | Label `agent:triage` or comment `/triage` | Routes PR to lanes; GPU lane for asset-generation requests |
| `.github/workflows/agent-run.yml` | Label `agent:run` or comment `/run-agent` | Ephemeral ghcr.io container runs OpenCode agent; commits to feature branch, opens PR |
| `.github/workflows/agent-review.yml` | Pull request events | Auto-reviewer posts decisions; merge approvals checked (actor-gated) |
| `.github/workflows/opencode.yml` | `/opencode` or `/oc` mention | Runs OpenCode agent, commits to `opencode/run-<timestamp>`, opens PR |

### End-to-end lifecycle

```mermaid
flowchart TD
    A[Issue labeled agent:run + status:active] --> B[Triage: agent-triage.yml routes GPU/No-GPU lane]
    B --> C[Ephemeral container: agent-run.yml runs OpenCode agent]
    C --> D[Path-scoped subagents: developer / ui / content / integrator]
    D --> E[Auto-reviewer: agent-review.yml posts decision]
    E --> F[CI gate: ci.yml runs Vitest + Playwright BDD + build]
    F --> G[Human merge to main]
    G --> H[Deploy: deploy.yml deploys alpha to GitHub Pages]

    style A fill:#8a8a8a,stroke:#333
    style H fill:#7a8b8b,stroke:#333
```


## Working with the AI pipeline

Run `opencode` inside the container. The default `build` agent is a thin delegator that hands work to path-scoped persona subagents (`qa`, `developer`, `ui`, `content`, `sound`, `integrator`, `tooling`), runs the verification gate, and commits. Start with **[ONBOARDING.md](ONBOARDING.md)** for setup, the daily loop, commands, and troubleshooting. Team rules and ownership live in `AGENTS.md`.

## Decisions and history

- Architecture decisions: `docs/adr/` (start with `docs/adr/README.md`).
- Island scene descriptions: `docs/lore/islands.md`.
- High-level world map plan and chart: `docs/lore/archipelago-map.md`.
- Recruitable character roster research: `docs/research/recruitable-characters.md`.
- Early alpha release plan (GitHub Pages): `docs/plans/early-alpha-release.md`.
- Change history: `CHANGELOG.md`.
