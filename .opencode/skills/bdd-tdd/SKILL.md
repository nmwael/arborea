---
name: BDD TDD workflow
description: Drive Arborea work from Gherkin stories and failing tests. Use when adding or changing player-visible behavior, renderer logic, or fixing a bug.
---

# BDD / TDD workflow

## When to use

Use for every behavior change: new mechanics, rendering, HUD, input, audio, content rules, and bug fixes. Do not write production code before a failing scenario or unit test describes the behavior.

## Steps

1. **Write the story first.** Add or update a `.feature` file under `e2e/features/` using the `gherkin-stories` skill. Describe player-visible behavior in Given / When / Then language, not implementation details.
2. **Add step definitions.** Implement missing steps in `e2e/steps/` using the fixtures in `e2e/support/fixtures.ts`. Use `snapshot(page)` for observable game state and DOM locators for HUD behavior.
3. **Confirm red.** Run `npm run test:bdd` and check the new scenario fails for the right reason. For pure logic (projection, occlusion, collision, atlas parsing, palette), write a Vitest test in `tests/` first and run `npm test` to see it fail.
4. **Implement the minimum.** Keep production code typed and small. Export pure functions from `src/**`; leave `src/main.ts` wiring to the director persona.
5. **Confirm green.** Re-run the failing test until it passes. Then run `npm test`, `npm run test:bdd`, and `npm run build`.
6. **Refactor.** Remove duplication and per-frame allocations while tests stay green. Never weaken a scenario or delete an assertion to make it pass; change the story deliberately if requirements changed.

## Conventions

- Feature files: `e2e/features/<area>.feature`.
- Step definitions: `e2e/steps/<area>.steps.ts`; shared helpers and fixtures in `e2e/support/`.
- Unit tests: `tests/<module>.test.ts`.
- Browser scenarios use Playwright-BDD with Chromium; the config starts the Vite dev server automatically.
- Every scenario must be deterministic: fixed viewport, fresh page per scenario, `expect.poll` instead of fixed sleeps where state is involved, and no reliance on wall-clock timing.
- The auto `browserErrors` fixture fails a scenario on any console error or page error. Fix the cause; do not filter it out.
- Screenshots and traces in `test-results/` are review artifacts, not pass/fail assertions.
- Rendering scenarios may sample canvas pixels for sprite palette colors; state scenarios should read `window.__arborea.snapshot()`.

## Commands

- `npm run test:bdd` — generate Playwright tests from Gherkin and run them.
- `npm test` — run Vitest unit tests.
- `npm run build` — typecheck and production build.

## Success criteria

- Each new behavior has a failing-first Gherkin scenario or unit test that now passes.
- No skipped or weakened scenarios.
- `npm test`, `npm run test:bdd`, and `npm run build` all pass.
