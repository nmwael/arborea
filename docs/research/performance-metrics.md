# Performance metrics research — frame-loop recording + optimization plan

Status: research note (not implemented). Date: 2026-12-24.
Owner: developer writes the design; integrator reviews/places the doc.

## Question
How can Arborea record frame-loop performance metrics using real browser APIs, and what ordered optimization plan should follow for the raycaster/render loop?

## Context (current Arborea code)
- Frame loop in `src/main.ts` `loop(now)` (~line 425), started in `beginRun()` (~line 544):
  elapsedSeconds = Math.max(0, (now - loopStart) / 1000);
  update();
  render();
  rafId = requestAnimationFrame(loop);
  `now` is the DOMHighResTimeStamp from rAF; `loopStart` captured via performance.now().
- update() (~line 435): realtime enemy AI (movement + damage) + HUD facing — game-state work.
- render() (~line 502): calls renderer.render(ctx, view, options) — raycaster + sprite billboard pass.
- src/render/raycaster.ts: one ray per column (rayCount = floor(width/2)), per-column Float32Array zBuffer, per column draws sky (1px slice), wall (2px strips via drawImage or fillRect fallback), floor (8px strips via drawImage).
- src/render/sprites.ts: projects billboards, insertion-sorts far-to-near (allocation-free, pooled ProjectedSprite[]), draws visible column runs via drawImage, occluded by zBuffer.
- src/ui/hud.ts: DOM/CSS only, no per-frame JS.
- No PerformanceObserver / performance.mark / performance.measure / long-animation-frame anywhere in src/ (grep confirmed zero matches).
- SpriteRenderStats { visibleSprites: string[] } exists, passed into raycaster, tracks only visible sprite IDs, no timing.

## Sources (MDN — canonical URLs; live fetch blocked by search payment wall)
- PerformanceObserver: https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver
- window.requestAnimationFrame: https://developer.mozilla.org/en-US/docs/Web/API/window/requestAnimationFrame
- performance.now(): https://developer.mozilla.org/en-US/docs/Web/API/performance/now

## What to measure
Frame time (total loop), update vs render split, drawImage call count, z-buffer passes (ray columns + sprite occluded columns), long frames (PerformanceObserver), FPS (rolling average), frame-budget headroom.

## How to record
- PerformanceObserver: new PerformanceObserver(callback) observing entryTypes ["long-animation-frame"], buffered: true; fallback ["long-task"]; also layout-shift/first-input only if HUD wants them (out of scope).
- performance.mark / performance.measure around update() and render() each frame, cleared each frame.
- Fixed-size ring buffer (60 entries) of frame times, no per-frame allocation; FPS ≈ 1000 / avg.
- drawImage counter in raycaster/sprites, reset per render pass.
- Hook-in: src/main.ts loop(now) wrapping update() and render().
- Expose read-only PerfSnapshot via window.__arborea.metrics (extends existing snapshot() pattern); UI overlay is out of scope.

## Thresholds
- Frame budget: 16.67 ms @60 Hz.
- Spiral-of-death clamp: dt = min(delta, 0.05) s.
- Long frame: browser long-animation-frame, or >33 ms warning, >16.67 ms budget miss.
- drawImage budget: baseline TBD after first measurement.

## Ordered optimization plan
1. Raycaster per-column z-buffer reuse (single Float32Array, resize only on height change).
2. Merge visible column runs (fewer/taller drawImage/fillRect calls).
3. Sprite depth sort (keep allocation-free insertion sort; count zBuffer occlusion skips).
4. No per-frame allocations (audit loop/update/render/raycaster/sprites; raycaster merged[] billboard array allocates per render — preallocate/reuse).
5. Dirty-rect / full-clear (keep full-clear; HUD is DOM not on canvas; defer dirty-rect unless profiling shows clear cost).

## Risks / open questions
- MDN URLs unverified live; confirm before citing verbatim.
- long-animation-frame browser support varies; keep long-task fallback; confirm Chromium support.
- Per-frame mark/measure overhead — measure instrumentation cost, gate behind flag for production.
- No src/ optimization code changed per contract; only recording design proposed.

## Next step
Implement recording behind a flag, hook into src/main.ts loop, add draw-call counter in raycaster/sprites, run npm test / npm run test:bdd / npm run build, ship baseline, then attempt ordered optimizations.
