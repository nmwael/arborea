# Changelog

All notable changes to Arborea are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Until the first release, everything stays under `[Unreleased]`.

## [Unreleased]

### Added

- Zed-compatible devcontainer with Node 22, Playwright/Chromium, and pinned OpenCode CLI `@opencode/cli` 2.6.6.
- Vite + TypeScript starter with a canvas first-person grid dungeon raycaster and keyboard movement.
- Zed project tasks for `dev server`, `build`, `test`, and `test watch`.
- On-demand OpenCode persona skills: `persona-director`, `persona-developer`, `persona-ui`, `persona-content`, `persona-sound`, `persona-qa`, and `persona-tooling`, with ownership rules in `AGENTS.md`.
- OpenCode commands: `/persona`, `/team-brief`, `/team-review`, `/playtest`, `/adr`, and `/changelog`.
- Curated OpenCode task skills for ADRs, changelog upkeep, playable slicing, game feel, UI/UX, Web Audio, raycasting, playtesting, and originality checks.
- Architecture Decision Records under `docs/adr/` with a template and index.
- Project playbook in `AGENTS.md`.
- Devcontainer forwards only `OPENCODE_API_KEY` and `NVIDIA_API_KEY` from the host for OpenCode Console/Go and NVIDIA NIM.
- Original island scene descriptions for The Vesper Chain: seven locations with day/night mood, landmarks, discovery hooks, hazards, reagents, and HUD-safe arrival lines.
- Three original city islands: Highmarch and Lumenfall (large, four shops each including equipment, plus inns) and Briarwick (small, foraging, a buying shop, and an inn).

### Changed

- Refined the inspiration target to *Ishar 2: Messenger of Doom*: first-person exploration, party management, real-time combat, map discovery, and day/night atmosphere, with all content original.
- Default OpenCode agent is the built-in `build`; subagent use is denied so work stays in one lightweight session.
- Devcontainer runs as `root` to avoid Windows Docker Desktop bind-mount permission failures during `npm install`.

### Removed

- Custom OpenCode agent files and the old multi-agent delegation workflow.

### Fixed

- Avoided `EPERM`/`EACCES` chmod and mkdir failures by removing the `node_modules` named-volume workaround in favor of a root container user.
