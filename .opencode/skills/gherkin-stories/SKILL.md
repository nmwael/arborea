---
name: Gherkin stories
description: Write and review Gherkin feature files and Playwright-BDD steps for Arborea. Use when authoring scenarios, naming steps, or keeping specs player-readable.
---

# Gherkin stories

## When to use

Use before implementing any player-visible change, and when reviewing whether a scenario describes behavior rather than code.

## Feature template

```gherkin
Feature: Short player capability
  As a player
  I want some outcome
  So that some benefit

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded

  Scenario: One observable behavior
    Given a known starting situation
    When I take one action
    Then I observe one clear result
```

## Rules

1. One scenario = one behavior. Split scenarios that need two unrelated "When" blocks.
2. Write in player language: "the visible sprites include ...", not "the z-buffer test passes".
3. Keep state setup in `Given`, the single trigger in `When`, and assertions in `Then`.
4. Use `Background` only for setup shared by every scenario in that feature.
5. Prefer concrete values and quotes: `Given I am at the Saltwatch start facing east`, `When I hold "w" for 600 milliseconds`, `Then my pack contains "Saltglass"`.
6. Reuse existing step vocabulary before inventing new phrasings. Check `e2e/steps/` first.
7. Keep selectors, waits, and implementation details inside step definitions and helpers, never in `.feature` files.
8. Do not assert timing-dependent or pixel-exact screenshots; assert observable state (`snapshot(page)`), DOM text, or coarse palette presence.
9. Tag only if a scenario is intentionally excluded from the default run; prefer no tags for normal work.

## Step implementation

- Use `playwright-bdd` with the shared `test` fixture from `e2e/support/fixtures.ts`; never import `test` directly from `@playwright/test` in step files.
- Import `expect` from `@playwright/test`.
- Keep helpers in `e2e/support/` (for example `snapshot(page)` in `e2e/support/game.ts`).
- Browser console and page errors fail automatically through the auto `browserErrors` fixture.
- When waiting for movement or animation, use `expect.poll` against `snapshot(page)` rather than a fixed timeout.

## Anti-patterns

- Describing internal functions, CSS classes, or data structures in `.feature` files.
- Multiple unrelated behaviors in one scenario.
- Asserting a screenshot hash for a canvas that animates or varies by viewport.
- Adding `test.skip` or broad `try/catch` to hide failures.
- Duplicating step definitions with slightly different wording; consolidate them.
