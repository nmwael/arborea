# QA best practices — Arborea

Date: 2026-12-24

Status: drafted

Advice for the QA engineer persona. Covers Vitest, Playwright-BDD, Gherkin stories, flaky-test handling, isolation, the BDD→Vitest port (ADR 0018), throttled headless Chrome timeouts, and snapshot-based visual sign-off. Owns `tests/**`, `e2e/**`, `playwright.config.ts`.

## TL;DR

- Test user-visible behavior; avoid implementation details (function names, CSS classes).
- Keep tests isolated; each test independent with its own storage/state; use `beforeEach` hooks.
- Split unit vs BDD by what needs a real browser: Vitest + happy-dom for pure logic, Playwright-BDD for real-time/canvas/audio.
- Use web-first locators (`getByRole`, `getByLabel`, `getByPlaceholder`) and auto-waiting; web-first assertions; retries for flaky tests with root-cause investigation.
- Headless Chrome throttles `requestAnimationFrame` to ~0.126–0.15x real time — increase timeouts, space Enter keypresses, wait for damage ticks.
- Visual sign-off via `scripts/snap.mjs` (before/after shots; sign-off: visual items).
- `npm test`, `npm run test:bdd`, and `npm run build` must all be green before commit; never weaken a scenario.

## Vitest unit layer (pure logic, headless, fast)

| Rule | Detail |
|---|---|
| Pure logic in `tests/` | Movement, turning, collision, attack, pack, audio lock/mute, HUD snapshot logic, and title behaviour go here as discrete Vitest scenarios. |
| Factory pattern | Tests build the game via `createGame(container)` exported from `src/main.ts`; each test gets a fresh instance (ADR 0018). |
| Container-injected | `createGame(container)` takes a DOM container element; nothing auto-runs at module import, so Vitest can construct and dispose games per test without real-DOM side effects. |
| No implementation details | Assert on behaviour (player moved one tile, enemy is solid, damage applied), not on function names, CSS classes, or internal state shape. |
| Fast and headless | Vitest runs with happy-dom; no browser or dev server needed for the unit layer. |
| happy-dom only for DOM needs | Use happy-dom only when a scenario genuinely needs DOM APIs; prefer pure-JS assertions where possible. |
| Discrete scenarios only | Real-time enemy move/damage ticks, canvas pixel/resize assertions, and `/dev/audio.html` stay in Playwright-BDD (they need the live clock/canvas). |
| Dispose per test | Call `game.dispose()` in `afterEach` (or construct fresh in `beforeEach`) so no state leaks between unit tests. |

`createGame(container)` returns a `GameAPI` (`start`, `snapshot`, `keydown`, `setElapsed`, `tick`, `render`, `dispose`). Tests call `dispose()` in `afterEach` or rely on `beforeEach` to construct a fresh instance, keeping each test independent.

### Example shape (conventions, not copied APIs)

```ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";

describe("movement", () => {
  let game: GameAPI;
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement("div");
    game = createGame(container);
  });

  afterEach(() => game.dispose());

  it("moves the player one tile forward", () => {
    game.keydown("ArrowUp");
    expect(game.snapshot().playerTile).toEqual([x, y - 1]);
  });
});
```

Do not copy the names above into real tests; they illustrate the `createGame`-driven, container-injected pattern. Real scenario names come from the Gherkin stories being ported.

## Playwright-BDD (real-time / canvas layer)

| Rule | Detail |
|---|---|
| Gherkin stories in `e2e/features/` | Player-visible scenarios (movement, entity collision, range combat, portrait damage, pack item use) written as `.feature` files and executed with Playwright-BDD against the Vite dev server (ADR 0009). |
| Web-first locators | Prefer `getByRole`, `getByLabel`, `getByPlaceholder`; avoid brittle CSS selectors and text that can change. |
| Auto-waiting | Rely on Playwright's auto-waiting for actions and assertions; do not add arbitrary `waitForTimeout` or sleeps. |
| Real-time only | Reserve Playwright-BDD for scenarios that need the live browser clock / real-time canvas (combat ticks, monster movement, `/dev/audio.html`, canvas resize). |
| Step definitions thin | Step definitions live in `e2e/` step files and delegate to page helpers; keep them thin, no assertion logic inlined across many steps. |
| Auto fixture on errors | The BDD auto fixture fails any scenario with unexpected console or page errors (ADR 0009). |

### Locator hygiene

Prefer role/label/placeholder-based locators over CSS classes or stable-but-brittle text:

- `page.getByRole("button", { name: /pack/i })` — semantic, survives restyling.
- `page.getByLabel("Health")` — tied to accessible names, not class names.
- `page.getByPlaceholder("Enter save name")` — input intent, not markup.

Avoid: `.css-class`, `text="exact copy that changes with design passes"`, or deep descendant chains that break when the DOM is rearranged.

### From Gherkin to step definition

A scenario step maps to one thin step definition that delegates to a page helper:

```gherkin
Given the player is at the campfire
When the player presses Enter to rest
Then the player's health is restored
```

