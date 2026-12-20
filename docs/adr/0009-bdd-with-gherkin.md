# 0009: Test-first development with Gherkin stories and Playwright-BDD

- Date: 2026-12-20
- Status: Accepted

## Context

The team develops in a single agent session and needs behavior changes to be specified before implementation, verifiable in a real browser, and readable as product stories. The project already uses Vitest and Playwright.

## Decision

We will describe player-visible behavior as Gherkin feature files in `e2e/features/`, execute them with Playwright-BDD (`playwright-bdd` 10.0.0 on `@playwright/test` 1.66.1) against the Vite dev server, and keep Vitest for pure logic. Every behavior change starts with a failing scenario or unit test; the `bdd-tdd` and `gherkin-stories` skills define the workflow.

## Consequences

### Positive

- Requirements are executable and reviewable as plain-language stories.
- Browser scenarios catch wiring, DOM, console, and canvas issues that unit tests miss.
- Auto fixture fails any scenario with unexpected console or page errors.
- Skills make the red-green-refactor loop repeatable across personas.

### Negative

- `bddgen` adds a generation step before Playwright runs.
- Browser scenarios are slower than unit tests and need deterministic state hooks (`window.__arborea.snapshot()`).
- Feature and step files must be maintained as behavior changes.

## Alternatives considered

- `@cucumber/cucumber` with Playwright — capable, but duplicates the test runner and reporting that Playwright-BDD already provides.
- Plain Playwright tests without Gherkin — fewer moving parts, but loses readable product stories and the BDD vocabulary the team asked for.
- Vitest only — fast, but cannot verify the browser UI, input, and canvas rendering end to end.

## Validation

`npm run test:bdd` runs all feature scenarios against Chromium, `npm test` runs unit tests, and every slice is expected to begin with a red scenario before implementation. Revisit if scenario runtime becomes excessive or the generated tests become hard to debug.
