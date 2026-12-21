# Intro screen plan — title, Play/Load, and intro music

Status: planned. Implementation begins after the generated-portrait
cluster lands (keep the tree clean between clusters per the commit
protocol).

## Goal

When the player opens the game, they see a title screen with **Play**
and **Load**; pressing Play starts the run with the Morricone-palette
intro score playing, and Load restores a saved run when one exists.

## What already exists

- **ADR 0012** — procedural music scores with a Morricone palette
  (`src/audio/scores.ts`): the `intro` score (lonesome whistle, twangy
  guitar, drums, trumpet) chains into the looping `exploration` score.
- **ADR 0011** — gesture-gated Web Audio engine (`src/audio/engine.ts`)
  with ambience, mute, and the `music` bus.
- `src/main.ts` boots straight into the Saltwatch slice: no title
  screen, no save/load (save/load was deferred in
  `docs/plans/early-alpha-release.md`).

## Decisions

1. **Title screen is a DOM overlay** (`src/ui/title.ts` + styles), not
   canvas — keyboard-first and accessible like the HUD.
2. **Music on load, as close as the platform allows:** on title load,
   eagerly attempt to create/resume the `AudioContext`. Browsers block
   audible autoplay until user interaction, so when the context stays
   `suspended` the first gesture (Play press / Enter) unlocks it.
   Detection is `audioContext.state === "running"` after the attempt;
   the title screen shows a small hint — *"sound begins with Play"* —
   while locked.
3. **Save/load is a single slot** with a versioned schema in
   `localStorage` (player pose, sprites remaining, pack, discovered
   tiles, hp, elapsed seconds). Graceful degradation when storage is
   unavailable (private browsing): hide Load, skip saving.
4. **Load is hidden/disabled when no save exists.**
5. **Scope change:** save/load moves from "out of scope for first
   alpha" to in scope. Update `docs/plans/early-alpha-release.md`, add
   an ADR for the save format, and note it in `CHANGELOG.md`.

## Slice

| Piece | Owner | Work |
| --- | --- | --- |
| `src/systems/save.ts` | Developer | Versioned run-state serialize/deserialize; localStorage key; vitest-covered |
| Title screen overlay | UI | `src/ui/title.ts` + styles: Play/Load, arrow/Enter nav, focus + aria labels, dark mood |
| Audio flow | Sound | Eager unlock attempt on title load + gesture fallback; intro score from the title; chaining to exploration preserved |
| Wiring | Director | `src/main.ts`: gate input/render behind title state; Load state from save availability |
| Scenarios | QA | Failing Gherkin first (bdd-tdd), then verify |

## Gherkin outline (QA authors the failing scenarios first)

- Title screen greets the player on load; the world is not interactive yet.
- Play (Enter/click) starts the run and the intro score begins.
- Music starts on load when autoplay is permitted (eager unlock).
- Load restores a saved run (position, pack, hp).
- Load is unavailable when no save exists.
- Unavailable storage degrades gracefully (no crash, Load hidden).

The existing `e2e/features/audio.feature` first-keypress scenario is
rewritten to the new player-visible flow — adjusted, never weakened.

## Cut list (deferred)

- Multiple save slots and save-naming UI.
- Settings screen and audio-preference persistence.
- Cinematic/video intro.
- Touch controls.

## Persona sequence

1. **QA** — failing BDD scenarios (`gherkin-stories`, `bdd-tdd`).
2. **Developer** — `src/systems/save.ts` + unit tests.
3. **UI** — title screen (`game-ui-ux`).
4. **Sound** — eager unlock + title audio flow (`web-audio`).
5. **Director** — `src/main.ts` wiring, ADR, CHANGELOG, gates.
6. **QA** — full verification and playtest.

## Done criteria

- `npm test`, `npm run test:bdd`, `npm run build` green.
- Browser: title → Play → run starts with intro score; reload → Load
  restores the run; no console errors.
- Existing scenarios pass (adjusted where behavior intentionally
  changed).

## Risks

1. The first-keypress audio scenario changes behavior; the title
   screen intercepts the first key.
2. `localStorage` availability varies (private browsing) — degrade,
   never crash.
3. Autoplay policy differs across browsers — eager attempt must be
   silent on failure.
4. Save schema evolution — version field from day one.