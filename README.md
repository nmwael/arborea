# Arborea

Development container and starter project for a browser dungeon crawler inspired by Ishar.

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

## Run the game

```bash
npm run dev
```

Then open `http://localhost:5173`. Both `forwardPorts` and Zed's `appPort` are configured for port 5173.

In Zed, you can also run the tasks from the command palette with **task: spawn**:

- `dev server`
- `build`
- `test`
- `test watch`

## Stack

- Vite + TypeScript
- Canvas raycaster starter (grid dungeon, first-person movement)
- Vitest for unit tests
- Playwright + Chromium for browser testing

The dev container lives in `.devcontainer/`. Adjust ports, extensions, or system packages there. VS Code customizations are also included for compatibility.

## OpenCode game-dev team

Run `opencode` inside the container. The default agent is `director`, which plans, delegates, and integrates. Specialized subagents own narrow areas: `gameplay`, `renderer`, `ui`, `level`, `sound`, `narrative`, `qa`, and `tooling`. Ownership rules live in `AGENTS.md`.

Useful commands:

- `/team-brief <request>` — plan and delegate a scoped slice.
- `/team-review <scope>` — QA review.
- `/playtest <focus>` — Playwright browser smoke test.
- `/adr <decision>` — draft an Architecture Decision Record.
- `/changelog <change>` — update `CHANGELOG.md`.

Useful skills are auto-discovered from `.opencode/skills/`: `adr`, `changelog`, `game-slice`, `game-feel`, `game-ui-ux`, `web-audio`, `raycaster`, `playtest`, and `content-originality`. Research notes are in `docs/research/opencode-skills.md`.

## Decisions and history

- Architecture decisions: `docs/adr/` (start with `docs/adr/README.md`).
- Change history: `CHANGELOG.md`.

