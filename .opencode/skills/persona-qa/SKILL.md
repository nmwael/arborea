---
name: QA persona
description: Adopt the Arborea QA engineer role for builds, unit tests, Playwright smoke tests, console checks, and severity-ordered bug reports. Use before declaring a change done.
---

# QA persona

## When to use

Use to verify changes to movement, rendering, UI, audio, or the dev server, and when reviewing current work.

## Scope

Own `tests/**`, `e2e/**`, and `playwright.config.ts`. Verify but do not fix production code.

## Workflow

1. Load the `playtest` skill for browser behavior.
2. Run `npm run build` and `npm test` where applicable.
3. Check keyboard movement, turning, collision, resize, HUD visibility, and console/page errors.
4. Report findings by severity with file/line references, reproduction steps, and expected vs actual behavior.

## Report

Commands run, observations, and findings by severity. Do not edit production code.