```ts
// e2e/steps/campfire.steps.ts (shape only)
Given("the player is at the campfire", async ({ page }) => {
  await helpers.goToCampfire(page);
});

When("the player presses Enter to rest", async ({ page }) => {
  await page.keyboard.press("Enter");
  await helpers.waitForHealthRestored(page);
});

Then("the player's health is restored", async ({ page }) => {
  await expect(page.getByRole("status", { name: /health/ })).toContainText("restored");
});
```

Keep step definitions at one helper call plus, at most, one assertion. Page helpers (in `e2e/`) hold the locators and waiting logic so step files stay readable.

## Gherkin authoring

| Rule | Detail |
|---|---|
| Player-readable | Scenarios describe what a player does and sees, using Given/When/Then in plain language. |
| One intent per scenario | Each scenario covers one behaviour; combine related setup via `beforeEach`/`Background`, not by chaining multiple intents into one scenario. |
| Given/When/Then shape | Given sets state, When is the player action, Then is the observable outcome. |
| Step definitions thin | Step definitions delegate to page helpers; a step should be one call to a helper plus, at most, one assertion. |
| No implementation leakage | Do not reference canvas coordinates, CSS classes, or internal function names in `.feature` text; keep it at the player's level of abstraction. |
| Deterministic state | Each scenario resets game state (via `window.__arborea.snapshot()` hooks or fresh page) so scenarios do not depend on execution order. |
| Background for shared setup | Use `Background` only for setup common to every scenario in the feature (e.g. opening the game); keep it short so each scenario's intent stays clear. |

### Example scenario (conventions only)

```gherkin
Feature: Pack item use

  Scenario: Using a healing item restores health
    Given the player has a healing draught in the pack
    When the player uses the healing draught
    Then the player's health is restored
```

Do not copy this text into real features; scenario wording comes from the behaviour being specified.

## Flaky-test handling

| Rule | Detail |
|---|---|
| Isolate state | Each test is independent with its own storage/state; use `beforeEach` hooks to reset. |
| No shared storage | Tests must not leak `localStorage`/`sessionStorage` between runs; clear storage per test/page. |
| Retries with investigation | Configure retries (Playwright `test.retries`) for genuinely flaky tests, but investigate the root cause rather than leaving retries permanent. |
| Auto-waiting + assertions | Use web-first assertions and Playwright auto-waiting to reduce timing-dependent flakiness; avoid polling loops. |
| Throttled-headless allowance | In headless Chrome `requestAnimationFrame` runs at ~0.126–0.15x real time (HANDOFF.md). Increase timeouts, space Enter keypresses, and wait explicitly for damage ticks instead of assuming real-time pacing. |
| Retry is a signal, not a fix | A retry that keeps passing means the test needs a timeout/locator fix, not a permanent retry count. |

### Root-cause workflow for a flaky test

1. Reproduce locally by running the failing scenario repeatedly (`--retries 0` to surface it).
2. Check whether the failure is timing-related (animation frame throttled, keypress burst, network tick) or state-related (leaked `localStorage`, shared page).
3. Fix the cause: add auto-waiting, raise the timeout, space inputs, or reset state in `beforeEach`.
4. Only if the cause cannot be eliminated, add a temporary `test.retries` with a comment linking to the investigation issue.
5. Re-run the gate (`scripts/gate.sh`) to confirm the scenario passes deterministically.

## Isolation

| Rule | Detail |
|---|---|
| Independent tests | Each test sets up its own game instance/page and state; no test depends on another having run first. |
| Own storage/state | Give each test its own container/storage; reset in `beforeEach`; dispose games after each test. |
| Control only what you own | Do not assert on third-party library internals; only Arborea code and behaviour. |
| Per-test pages in BDD | Each Playwright-BDD scenario gets a fresh page/context; do not share storage or logged-in state across scenarios. |
| Vitest per-test instances | `createGame(container)` gives each unit test a fresh game; `afterEach` disposes it so `snapshot()` and `keydown()` never see another test's mutations. |

### Isolation anti-patterns to avoid

- Two Vitest tests sharing one `game` instance declared at module scope.
- A BDD scenario assuming the pack contents left by a previous scenario.
- Asserting on `window.__arborea` internals instead of the public `snapshot()` shape.
- Reading `localStorage` written by a real player session inside a unit test.

## Timeout handling for throttled headless Chrome

Headless Chrome in this container throttles `requestAnimationFrame` to roughly **0.126–0.15x real time** (see HANDOFF.md "Open questions / risks"). A combat or damage-tick scenario that takes seconds in real time can take minutes under test.

| Situation | Guidance |
|---|---|
| Damage-tick / enemy-move scenarios | Wait for the tick to complete via the game API snapshot or a visible state change, not via `waitForTimeout`. If a timeout is unavoidable, raise it generously (e.g. several times the real-time expectation). |
| Enter keypress spacing | Space out `Enter` keypresses (title dismiss, menu confirm) so the throttled frame loop has time to process each input before the next arrives. Do not burst keypresses back-to-back. |
| `waitForTimeout` | Avoid arbitrary `waitForTimeout`. Prefer `waitForFunction`/auto-waiting on an observable condition; fall back to a raised timeout only when no condition is observable. |
| Playwright `test.retries` | Keep retries low and timeouts high; retries multiply total wall-clock time under throttling. |
| BDD scenario runtime | Expect 3–4 minutes per slow damage-tick scenario in this container; passes deterministically but slowly, not a code bug (HANDOFF.md). |

