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

If you change `.devcontainer/devcontainer.json`, Zed will not rebuild automatically. Remove the old container and reopen the project in the container.

## Provider credentials

The devcontainer forwards only two host environment variables into the container:

- `OPENCODE_API_KEY` — OpenCode Console/Go key (`opencode/...` models).
- `NVIDIA_API_KEY` — NVIDIA NIM key (`nvidia/...` models).

Set them on your host before opening the container, then recreate the container if they change. Only references are stored in the repo; no key values are committed. If you change a key after OpenCode's shared service has started, run `opencode service set env NAME value` or start with `opencode --standalone`.

## Controls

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
- Canvas 2D raycaster with billboard sprites and a per-column z-buffer
- DOM/CSS HUD overlays with keyboard-first controls
- Vitest for unit tests
- Playwright + Playwright-BDD for Gherkin browser scenarios

The dev container lives in `.devcontainer/`. Adjust ports, extensions, or system packages there. VS Code customizations are also included for compatibility.

## OpenCode personas

Run `opencode` inside the container. The built-in `build` agent is the default. There are no custom agents or subagents; disciplines are lightweight, on-demand persona skills that load only when needed. Ownership rules live in `AGENTS.md`.

Available personas: `director`, `developer`, `ui`, `content`, `sound`, `qa`, and `tooling`. Start with `@persona-director` for ambiguous work, or switch with `/persona <role>`.

Useful commands:

- `/persona <role>` — adopt one persona for this task.
- `/team-brief <request>` — director produces a scoped brief and persona sequence.
- `/team-review <scope>` — QA review.
- `/playtest <focus>` — Playwright browser smoke test.
- `/adr <decision>` — draft an Architecture Decision Record.
- `/changelog <change>` — update `CHANGELOG.md`.

Task skills are auto-discovered from `.opencode/skills/`: `game-slice`, `bdd-tdd`, `gherkin-stories`, `game-feel`, `game-ui-ux`, `web-audio`, `raycaster`, `playtest`, `content-originality`, `adr`, and `changelog`. Persona skills use the `persona-*` prefix. Research notes are in `docs/research/` (OpenCode skills, sprite pipeline, Ishar 2 UI reference, audio basics, music, spells and classes, weapons and armor, herbalism, recruitable characters).

## Decisions and history

- Architecture decisions: `docs/adr/` (start with `docs/adr/README.md`).
- Island scene descriptions: `docs/lore/islands.md`.
- High-level world map plan and chart: `docs/lore/archipelago-map.md`.
- Recruitable character roster research: `docs/research/recruitable-characters.md`.
- Early alpha release plan (GitHub Pages): `docs/plans/early-alpha-release.md`.
- Change history: `CHANGELOG.md`.

