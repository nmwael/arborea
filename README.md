# Arborea

Development container and starter project for a browser dungeon crawler inspired by *Ishar 2: Messenger of Doom*.

**Early alpha:** https://nmwael.github.io/arborea/ — deployed from version tags (`v*`). Desktop keyboard, one Saltwatch room slice; expect rough edges.

Licence: [MIT](LICENSE).

## Open in Zed

1. Install Docker (or Podman; set `use_podman` in Zed settings if you use Podman).
2. Open this folder in Zed.
3. Accept the **Open in Container** prompt, or use the command palette:
   **Project: Open Remote** → **Connect Dev Container**.
4. The container installs npm dependencies, Chromium for Playwright, and the OpenCode CLI (`@opencode/cli` 2.6.6). Run `opencode` from the integrated terminal.

The container runs as `root` so `npm install` can write to Windows bind mounts without `chmod`/`mkdir` permission errors.

If you change `.devcontainer/devcontainer.json`, Zed will not rebuild automatically. The image now references `ghcr.io/nmwael/arborea-devcontainer:latest`, so changes to the image require pushing to trigger `.github/workflows/devcontainer.yml` (not just removing the local container). Remove the old container and reopen the project in the container.

## Provider credentials

The devcontainer forwards three host environment variables into the container:

- `OPENCODE_API_KEY` — OpenCode Console/Go key (`opencode/...` models).
- `NVIDIA_API_KEY` — NVIDIA NIM key (`nvidia/...` models).
<!-- NVIDIA test -->
- `GH_TOKEN` — GitHub token so `gh` works inside the container.

Set them on your host before opening the container, then recreate the container if they change. Only references are stored in the repo; no key values are committed. If you change a key after OpenCode's shared service has started, run `opencode service set env NAME value` or start with `opencode --standalone`.

## Controls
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

## Run the game

```bash
npm run dev
```

Then open `http://localhost:5173`. Both `forwardPorts` and Zed's `appPort` are configured for port 5173.

## Audio workbench

To audition the procedural sounds, run the dev server and open the dev-only page:

```bash
npm run dev
# then open http://localhost:5173/dev/audio.html
```

It lets you enable audio, mute, adjust master/SFX/ambience/music volumes, toggle ambience, play each event in `src/audio/specs.ts`, and audition the five music scores in `src/audio/scores.ts` (whistle, trumpet, drums, and a twangy electric guitar). The page lives in `dev/` and is not included in the production build.

## Tests and BDD stories

Behavior is specified as Gherkin stories in `e2e/features/` and executed with Playwright-BDD:

```bash
npm test            # Vitest unit tests
npm run test:bdd    # bddgen + Playwright browser scenarios
npm run build       # typecheck + production build for /arborea/
npm run preview     # serve production build at http://localhost:4173/arborea/
```

Work test-first: add or update a failing scenario, then implement until it passes. See the `bdd-tdd` and `gherkin-stories` skills.

In Zed, you can also run the tasks from the command palette with **task: spawn**:

- `dev server`
- `build`
- `test`
- `test watch`

## Sprites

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

## Stack

- Vite + TypeScript
- PixiJS raycaster using PIXI.Container billboard sprites with PIXI.Texture frames and app.render() loop
- DOM/CSS HUD overlays with keyboard-first controls
- Vitest for unit tests
- Playwright + Playwright-BDD for Gherkin browser scenarios

The dev container lives in `.devcontainer/`. Adjust ports, extensions, or system packages there. VS Code customizations are also included for compatibility.

## CI/CD workflows

| Workflow | Trigger | Action |
|---|---|---|
| `.github/workflows/ci.yml` | Every push to main and PR | Runs unit (+ Vitest), BDD (+ Playwright), and build gates |
| `.github/workflows/devcontainer.yml` | Push to main/tags `v*` / `workflow_dispatch` | Builds & pushes `ghcr.io/nmwael/arborea-devcontainer:latest` + `sha-<sha>`; devcontainer now pulls from ghcr.io instead of building locally |
| `.github/workflows/agent-image.yml` | Push to `.devcontainer/Dockerfile.agent` / `workflow_dispatch` | Builds & pushes `ghcr.io/nmwael/arborea-agent-runner:latest` + `sha-<sha>` |
| `.github/workflows/agent-run.yml` | Label `agent:run` or comment `/run-agent` | Runs OpenCode agent in a throwaway container; commits to `agent-run/issue-<number>-<slug>`, opens PR for review (actor-gated via `ALLOWED_ACTORS`) |
| `.github/workflows/opencode.yml` | `/opencode` or `/oc` mention on issues and PR comments | Runs OpenCode agent (`build`), commits to `opencode/run-<timestamp>`, opens PR for review (actor-gated) |
| `.github/workflows/agent-review.yml` | Pull request review events | Auto-reviewers run, comments posted, and merge approvals checked (actor-gated via `ALLOWED_ACTORS`) |
| `.github/workflows/agent-triage.yml` | Label `agent:triage` or comment `/triage` | Routes PR to appropriate lanes; GPU lane triggered for asset-generation requests |
## CI/CD workflows

### Mermaid diagrams

```mermaid
flowchart TD
    subgraph CI Gate
        A[push to main/PR] --> B[ci.yml]
        B --> C[Vitest unit tests]
        B --> D[Playwright BDD]
        B --> E[build gate]
        C --> F[pass?]
        D --> F
        E --> F
        F -- yes --> G[merge allowed]
        F -- no --> H[block]
    end
```

```mermaid
flowchart TD
    subgraph Devcontainer Image CI
        A[push to main/tags v*] --> B[devcontainer.yml]
        B --> C[build image]
        C --> D[push ghcr.io/nmwael/arborea-devcontainer:latest]
        C --> E[push sha-<sha>]
        D --> F[container pulls from ghcr.io]
    end
```

```mermaid
flowchart TD
    subgraph Agent Runner Image CI
        A[push / workflow_dispatch] --> B[agent-image.yml]
        B --> C[build image]
        C --> D[push ghcr.io/nmwael/arborea-agent-runner:latest]
        C --> E[push sha-<sha>]
    end
```

```mermaid
flowchart TD
    subgraph Disposable Agent Container
        A[issue comment /label agent:run] --> B[agent-run.yml]
        B --> C[throwaway container]
        C --> D[commit to agent-run/issue-<number>-<slug>]
        D --> E[open PR for review]
        E --> F[actor-gated via ALLOWED_ACTORS]
    end
```

```mermaid
flowchart TD
    subgraph OpenCode Native Integration
        A[/opencode or /oc mention] --> B[build agent]
        B --> C[runs OpenCode agent]
        C --> D[commits to opencode/run-<timestamp>]
        D --> E[opens PR for review]
        E --> F[actor-gated via ALLOWED_ACTORS]
    end
```

```mermaid
flowchart TD
    subgraph "Agent Triage (GPU Lane)"
        A[label agent:triage] --> B[agent-triage.yml]
        B --> C{GPU request?}
        C -- yes --> D[GPU lane triggered]
        C -- no --> E[regular lane]
        D --> F[route to asset generation]
    end
```

```mermaid
flowchart TD
    subgraph "Agent PR Review (Auto-review & Merge)"
        A[PR opened/updated] --> B[agent-review.yml]
        B --> C[auto-reviewers run]
        C --> D[comments posted]
        D --> E[merge approvals checked]
        E --> F[actor-gated via ALLOWED_ACTORS]
        F --> G[merge or block]
    end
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

<!-- loop-verify-42 -->
<!-- full-loop-44 -->
<!-- fixed-loop-46 -->
<!-- branch-cleanup-check-48 -->