# Integrator best practices — Arborea

Date: 2026-12-24

Status: drafted

Advice for the integrator / director persona. Covers wiring exports, ADRs, CHANGELOG, commit conventions, and the roadmap. Owns `src/main.ts`, `README.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/**` except `docs/lore/**`.

## TL;DR

- Commit protocol: one intent per commit, Conventional Commits, gate before each commit, never a red tree, push at cluster boundaries.
- ADRs in `docs/adr/`; CHANGELOG follows Keep a Changelog + SemVer; everything under `[Unreleased]` until first release.
- README/AGENTS.md stay up to date; roadmap in `docs/plans/roadmap.md`.
- Wire exports into `src/main.ts`; prefer small typed modules over growing `main.ts`.
- The integrator owns `docs/` (except `docs/lore/**`); `build` (the thin delegator) cannot edit docs — it routes work here.

## Wiring exports

| Rule | Detail |
|---|---|
| `src/main.ts` is the wiring hub | Persona subagents own their modules (`src/gameplay/**`, `src/systems/**`, `src/render/**`, `src/ui/**`, `src/audio/**`, `src/content/**`); `src/main.ts` imports their exported APIs and wires them into the frame loop, input handling, and snapshot surface. `main.ts` does not contain game logic itself. |
| Small typed modules | Prefer new typed modules with exported APIs over growing `src/main.ts`. Each module exports a narrow, documented surface (functions, types, constants) that `main.ts` consumes. Do not add per-frame game logic directly to `main.ts`. |
| No per-frame allocations | Wired code must not introduce per-frame allocations in hot paths (raycaster, render, input sampling). Preallocate or ring-buffer scratch memory where the loop needs it. |
| Keyboard-first | Every pointer action exposed through `main.ts` wiring has a keyboard path; focus states are always visible. |
| Snapshot surface | `main.ts` keeps `window.__arborea.snapshot()` for BDD backward compatibility; any new read-only diagnostic (for example a metrics snapshot) extends that same pattern. |
| Factory pattern | `src/main.ts` exports `createGame(container)`; nothing runs at module import. The frame loop starts in `beginRun()` and `loop(now)` wraps `update()` then `render()` under `requestAnimationFrame`. |

### Known module surfaces in the tree

| Module | Exported API | Wired into |
|---|---|---|
| `src/systems/assets.ts` | `assetUrl(path)` — base-path-aware asset helper | `src/main.ts` texture loading |
| `src/audio/engine.ts` | `createAudioEngine()` — typed event specs, master/sfx/ambience/music buses | `src/main.ts` audio init |
| `src/audio/scores.ts` | `intro`, `exploration`, `combat`, `death`, `victory` score cues | `src/main.ts` title → run music chain |
| `src/gameplay/movement.ts` | grid step + entity collision | `src/main.ts` input handler |
| `src/ui/hud.ts` | party strip, compass, command rail, pack overlay | `src/main.ts` HUD render |
| `src/render/raycaster.ts` | `renderer.render(ctx, view, options)` — raycast + sprite billboard pass | `src/main.ts` `render()` |
| `src/content/slice.ts` | `PORTRAIT_URLS`, `portraitUrl(characterId)` — character ID → portrait map | `src/main.ts` / `src/ui/hud.ts` |

### How to wire a new module

1. Write the module under its persona's ownership area with a typed export (a function, class, or constant map).
2. Import it in `src/main.ts` only where it is consumed (loop, input handler, or snapshot).
3. Register experimental work behind a feature flag (for example an instrumentation hook gated by a build-time or runtime flag).
4. Add tests (Vitest unit or Playwright-BDD scenario) before wiring into the hot path.
5. Run `scripts/gate.sh`; if the module touches gameplay, UI, or e2e files, run BDD too.
6. Update docs (`AGENTS.md` ownership table if the area moved, `CHANGELOG.md` if user-visible) in the same cluster, ordered per the commit protocol.

### Worked wiring example (from the tree)

`src/systems/assets.ts` exports `assetUrl` (base-path-aware asset helper) with unit tests; `src/main.ts` imports it for texture loading; `CHANGELOG.md` records it under `[Unreleased] → Added`. `window.__arborea.snapshot()` is kept in `main.ts` for BDD backward compatibility after the `createGame(container)` refactor.

### Where the frame loop lives

`src/main.ts` `loop(now)` (~line 425), started in `beginRun()` (~line 544):

```
elapsedSeconds = Math.max(0, (now - loopStart) / 1000);
update();
render();
rafId = requestAnimationFrame(loop);
```

