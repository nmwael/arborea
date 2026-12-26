# 0022: Day and night cycle

- Date: 2026-12-26
- Status: Accepted

## Context

The HUD showed a fixed `00:00` and every island was lit the same at all times. Saltwatch is meant to feel like an outdoor island, and an outdoor island without a changing sky reads as a dungeon with a painted ceiling.

## Decision

- `src/game/timeOfDay.ts` (pure, no PixiJS) owns the clock and the light. Hour keyframes (night, dawn, morning, noon, afternoon, dusk, evening) are interpolated with a smoothstep into a `LightState`: brightness, tint, fog colour, sky tint and star strength. Noon is neutral (brightness 1, white tint), so the daytime look is the unmodified art. Night never drops below brightness 0.32 so mobs and walls stay readable.
- One game day is 12 real minutes (`DAY_LENGTH_SECONDS`), starting at 08:00. The clock advances with `elapsedSeconds`, so it stops while the game loop is not running (title screen) and tests that set the elapsed time get a predictable hour.
- The light is applied in all render paths: the GPU shader (`lit()`, sky tint, horizon fade, procedural stars, uniforms `uLight/uTint/uFog/uSkyTint`), the CPU per-pixel path (`makeLighter`, `makeSkyLighter` in `surfaces.ts`, the same formulas), and billboards (`SpriteRenderView.tint`, a Pixi tint). The legacy strip path used only by happy-dom unit tests is unlit.
- Distance fog is part of the same state: surfaces fade to the fog colour (the horizon colour of the sky) from 3 tiles to `MAX_DIST`, by up to 80%. It applies to walls, floor and ceiling by their own distance. Billboards are tinted but not fogged (a Pixi tint can only darken).
- `?time=<hour>` freezes the clock at that hour (`?time=21.5`), `?time=auto` runs it. Browsers driven by automation (`navigator.webdriver`, which is how the BDD suite runs) default to a frozen noon, so scenarios and screenshots are deterministic.
- The renderer only repaints when something changed; a moving clock marks the frame dirty when `lightChanged` says the light moved visibly (about twice a second), and the HUD clock updates when the minute changes.

## Consequences

- Islands can differ in time of day later (a per-island start hour or a fixed hour for the Abyss) by passing different `ClockOptions`; nothing else needs to change.
- Gameplay does not depend on the hour yet. If it ever does, use `hourAt` rather than reading the light.
