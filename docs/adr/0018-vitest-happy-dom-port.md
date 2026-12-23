# 0018: Vitest + happy-dom unit layer for discrete game behavior, complementing Playwright-BDD

- Date: 2026-12-23
- Status: Accepted

## Context

Playwright-BDD scenarios (ADR 0009) verify browser behavior but are slow and flaky
(real browser + dev server + real-time enemy ticks). Discrete logic scenarios
(movement, turning, collision, attack, pack, audio lock/mute, HUD, title) can run
faster and more deterministically under Vitest + happy-dom, but `src/main.ts`
previously auto-ran at import and touched the real DOM, so it could not be used
by Vitest unit tests without side effects.

## Decision

Refactor `src/main.ts` to export `createGame(container): GameAPI` (start, snapshot,
keydown, setElapsed, tick, render, dispose) with nothing auto-running at module
import, keeping `window.__arborea.snapshot()` for Playwright-BDD backward
compatibility. Port discrete BDD scenarios to `tests/game.test.ts` under Vitest +
happy-dom. Real-time enemy move/damage ticks, canvas pixel/resize assertions, and
the `/dev/audio.html` page stay in Playwright-BDD.

## Consequences

### Positive

- Discrete game behavior runs fast and deterministically under Vitest + happy-dom,
  without a browser or dev server.
- Flakiness from real-time enemy ticks is isolated to Playwright-BDD only.
- `createGame` is container-injected and import-safe, so Vitest can construct and
  dispose games per test.
- Playwright-BDD keeps its existing `window.__arborea.snapshot()` hook unchanged.

### Negative

- The real-time enemy move/damage loop remains coupled to the frame clock under test
  (`tick`/`setElapsed` drives it deterministically), so real-time behavior still
  requires Playwright-BDD.
- Two test layers (Vitest + Playwright-BDD) must both be kept green via the gate.

## Alternatives considered

- Keep auto-running `src/main.ts` and run discrete scenarios only in Playwright-BDD:
  rejected because browser-based runs are slow and flaky for pure logic.
- Use JSDOM instead of happy-dom: rejected because happy-dom is lighter and faster
  for DOM-dependent unit tests.
- Split `src/main.ts` into a headless logic module plus a DOM module: rejected as
  over-engineering for this slice; `createGame(container)` satisfies both layers.

## Validation

- `npm test` runs unit tests including `tests/game.test.ts`.
- `npm run test:bdd` runs Playwright-BDD (real-time/canvas/audio.html scenarios).
- `scripts/gate.sh` runs both layers; a red tree blocks commits.