`now` is the DOMHighResTimeStamp from rAF; `loopStart` is captured via `performance.now()`. `update()` (~line 435) does realtime enemy AI (movement + damage) + HUD facing — game-state work. `render()` (~line 502) calls `renderer.render(ctx, view, options)` — the raycaster + sprite billboard pass. Any instrumentation hook (for example a frame-metrics recording flag) wraps `update()` and `render()` inside `loop(now)`, cleared each frame, gated behind a flag for production. The hook extends the existing `window.__arborea.snapshot()` pattern with a read-only metrics surface (`window.__arborea.metrics`); UI overlay is out of scope.

## ADRs

| Rule | Detail |
|---|---|
| Location | `docs/adr/`; template at `docs/adr/0000-template.md`; index at `docs/adr/README.md`. |
| Filename | `NNNN-short-decision-title.md`, zero-padded to four digits. |
| Header | `# NNNN: Short decision title` followed by `- Date: YYYY-MM-DD` and `- Status: Proposed \| Accepted \| Superseded by ADR-NNNN`. |
| Sections | `## Context`, `## Decision`, `## Consequences` (with `### Positive` and `### Negative` subsections), `## Alternatives considered`, `## Validation`. |
| Field-by-field guidance | |
| Context | Describe the situation, constraints, and why a decision is needed. Keep it factual; cite existing ADRs, code locations, or tracker items that motivate it. No speculation about outcomes. |
| Decision | State the decision in one or two sentences, active voice: "We will ..." |
| Consequences → Positive | What becomes easier as a result. Concrete, not aspirational. |
| Consequences → Negative | What becomes harder, or what we are giving up. Honest about trade-offs. |
| Alternatives considered | Each option named with a reason it was not chosen (at minimum the "do nothing" option if realistic). |
| Validation | How we will know the decision still holds, or what would trigger a revision. Include a concrete check or trigger condition (for example a gate command, a test count, or a date to revisit). |
| When to write | Record significant technical or product choices (decisions, revisions, supersessions) — choices that affect architecture, ownership, or contracts. Not for every small change. |
| Immutability | Once accepted, amend an ADR only with a new ADR that supersedes it; never edit an accepted ADR in place. |
| Owned by | Integrator writes/places ADRs; `build` never writes them. |

### Real Arborea ADRs to cite

- `docs/adr/0013-logical-work-cluster-commits.md` — logical work cluster commits (Accepted, 2026-12-21): one intent per commit, Conventional Commits, per-commit verification gates, push at cluster boundaries.
- `docs/adr/0016-thin-delegator-build-agent.md` — thin-delegator build agent with path-scoped persona subagents (Accepted, 2026-12-22): `build` edits only `HANDOFF.md` and `docs/work-tracker.md`; implementation units route to persona subagents; `scripts/gate.sh` is the verification gate.
- `docs/adr/0017-gpu-generated-game-assets.md` — GPU-generated sprites and textures through fixed recipes (Accepted, 2026-12-23): `scripts/asset-recipes.py run <job>`; portrait endpoint only for companion faces.

### Worked ADR example (shape, not content)

Following `docs/adr/0000-template.md`:

```
# NNNN: Short decision title

- Date: YYYY-MM-DD
- Status: Proposed | Accepted | Superseded by ADR-NNNN

## Context

Describe the situation, constraints, and why a decision is needed.

## Decision

State the decision in one or two sentences. Use active voice: "We will ..."

## Consequences

### Positive

- What becomes easier.

### Negative

- What becomes harder or what we are giving up.

## Alternatives considered

- Option A — why it was not chosen.
- Option B — why it was not chosen.

## Validation

How we will know the decision still holds, or what would trigger a revision.
```

## CHANGELOG

