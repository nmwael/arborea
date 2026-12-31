# Changelog

All notable changes to Arborea are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Until the first release, everything stays under `[Unreleased]`.

## [Unreleased]

### Added
- Issue-triggered disposable agent container (TOL-09): workflow `.github/workflows/agent-run.yml` triggers on issue label `agent:run` and issue comment `/run-agent`; the agent runs in a throwaway container, commits to branch `agent-run/issue-<number>-<slug>`, and opens a PR via `gh pr create` for review.
- ACE-Step cover mode: `/v1/audio/generate` accepts `reference_audio_base64` (plus `cover_strength`, `bpm`, `keyscale`, `timesignature`, `lyrics`) and re-renders a plain synth render of a score as a produced track that keeps its melody; `scripts/generate_audio.py --reference` does it from the command line.
- Music engine choice on the GPU server: `vgi.ps1` gets an interactive menu and `vgi.ps1 music musicgen|musicgen-medium|ace-step`. ACE-Step 1.5 turbo makes stereo 48 kHz music up to 240 s (optional `lyrics`) and fits a 12 GB card; `docs/assets/vgi-openapi.json` is refreshed and the `gpu-inference` skill notes the longer limit. Engine setup and the one-time model conversion are documented in arborea-gpu's README.
- Wiki at `https://nmwael.github.io/arborea/wiki/` — game guide, how-it’s-made, spells & Resonance magic, progression (island milestones, seven roadmap stages, combat, herbalism), islands, creatures, companions (with full class descriptions), and items; built from `docs/wiki/` with `scripts/build-wiki.mjs` and shipped alongside the game in the same Pages deploy.
- Island selection via `?island=thornhollow`: the game loads the Thornhollow slice map, sprites, and `thornhollow.*` enemies instead of Saltwatch, with a Briar Resin pickup and a Thornhollow HUD area label; default (`?island=` Saltwatch behavior) unchanged.

