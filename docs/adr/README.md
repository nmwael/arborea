# Architecture Decision Records

This directory records significant technical and product decisions for Arborea. Use the `adr` skill or `/adr <decision>` to add one.

Each ADR is a short, immutable record: once accepted, amend it only with a new ADR that supersedes it.

| ADR | Title | Status | Date |
| --- | --- | --- | --- |
| [0001](0001-vite-typescript-canvas.md) | Vite + TypeScript + Canvas 2D starter | Accepted | 2026-12-20 |
| [0002](0002-first-person-grid-raycaster.md) | First-person grid raycaster in Canvas 2D | Accepted | 2026-12-20 |
| [0003](0003-opencode-game-dev-team.md) | OpenCode game-dev team with file ownership | Superseded by 0006 | 2026-12-20 |
| [0004](0004-devcontainer-zed-opencode.md) | Zed devcontainer with pinned OpenCode CLI | Accepted | 2026-12-20 |
| [0005](0005-provider-credential-forwarding.md) | Forward only OpenCode and NVIDIA credentials | Accepted | 2026-12-20 |
| [0006](0006-persona-skills-instead-of-subagents.md) | Persona skills instead of subagents | Partly superseded by 0014, 0016 | 2026-12-20 |
| [0007](0007-sprite-pipeline.md) | Sprite creation pipeline and atlas format | Amended by 0017 | 2026-12-20 |
| [0008](0008-original-ui-direction.md) | Original viewport-first UI inspired by Ishar 2 conventions | Accepted | 2026-12-20 |
| [0009](0009-bdd-with-gherkin.md) | Test-first development with Gherkin stories and Playwright-BDD | Accepted | 2026-12-20 |
| [0010](0010-github-pages-alpha-hosting.md) | Host the early alpha on GitHub Pages under /arborea/ | Accepted | 2026-12-20 |
| [0011](0011-procedural-web-audio.md) | Procedural Web Audio for sound and music | Accepted | 2026-12-20 |
| [0012](0012-procedural-music-scores.md) | Procedural music scores with a Morricone palette | Accepted | 2026-12-20 |
| [0013](0013-logical-work-cluster-commits.md) | Logical work cluster commits | Accepted | 2026-12-21 |
| [0014](0014-subagent-triage-policy.md) | Sub-agent triage policy | Amended by 0016 | 2026-12-21 |
| [0015](0015-operational-scripts-written-once.md) | Operational scripts are written once and versioned | Accepted | 2026-12-21 |
| [0016](0016-thin-delegator-build-agent.md) | Thin-delegator build agent with path-scoped persona subagents | Accepted | 2026-12-22 |
| [0017](0017-gpu-generated-game-assets.md) | GPU-generated sprites and textures through fixed recipes | Accepted | 2026-12-23 |
| [0018](0018-vitest-happy-dom-port.md) | Vitest + happy-dom unit layer for discrete game behavior, complementing Playwright-BDD | Accepted | 2026-12-23 |
| [0019](0019-performance-metrics.md) | Frame-loop performance metrics recording | Accepted | 2026-12-24 |
| [0021](0021-saltwatch-reference-island.md) | Saltwatch is the reference island; per-pixel filtered surfaces in the raycaster | Accepted | 2026-12-26 |
| [0022](0022-day-night-cycle.md) | Day and night cycle: game clock, light state in every render path, distance fog | Accepted | 2026-12-26 |
| [0023](0023-ai-sdk-agent-runner.md) | A second agent runtime on the Vercel AI SDK, still on NVIDIA NIM | Accepted | 2026-12-26 |
| [0024](0024-pi-agent-runtime.md) | Pi coding agent as a third agent runtime, still on NVIDIA NIM | Accepted | 2026-12-27 |
| [0025](0025-goose-agent-runtime.md) | Goose as a fourth agent runtime, still on NVIDIA NIM | Accepted | 2026-12-27 |
| [0026](0026-islands-are-data.md) | Islands are data: one code path, per-island JSON with an assets block | Accepted | 2026-12-27 |

Template: [0000-template.md](0000-template.md)