| Rule | Detail |
|---|---|
| Format | Keep a Changelog + Semantic Versioning. |
| Location | `CHANGELOG.md` at repo root. |
| Until first release | Everything stays under `[Unreleased]`; sections: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`. |
| When to update | After user-visible, tooling, dependency, or fixed-bug changes. Docs-only changes that document a shipped change ride along in the same cluster. |
| Owned by | Integrator (`docs/library/integrator.md` scope). `build` commits but does not author changelog entries. |

### Section guidance

- `Added` — new user-visible features, commands, tests, or tooling (for example a new Gherkin story, a new HUD panel, a new gate script).
- `Changed` — modifications to existing behavior, ownership, or config (for example `src/main.ts` refactor, AGENTS.md rule update, ADR added).
- `Deprecated` — soon-to-be-removed APIs or behavior; rare in pre-release.
- `Removed` — deleted APIs, commands, or files.
- `Fixed` — bug fixes (user-visible or tooling).
- `Security` — credential or dependency security changes (rare; `AGENTS.md` working rule 5 covers credential forwarding).

### Changelog + commit coupling

Every user-visible cluster commit has a matching CHANGELOG entry in the same cluster, ordered last per `docs/commit-protocol.md` §3 (docs, indexes, ADRs, CHANGELOG updates reference the above). A docs-only cluster (for example placing a research note) still gets a link-resolution check — no build required, but relative links must resolve.

### Real Arborea CHANGELOG entries to mirror

- `docs/commit-protocol.md` entry (Added, `[Unreleased]`): commit protocol in `docs/commit-protocol.md`; group work into logical clusters, Conventional Commit messages, per-commit verification gate, dependency ordering, push-at-boundary cadence; wired into `AGENTS.md` working rule 11.
- ADR 0013 / 0014 entries (Added): ADRs recorded under `[Unreleased] → Added` with their ADR numbers and titles.
- `src/main.ts` factory refactor (Changed): `src/main.ts` refactored from auto-running module to a `createGame(container)` factory; nothing runs at module import; `window.__arborea.snapshot()` kept for BDD backward compatibility.
- Gate workflow entry (Added): CI gate workflow on every push to `main` and on pull requests; the pre-commit hook skips BDD when no runtime or e2e files are staged.

## Commit conventions

| Rule | Detail |
|---|---|
| One intent per commit | Each commit has a single purpose; do not bundle unrelated changes. If describing a commit needs "and", it is at least two clusters. |
| Conventional Commits | `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, `style:`, `perf:`, etc. Format: `<type>(<scope>): <subject>`. |
| Scope | The area — `lore`, `raycaster`, `ui`, `audio`, `bdd`, `tooling`, `adr`, etc. Omit only when truly repo-wide. |
| Subject | Imperative mood, lowercase, ≤ 72 chars, no trailing period. Describe the cluster's intent, not the file list. |
| Body (optional, wrap at 72) | Why the cluster exists and what changed at cluster level. Bullets fine; do not enumerate every file. |
| Footer (optional) | `Refs: docs/adr/XXXX-...`, `Closes #N`, and `BREAKING CHANGE: ...` (or `!` after type/scope) for breaking changes. |
| Gate before each commit | `npm test`, `npm run test:bdd`, `npm run build` all green before committing; never a red tree. Docs/content-only changes need a link-resolution gate instead of a build. |
| Push at cluster boundaries | Push after every cluster commit once its gate has passed; `build` is the only agent that pushes. Never leave `[ahead N]` across a session boundary. |
| Who commits | Only `build` commits and pushes; subagents never commit, push, stage, stash, or switch branches. |

### Cluster ordering (from `docs/commit-protocol.md` §3)

Commit in dependency order so every commit leaves the tree green:

1. scaffolding / config / tooling
2. data and content (maps, lore, scenarios, characters)
3. logic (gameplay, systems, render)
4. tests for the above (or interleaved TDD-style: failing test commit → green implementation commit, each individually green)
5. docs, indexes, ADRs, CHANGELOG updates that reference the above

If a cluster cannot stand alone green, merge it into the cluster it depends on or reorder. Never commit a red tree "temporarily".

### Cluster discovery (from `docs/commit-protocol.md` §2)

Before staging anything:

1. Inventory: `git status --short` and `git diff --stat` (include untracked files).
2. Label every file/hunk with an intent: `feat` | `fix` | `docs` | `refactor` | `test` | `chore` | `perf` | `style`.
3. Group by intent × area. Persona ownership areas (`lore`/content, `render`, `ui`, `audio`, `tests`, `tooling`) are a good area proxy.
4. Cross-cluster files: if one file serves two clusters (e.g. an index page), split it with `git add -p`, or put the shared file in the last commit of the group and say so in its body.
5. Write the cluster list down before the first `git add`. Expected output: 1–7 clusters for a typical session; more means the session was too broad.

### Size and atomicity

- Soft cap: ~400 changed lines or ~10 files per cluster. Bigger content batches split by sub-area (one cluster per island region).
- No drive-by refactors or reformatting mixed into logic commits — those are their own `refactor:` / `style:` clusters, committed before or after, never inside.
- No WIP/`fixup!`/`squash!` commits on shared branches; clean them up locally before pushing.
- Generated artifacts are not committed unless the change that produced them is also committed.