- GPU asset recipes: `scripts/asset-recipes.py` holds the exact arborea-gpu command per mob, prop and texture (`list`, `run`, `install`); `/asset-gen` and `request-asset-gen.sh` accept these jobs; `gpu-api.py` refuses portrait/raw-image output for sprites and textures. Contract in `docs/assets/gpu-assets.md` (ADR 0017).
- Vitest + happy-dom unit layer: discrete BDD scenarios (movement, collision, combat, pack, audio, HUD, title) ported to `tests/game.test.ts` via a `createGame(container)` factory in `src/main.ts`; Playwright-BDD retained for real-time/canvas scenarios (ADR 0018).
- Real-time combat: attack enemies with `Enter` (or the Attack command), enemies deal damage back on a real-time tick, and defeated enemies are removed from the scene.
- GitHub Actions workflow: devcontainer image CI builds and pushes prebuilt devcontainer image to ghcr.io (`.github/workflows/devcontainer.yml`) so devcontainers pull instead of building locally.
- Party damage feedback: taking damage flashes the active portrait red and drops the HP bar; falling to 0 health marks the member "Fallen" (never by colour alone).
- Full five-slot party strip (slot 1 active; empty slots shown until companions join).
- Pack item use: click a pack item to consume it (Saltglass restores health).
- HUD command rail gains an Attack command; snapshots expose party, enemies, and pack items.
- Gherkin stories for combat, portrait damage, and pack item use in `e2e/features/combat.feature`.
- Entity collision: the player cannot walk through monsters; enemies are solid obstacles blocked by a collision radius.
- Gherkin story for entity collision in `e2e/features/entity-collision.feature`.
- Grid step movement: one press moves one tile or turns one compass point (45°); holding a key no longer causes continuous movement.
- Gherkin stories for grid step movement in `e2e/features/movement.feature`.
- Monster movement: alive enemies move one tile toward the player on a movement interval, and deal damage only when in melee reach.
- Range combat: player can melee-attack (Enter, 1.5 tiles) or ranged-attack (R, 6 tiles); enemies damage only at melee reach.
- Gherkin stories for monster movement and range in `e2e/features/range.feature`.
- HUD portraits: downscaled AI-generated companion portraits (from `public/portraits/`) now render in the party strip via `setPortraitImage`, replacing the procedural atlas portrait. Smooth `background-size: cover` scaling replaces pixelated rendering for portraits.
- Agent harness: the default `build` agent is now a thin delegator that routes work to path-scoped persona subagents (`qa`, `developer`, `ui`, `content`, `sound`, `tooling`, `integrator`), runs `scripts/gate.sh`, and commits; new `/next`, `/gate`, `/nim`, `/work`, `/menu`, `/search`, `/asset-gen`, and `/planner` commands (ADR 0016).
- CI gate workflow on every push to `main` and on pull requests; the pre-commit hook skips BDD when no runtime or e2e files are staged. Source portraits moved from the repo root to `art/generated/portraits/`. `SESSION_START.md` folded into the tracker's "Next session" section.
- `/idea`, `/groom`, and `/feedback`: an Ideas inbox in the tracker, grooming into ready-to-build items, and guided shaping of look-and-feel feedback with `scripts/snap.mjs` screenshots and visual sign-off.
- `scripts/nim-models.mjs`: live NVIDIA NIM endpoint health from nimstats.aathil.com, ranked model suggestions per task profile, and a check for agents pinned to unhealthy models.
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
- Sprite creation research and pipeline proposal in `docs/research/sprite-pipeline.md`.
- Ishar 2 interface reference analysis and original Arborea UI direction in `docs/research/ishar2-ui.md`.
- First playable Saltwatch sprite slice: procedural pixel-art atlas export (`npm run sprites:export`), billboard sprite renderer with per-column z-buffer occlusion, depth sorting, and nearest-neighbour scaling, original HUD with party strip, compass, command rail, map and pack overlays, and a Saltglass pickup interaction.
- Shared 32-colour palette (`docs/assets/palette.md`, `art/palette/arborea.gpl`), sprite briefs, and provenance registry.
- Gherkin stories in `e2e/features/` executed with `playwright-bdd` 10.0.0 and `@playwright/test` 1.66.1 (`npm run test:bdd`), plus Vitest unit tests for movement, atlas parsing, and billboard projection.
- Task skills `bdd-tdd` and `gherkin-stories` for the test-first workflow.
- Captured slice screenshots in `docs/screenshots/`.
- Readable island scene compendium in `docs/lore/islands.md`, generated from the lore content modules.
- High-level Vesper Chain map plan in `docs/lore/archipelago-map.md` with an SVG chart in `docs/lore/archipelago-map.svg`.
- Early alpha release plan for `https://nmwael.github.io/arborea/` in `docs/plans/early-alpha-release.md`, with ADR 0010.
- Audio basics research in `docs/research/audio-basics.md` covering MIDI's current status, Web Audio API synthesis, and a minimal original SFX/music plan.
- Procedural Web Audio engine in `src/audio/` (`createAudioEngine`, typed event specs, lazy unlock on first gesture, master/sfx/ambience/music buses, graceful degradation) with original SFX for UI, pickup, footsteps, signal bell, and general combat events, plus a sparse drone/noise ambience bed.
- Raised default audio levels (event gains roughly 4–5×, master 90%, SFX 100%, ambience 70%) after the first pass was too quiet.
- Keyboard-focusable HUD sound chip (`N` toggles mute, state shown as text) and Gherkin scenarios in `e2e/features/audio.feature`; ADR 0011 records the Web Audio choice.
- Explicit Gherkin scenarios for arrow-key movement and turning alongside WASD.
- Dev-only audio workbench at `dev/audio.html` (`http://localhost:5173/dev/audio.html` while `npm run dev` runs) to manually audition every event, toggle ambience and mute, and adjust master/SFX/ambience volumes.
- Systems research notes: `docs/research/spells-and-classes.md`, `docs/research/weapons-and-armor.md`, and `docs/research/herbalism.md`.
- Recruitable roster research in `docs/research/recruitable-characters.md`: 40 original companions (8 per class) across all ten islands, with 6 in inns, 24 outdoors, and 10 in dungeon/interior pockets, plus an outdoor-first island layout and proposed companion data shape.
- Music research in `docs/research/music.md` and five original procedural scores in `src/audio/scores.ts` (`intro`, `exploration`, `combat`, `death`, `victory`) with a Morricone-inspired palette: lonesome whistle, dramatic trumpet, character drums, and a twangy electric guitar that pitches in once in a while; ADR 0012 records the choice.
- Audio workbench gains a Scores section (Play/Stop per cue) and a music volume slider; the first key press now starts the intro score, which chains into the looping exploration score.
- GitHub Actions workflow `.github/workflows/deploy.yml` that deploys version tags (`v*`) matching the package version to GitHub Pages.
- MIT licence in `LICENSE`, with the project version set to `0.1.0-alpha.1`.
- Base-path-aware asset helper `src/systems/assets.ts` (`assetUrl`) with unit tests; production build and preview serve from `/arborea/`.
- Commit protocol in `docs/commit-protocol.md`: group work into logical clusters (one intent per commit), Conventional Commit messages, per-commit verification gate, dependency ordering, and push-at-boundary cadence; wired into `AGENTS.md` working rule 11.
- `session-handoff` skill and `/handoff` command: a rolling, gitignored `HANDOFF.md` capturing mission, committed/in-flight state, decisions, and next steps, with proactive suggestions to start a fresh session (`/new`) or compact at cluster boundaries and task switches; new sessions resume from `HANDOFF.md` reconciled against git.
- Global `cli.json` TUI plugin `opencode-subagent-statusline` for live subagent visibility in the OpenCode sidebar, replacing the local `subagent-monitor` plugin.