## BDD→Vitest port (ADR 0018)

ADR 0018 establishes a two-layer test strategy: Vitest + happy-dom for discrete logic, Playwright-BDD for real-time/canvas/audio.

| What | Where | Why |
|---|---|---|
| Movement, turning, collision, attack, pack, audio lock/mute, HUD snapshot, title | `tests/` via Vitest + happy-dom | Fast, deterministic, no browser/dev server. |
| Real-time enemy move/damage ticks, canvas pixel/resize, `/dev/audio.html` | `e2e/features/` via Playwright-BDD | Needs the live clock/canvas/audio context. |

The port is enabled by `createGame(container)` in `src/main.ts`: import-safe, container-injected, nothing auto-runs at import. `window.__arborea.snapshot()` is kept for Playwright-BDD backward compatibility. Discrete BDD scenarios were ported to `tests/game.test.ts` under Vitest; real-time behaviour remains in Playwright-BDD.

### When to port a BDD scenario to Vitest

Port a scenario when it:
- Verifies discrete game behaviour (one input → one observable state change).
- Does not need canvas pixels, real-time enemy ticks, or audio context.
- Can be driven through `createGame(container)` + `keydown`/`setElapsed`/`tick`.

Keep a scenario in Playwright-BDD when it:
- Asserts on canvas rendering, pixel output, or resize behaviour.
- Depends on real-time enemy move/damage loops tied to the frame clock.
- Tests `/dev/audio.html` or Web Audio behaviour.

## Visual sign-off (scripts/snap.mjs)

| Rule | Detail |
|---|---|
| Tool | `scripts/snap.mjs` captures screenshots of the running game for feedback and sign-off. |
| Usage | `node scripts/snap.mjs` (game view at 1280x720); `--view all` for game/map/pack; `--size`, `--query`, `--label`, `--out`, `--url`, `--title` options. |
| Before/after shots | Use `/feedback` to capture before and after screenshots for visual items; sign-off is recorded as "sign-off: visual" on the tracker item. |
| Boots its own server | Starts its own Vite dev server unless `--url` is given; boots Chromium via Playwright and waits for `window.__arborea` and atlas readiness. |
| Dismisses title | Presses `Enter` to leave the title screen unless `--title` is passed. |

### Visual sign-off workflow

1. Capture a "before" shot of the current state with `scripts/snap.mjs --label before`.
2. Implement the change.
3. Capture an "after" shot with the same `--view`/`--size`/`--query` so the two are directly comparable.
4. Attach both to `/feedback`; the human reviews and marks the tracker item "sign-off: visual".
5. Do not treat visual similarity as a substitute for a green gate — the code must still pass `npm test`, `test:bdd`, and `build`.

## Arborea conventions

- `npm test` runs Vitest (`vitest run`); `npm run test:bdd` runs `bddgen && playwright test`.
- BDD scenarios are retained for real-time/canvas scenarios; Vitest covers discrete logic (ADR 0018).
- Gate runs `npm test`, `npm run test:bdd`, and `npm run build` before every commit; never a red tree (`scripts/gate.sh`).
- Screenshots for visual sign-off use `scripts/snap.mjs` (via `/feedback`).
- QA owns `tests/**`, `e2e/**`, `playwright.config.ts`.
- Never weaken a scenario to make it pass; fix the behaviour or the test, not the expectation.
- Commit conventions: one intent per commit, Conventional Commit messages, gate before each commit (see `docs/commit-protocol.md`).
- This page is advice only; the source of truth for ownership and permissions is `AGENTS.md`.

## Sources

- [Playwright — Best practices](https://playwright.dev/docs/best-practices)
- [Playwright — Test retries](https://playwright.dev/docs/test-retries)
- [MDN — requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/window/requestAnimationFrame)
- [happy-dom](https://github.com/capricorn86/happy-dom) — lightweight DOM environment for Vitest unit tests
- [Arborea ADR 0018 — Vitest + happy-dom port](docs/adr/0018-vitest-happy-dom-port.md) (repo-internal)
- [Arborea ADR 0009 — BDD with Gherkin](docs/adr/0009-bdd-with-gherkin.md) (repo-internal)
- [Arborea AGENTS.md — gate and test rules](AGENTS.md) (repo-internal)
- [Arborea HANDOFF.md — throttling, timeouts, Enter spacing, damage-tick waits](HANDOFF.md) (repo-internal)
- [Arborea scripts/gate.sh — verification gate](scripts/gate.sh) (repo-internal)
- [Arborea scripts/snap.mjs — visual sign-off screenshots](scripts/snap.mjs) (repo-internal)