### Real Arborea commit examples to mirror

- `docs(lore): add detailed per-island scenario pages` — one scenario page per island (opening, history, keyed locations, beats, hazards, hooks) so slice authoring has a single source of truth.
- `fix(bdd): stop island scenario test from reading stale ISLAND_SCENARIOS` — targeted fix with a conventional-commit type and scope.

## Roadmap

| Rule | Detail |
|---|---|
| Location | `docs/plans/roadmap.md`. |
| Format | Stage-by-stage; each stage pairs visual milestones (see in browser) with technical milestones (codebase gains). |
| Columns | Stage, Visual, Technical, Work IDs, Status (`planned` \| `in-progress` \| `done` \| `blocked`). |
| Done definition | A stage is done only when both tracks are complete and verified (`npm test`, `npm run test:bdd`, `npm run build` all green). |
| Order | Stages are executed in order; do not start stage N+1 until stage N is committed and pushed. |
| Work IDs | Related entries from `docs/work-tracker.md`. |
| Cut list | Sacred — if something is not in the current stage's milestones, it goes to a later stage; do not sneak it in. |
| Stage transition log | Record date, from → stage, and trigger in the roadmap's transition log. |

### Visual + Technical pairing

Each roadmap stage has two tracks, and both are required:

| Track | Meaning | Example (Stage 0 — Foundation) |
|---|---|---|
| Visual | What a human can see in the browser at the end of the stage. | First-person grid view, walls, floor, ceiling; movement W/A/S/D; turning; wall collision; five-slot party strip with one active portrait; compass ribbon; Wretch billboard sprite. |
| Technical | What the codebase gains (modules, systems, tests, assets). | `src/gameplay/movement.ts` — grid step, entity collision; `src/ui/hud.ts` — party strip, compass, command rail; sprite atlas pipeline; 55 Vitest + 34 Playwright-BDD tests passing; Vite build green. |

A stage is not done if only one track is complete. The integrator updates `CHANGELOG.md` and `docs/work-tracker.md` when a stage starts or ends, and records the transition in `HANDOFF.md`.

### Rules for the Planner (from `docs/plans/roadmap.md`)

1. One stage at a time. Do not mark stage N+1 as `in-progress` until stage N is `done` and pushed.
2. Visual + Technical both required. A stage is not done if only one track is complete.
3. Update the tracker. When a stage starts, mark its work items as `in-progress` in `docs/work-tracker.md`. When done, mark them `done`.
4. Record stage transitions. Update `HANDOFF.md` and the "Next session" section of `docs/work-tracker.md` when a stage begins or ends.
5. Cut list is sacred. If something isn't in the current stage's milestones, it goes to a later stage — do not sneak it in.

### Real Arborea roadmap stages

- Stage 0 — Foundation (done): first-person raycaster view in Saltwatch with movement, turning, collision, party strip HUD, compass, procedural sprite atlas with one enemy and one pickup.
- Stage 1 — Title Screen & Save/Load (planned): title screen overlay with Play/Load, intro music, save confirmation after key events.
- Stage 2 — Island Travel & World Chart (planned): archipelago map with discovered islands, island selection, day/night tinting.
- Stage 3 — Real-Time Combat (planned): real-time combat loop, attack timing, damage, pack item use during combat.
- Stage 4 — Companions & Recruitment (planned): companion portraits in all five party slots, recruitment dialog, character sheet overlay.
- Stage 5 — Magic & Resonance System (planned): cast bar overlay, quick slot glyphs (Q/E/R), spell visual effects.
- Stage 6 — Equipment & Armor (planned): equipment slots in character sheet, item icons in inventory grid.
- Stage 7 — Polish & Alpha Release (planned): full game loop integrated, `v0.1.0-alpha.1` tag, GitHub Pages deploy green.

## Common pitfalls

| Pitfall | Why it breaks the tree |
|---|---|
| Bundling "docs + code" in one commit without an "and" test | If describing the commit needs "and" (e.g. "added scenarios *and* fixed the BDD test"), it is at least two clusters — split them. |
| Editing an accepted ADR in place | ADRs are immutable once accepted; amend only with a new ADR that supersedes it. |
| Leaving `[ahead N]` across a session boundary | Unpushed commits are invisible to other checkouts; `HANDOFF.md` would claim work that never left the machine. Push at every cluster boundary. |
| Committing a red tree "temporarily" | Every commit must leave the tree green; never commit red, even as a placeholder. |
| Adding game logic to `src/main.ts` | `main.ts` is the wiring hub only; per-frame logic belongs in persona-owned modules. |
| Per-frame allocations in hot paths | Ring-buffer or preallocate scratch memory; never allocate per frame in the raycaster, render, or input sampling. |
| Skipping the link-resolution gate on docs-only changes | Even docs-only clusters need relative links to resolve; no build required, but links must be valid. |
| Sneaking cut-list items into the current stage | Roadmap cut lists are sacred; out-of-scope items go to a later stage. |