- Test coverage wired into the verification gate: `scripts/gate.sh` unit step now runs `vitest run --coverage` (`npm run test:coverage`) with coverage thresholds, so `npm test`/`npm run test:coverage` must stay green before commits.
- Frame-loop performance metrics recording: `PerformanceObserver` long-animation-frame with long-task fallback, `performance.mark`/`measure` around update/render, a 60-entry ring buffer of frame times, a `drawImageCalls` counter from raycaster/sprites, exposed read-only via `window.__arborea.metrics()` (gated behind the `?perf` URL param) for the 16.67 ms @60 Hz frame budget baseline.

### Changed

- `src/main.ts` refactored from auto-running module to a `createGame(container)` factory; nothing runs at module import; `window.__arborea.snapshot()` kept for BDD backward compatibility.
- Updated `AGENTS.md`, `README.md`, and the director, developer, and QA persona skills to require a failing Gherkin scenario or unit test before implementation.
- Added ADRs 0007 (sprite pipeline), 0008 (original UI direction), and 0009 (BDD with Gherkin).
- Added ADR 0013 recording the logical work cluster commit decision: one intent per commit, Conventional Commits, per-commit verification gates, and push at cluster boundaries.
- Added ADR 0014 formalizing the sub-agent triage policy: tiered delegation model with Nemotron bolt-e4b sub-agents, scoring axes, and routing rules.

- Refined the inspiration target to *Ishar 2: Messenger of Doom*: first-person exploration, party management, real-time combat, map discovery, and day/night atmosphere, with all content original.
- HUD portrait registry: companion portraits are now resolved from a character-ID → `/portraits/*.png` map (`PORTRAIT_URLS` / `portraitUrl` in `src/content/slice.ts`) instead of a single hardcoded URL, so any party member can show their downscaled AI-generated portrait; empty slots fall back gracefully.
- HUD portrait presentation: party slots doubled in size (64px → 96px), party strip given a heavier bottom-panel feel with beveled brass-tinted borders, and portraits rendered on a dark `void` background with inset framing so AI-generated busts no longer show white surroundings.
- Bottom party strip made dedicated/opaque: solid `var(--void)` background with a brass top border and drop shadow, matching Ishar 2's solid control panel instead of a translucent overlay.
- Bottom party strip now fills 100% width and sits flush to the bottom edge of the viewport (absolute positioned, cancelling the HUD's 16px padding).
- Bottom party strip doubled again: portraits 96px → 192px, slots min-width 210px → 420px, HP bar 120×10px → 240×20px, text scaled up, gap/padding doubled.
- Default OpenCode agent is the built-in `build`; subagent use is denied so work stays in one lightweight session.
- Devcontainer runs as `root` to avoid Windows Docker Desktop bind-mount permission failures during `npm install`.

### Removed

- Custom OpenCode agent files and the old multi-agent delegation workflow.

### Fixed

- Avoided `EPERM`/`EACCES` chmod and mkdir failures by removing the `node_modules` named-volume workaround in favor of a root container user.
- Fixed mock regression test: removed `<!-- mock-reqchanges-check -->` comments and added `<!-- mock-approve-check -->` placeholder.
