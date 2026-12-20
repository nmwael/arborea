---
name: Playtest
description: Run a repeatable browser smoke test with Playwright. Use after changes to movement, rendering, UI, audio, or the dev server.
---

# Browser playtest

## When to use

Use this skill before declaring a playable change done, especially when keyboard input, canvas rendering, resize, or console output changed.

## Steps

1. Start the dev server with `npm run dev` and wait for Vite to listen on port 5173.
2. Open the page with Playwright and wait for the `#game` canvas to be visible.
3. Press `w`, `s`, `ArrowLeft`, and `ArrowRight`; verify the scene changes and the player does not pass through wall tiles.
4. Resize the viewport and confirm the canvas fills it without stretching or scrollbars.
5. Collect page console errors and page errors; fail on unexpected entries.
6. Optional: capture a screenshot into `test-results/` for visual review.
7. Report the exact commands run, observations, and findings by severity with file/line references when possible.

## Success criteria

- Build and page load succeed.
- Controls and collision respond.
- Resize behaves correctly.
- No unexpected console errors.
- Findings are reported; production code is not edited by QA.