## Integrating research notes

Persona subagents (for example the developer) may deliver research notes that describe a design without changing code. The integrator owns `docs/research/` and places these verbatim, with title + body intact, under `docs/research/<topic>.md`. The note's own "Status" and "Owner" lines are preserved; the integrator does not rewrite the developer's content. After placement:

1. Verify the file renders as Markdown and all relative references resolve.
2. Add a reference to the note in the owning library page or index (`docs/library/0000-index.md`) under Related links or a "Research notes" row.
3. Keep Sources consistent — cite only real, in-repo documents or canonical external URLs (MDN for browser APIs); do not fabricate URLs.
4. Do not implement the research unless a separate brief authorizes it; research notes are proposals, not implemented features.

### Research note placed under this unit

`docs/research/performance-metrics.md` — developer-delivered frame-loop recording design (PerformanceObserver, performance.mark/measure, ring buffer, draw-call counters, thresholds, ordered optimization plan). Status: research note, not implemented. Owner: developer writes the design; integrator reviews/places the doc.

## Arborea conventions

- Integrator owns `docs/` except `docs/lore/**`; this library lives under `docs/library/`.
- `build` cannot edit `docs/` — the integrator subagent is the owner.
- `AGENTS.md` is the source of truth for ownership and permissions; a permission denial means the unit was mis-routed — split it, never widen.
- `docs/work-tracker.md` holds work items, next-session claims, and stage status; `HANDOFF.md` holds the rolling session state.
- `scripts/gate.sh` prints a short summary and the log path; run it before reporting done.
- Gate usage: `scripts/gate.sh` (all three steps, stop at first failure), `scripts/gate.sh unit` (npm test only), `scripts/gate.sh bdd` (npm run test:bdd only), `scripts/gate.sh build` (npm run build only), `scripts/gate.sh --all` (run every step even after a failure). Logs write to `${TMPDIR:-/tmp}/arborea-gate`; `GATE_LOG_DIR` and `GATE_TAIL` override location and tail length.
- All art, text, and audio are original — Arborea borrows mechanics and mood from *Ishar 2*, never names, story, maps, or assets (content-originality rule).
- Status of this page: drafted (deep reference; see `docs/library/0000-index.md` for page statuses).

## Sources

- [Arborea playbook (`AGENTS.md`)](AGENTS.md) — repo-internal; ownership, permissions, commit rules, working rules.
- [Commit protocol (`docs/commit-protocol.md`)](docs/commit-protocol.md) — repo-internal; one intent per commit, Conventional Commits, cluster ordering, gate and push cadence.
- [ADR template (`docs/adr/0000-template.md`)](docs/adr/0000-template.md) — repo-internal; ADR format and field structure.
- [ADR index (`docs/adr/README.md`)](docs/adr/README.md) — repo-internal; full ADR list with statuses.
- [ADR 0013 (`docs/adr/0013-logical-work-cluster-commits.md`)](docs/adr/0013-logical-work-cluster-commits.md) — repo-internal; logical work cluster commits.
- [ADR 0016 (`docs/adr/0016-thin-delegator-build-agent.md`)](docs/adr/0016-thin-delegator-build-agent.md) — repo-internal; thin-delegator build agent.
- [ADR 0017 (`docs/adr/0017-gpu-generated-game-assets.md`)](docs/adr/0017-gpu-generated-game-assets.md) — repo-internal; GPU-generated game assets contract.
- [Roadmap (`docs/plans/roadmap.md`)](docs/plans/roadmap.md) — repo-internal; stage-by-stage plan with visual + technical pairing.
- [CHANGELOG.md](CHANGELOG.md) — repo-internal; Keep a Changelog + SemVer, everything under `[Unreleased]` until first release.
- [Gate script (`scripts/gate.sh`)](scripts/gate.sh) — repo-internal; full verification gate (unit + BDD + build).
- [Work tracker (`docs/work-tracker.md`)](docs/work-tracker.md) — repo-internal; work items, next-session claims, stage status.
- [Handoff (`HANDOFF.md`)](HANDOFF.md) — repo-internal; rolling session state.
