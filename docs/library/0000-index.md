# Arborea persona library

Date: 2026-12-24

Status: ready to review

This library holds the shared advice and best-practices reference for Arborea's personas — developer, UI, QA, sound, content, tooling, and integrator. Each page is self-contained, opens with a TL;DR of 3–5 rules, uses tables, and cites its sources.

## TL;DR

- Every page follows the research-doc style: TL;DR first, then findings as tables/lists, then a Sources section with URLs.
- Arborea borrows mechanics and mood from *Ishar 2*, never names, story, maps, or assets — see the content-originality rule on every page.
- The source of truth for ownership and permissions is `AGENTS.md`; this library is advice only, not code.
- Treat each page as a living reference: revise when a convention changes, and record the change in `CHANGELOG.md`.

## Persona table

| Persona | Subagent | Skill | Owns | Responsibility |
|---|---|---|---|---|
| Director / Integrator | `build` (primary) / `integrator` | `persona-director`, `persona-planner` | `HANDOFF.md`, `docs/work-tracker.md`, `docs/library/**` | Scope, route, gate, review, commit; wiring, ADRs, changelog, roadmap |
| Developer | `developer` | `persona-developer` | `src/gameplay/**`, `src/systems/**`, `src/render/**`, `art/generated/effects/**` | Input, movement, collision, state, raycasting, render performance |
| UI | `ui` | `persona-ui` | `src/ui/**`, `src/styles/**`, `index.html`, `art/generated/items/**` | HUD, menus, overlays, typography, focus, readability, accessibility |
| QA | `qa` | `persona-qa` | `tests/**`, `e2e/**`, `playwright.config.ts` | Vitest, Playwright-BDD, Gherkin stories, flaky-test handling, isolation |
| Sound | `sound` | `persona-sound` | `src/audio/**`, `public/audio/**` | Web Audio SFX/ambience/music, autoplay, mix, mute |
| Content | `content` | `persona-content` | `src/content/**`, `docs/lore/**`, `art/generated/{sprites,textures,portraits}/**` | Lore, items, dialogue, maps, originality |
| Tooling | `tooling` | `persona-tooling` | `.devcontainer/**`, `.zed/**`, `.opencode/**`, `scripts/**`, package/ts/vite/vitest config, `.gitignore` | Reproducible environment, scripts, TypeScript/Vite config |

## Pages

| Page | Persona | Scope | Status |
|---|---|---|---|
| `developer.md` | Developer | Game loop, raycaster, input, movement, collision, render performance | reviewed |
| `ui.md` | UI | HUD, menus, overlays, typography, focus, readability, accessibility | reviewed |
| `qa.md` | QA | Vitest, Playwright-BDD, Gherkin, flaky tests, isolation | reviewed |
| `sound.md` | Sound | Web Audio API, SFX/ambience/music, autoplay, mix, mute | reviewed |
| `content.md` | Content | Lore, items, dialogue, maps, originality | reviewed |
| `tooling.md` | Tooling | Devcontainer, Vite, Vitest, TypeScript, scripts, agent config | reviewed |
| `integrator.md` | Integrator | Wiring exports, ADRs, CHANGELOG, commit conventions, roadmap | reviewed |

## Conventions

- **No per-frame allocations in hot paths.** Prefer small typed modules with exported APIs over growing `src/main.ts`.
- **Keyboard-first.** Every pointer action has a keyboard path; focus states are always visible.
- **Original content.** No *Ishar 2* names, story, maps, or assets. Borrow mechanics and mood only.
- **Stable frame loop.** Use `requestAnimationFrame` + delta time + fixed timestep; clamp delta to avoid spiral of death.
- **Test user-visible behavior.** Avoid implementation details (function names, CSS classes); keep tests isolated.
- **Gate before every commit.** `npm test`, `npm run test:bdd`, `npm run build` all green; never a red tree.

## Related links

- `AGENTS.md` — team playbook, personas, ownership rules, working rules.
- `docs/work-tracker.md` — work items, next-session claims, stage status.
- `docs/plans/roadmap.md` — stage-by-stage visual and technical milestones.
- `docs/adr/` — Architecture Decision Records (template `0000-template.md`).
- `CHANGELOG.md` — Keep a Changelog + SemVer, everything under `[Unreleased]` until first release.
- `docs/research/` — gathered research notes (UI, audio, skills, lore, items, spells); includes `performance-metrics.md` (frame-loop recording research).
- `scripts/gate.sh` — the full verification gate (npm test, test:bdd, build).
- `docs/assets/gpu-assets.md` — GPU asset contract and `/asset-gen` hand-off (ADR 0017).

## Sources

- [Arborea playbook (`AGENTS.md`)](https://github.com/arborea/arborea) — repo-internal; conventions and ownership.
- [Arborea ADRs (`docs/adr/`)](https://github.com/arborea/arborea) — repo-internal; architecture decisions.
- [Content originality skill (`content-originality`)](https://github.com/arborea/arborea) — repo-internal; originality rules.
