# 0019: Frame-loop performance metrics recording

- Date: 2026-12-24
- Status: Accepted

## Context

Arborea targets a 60 Hz frame loop, i.e. a 16.67 ms frame budget per frame (update + render). Before any ordered optimizations can be applied to the raycaster/sprite billboard pass, a baseline measurement is required. There was previously no PerformanceObserver / performance.mark / performance.measure instrumentation anywhere in `src/` (confirmed by `docs/research/performance-metrics.md`). The frame loop in `src/main.ts` `loop(now)` runs `update()` then `render()` each requestAnimationFrame tick, but emitted no timing telemetry.

## Decision

Record frame-loop performance metrics behind a `?perf` URL param. The implementation uses:

- `PerformanceObserver` observing `["long-animation-frame"]`, buffered, with a `["long-task"]` fallback when long-animation-frame is unsupported; long frames increment a counter.
- `performance.mark` / `performance.measure` around `update()` and `render()` each frame (marks `arborea.frame.update-start`/`update-end`/`render-end`, measures `arborea.frame.update` and `arborea.frame.render`), cleared each frame to avoid accumulation.
- A fixed-size 60-entry `Float64Array` ring buffer of frame times (allocation-free after init); average frame time, FPS ≈ 1000 / avg, and budget-miss flag (frameMs > 16.67 ms) derived from it.
- A `drawImageCalls` counter populated by the raycaster/sprite renderers per render pass and reset each frame.
- A read-only `PerfSnapshot` exposed via `window.__arborea.metrics()` (next to the existing `snapshot()`), returning `frameMs`, `avgFrameMs`, `fps`, `budgetMs`, `budgetMiss`, `longFrames`, `updateMs`, `renderMs`, `drawImageCalls`.

## Consequences

### Positive

- Baseline frame timing captured before ordered optimizations (per `docs/research/performance-metrics.md`), so raycaster/sprite work can be measured against a real number.
- Ring buffer and per-frame clear keep allocation at zero after init; instrumentation only active when `?perf` is present.
- `window.__arborea.metrics()` follows the existing `snapshot()` debug-API pattern, so tooling/BDD can read it without new surface area.
- Long-frame capture via long-animation-frame (with long-task fallback) catches browser-reported slow frames even when the internal mark/measure is disabled.

### Negative

- Metrics only run under `?perf`; production users see no telemetry (intended: always-on instrumentation rejected).
- Per-frame `performance.mark`/`measure` carries small overhead; kept behind the flag so it does not ship to unflagged players.
- `drawImageCalls` couples `main.ts` to raycaster/sprite stats shape (`SpriteRenderStats`).

## Alternatives considered

- Always-on instrumentation (no `?perf` gate): rejected because per-frame mark/measure and ring-buffer updates add overhead every frame for all players, and the telemetry is only needed during optimization work.
- `PerformanceObserver` only, no mark/measure: rejected because it only reports long frames, not the per-frame update/render split needed to direct optimization effort.
- Separate headless metrics module: rejected as over-engineering; hooking into the existing `loop(now)` in `src/main.ts` mirrors the `docs/research/performance-metrics.md` design.

## Validation

- `npm run build` passes (`tsc --noEmit && vite build`).
- `window.__arborea.metrics()` returns a `PerfSnapshot` when the game runs with `?perf`; `longFrames` increments on observer entries.
- Gate runs `npm test`, `npm run test:bdd`, and `npm run build`; a red tree blocks commits.
