# Changelog

All notable changes to Arborea are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Until the first release, everything stays under `[Unreleased]`.

## [Unreleased]

### Added

- Zed-compatible devcontainer with Node 22, Playwright/Chromium, and pinned OpenCode CLI `@opencode/cli` 2.6.6.
- Vite + TypeScript starter with a canvas first-person grid dungeon raycaster and keyboard movement.
- Zed project tasks for `dev server`, `build`, `test`, and `test watch`.
- OpenCode game-dev team: `director`, `gameplay`, `renderer`, `ui`, `level`, `sound`, `narrative`, `qa`, and `tooling` agents with file ownership rules.
- OpenCode commands: `/team-brief`, `/team-review`, `/playtest`, `/adr`, and `/changelog`.
- Curated OpenCode skills for ADRs, changelog upkeep, playable slicing, game feel, UI/UX, Web Audio, raycasting, playtesting, and originality checks.
- Architecture Decision Records under `docs/adr/` with a template and index.
- Project playbook in `AGENTS.md`.
- Devcontainer forwards only `OPENCODE_API_KEY` and `NVIDIA_API_KEY` from the host for OpenCode Console/Go and NVIDIA NIM.

### Changed

- Devcontainer runs as `root` to avoid Windows Docker Desktop bind-mount permission failures during `npm install`.

### Fixed

- Avoided `EPERM`/`EACCES` chmod and mkdir failures by removing the `node_modules` named-volume workaround in favor of a root container user.
