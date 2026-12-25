# 0020: PixiJS v8 renderer migration from Canvas 2D

- Date: 2026-12-25
- Status: Accepted

## Context

Arborea renders its first-person dungeon view with a Canvas 2D raycaster (`src/render/**`). The grid explorer draws walls as vertical strips, sprites as billboards, and per-cell floor patches as repeated fillRects per frame. Canvas 2D has no GPU backing, so every frame re-rasters everything on the CPU; at higher resolutions and with per-cell floor texturing the frame budget is at risk. PixiJS v8 is already a direct dependency (bundled with the game) and offers a WebGL-first renderer with an automatic CanvasRenderer fallback, a retained scene graph (`app.stage`), and an async `Application.init()` pattern. We need to migrate the renderer to PixiJS v8 while keeping the same keyboard-first, grid-based player experience and without breaking the existing frame loop in `src/main.ts`.

## Decision

We will migrate the dungeon renderer from Canvas 2D to PixiJS v8, replacing the Canvas 2D draw loop with a retained scene graph rendered through `app.render()`. The migration covers:

- **PixiJS v8 migration from Canvas 2D**: the renderer bootstraps via `Application.init()` (async, returns the `Application`), draws into `app.view`/`app.canvas`, and replaces the Canvas 2D per-frame strip redraw with a PixiJS stage. State changes (player movement, door open, wall reveal) swap or mutate containers on `app.stage`, then `app.render()` redraws the scene graph.
- **WebGL-first with CanvasRenderer fallback**: `Application.init()` is called with no `preference`, so PixiJS tries WebGL first. On failure (WebGL unavailable or context lost) we `.catch()` and retry with `preference: "canvas"` (CanvasRenderer). The WebGL path uses `webgl: { preserveDrawingBuffer: true }` so the backbuffer survives presentation for debug snapshots and screenshot tooling.
- **Dirty-flag render skip**: `render()` early-returns when `!dirty`, avoiding redundant GPU frames on static frames. `dirty` is set on any state change (player move/turn, cell reveal, door state, floor texture swap) and cleared after `app.render()`.
- **Per-cell floor textures**: each floor cell draws from a `floorTextures` map keyed by floor type. The grass texture is loaded up front; dirt and stone fall back to the grass texture (or a solid floor color) when their assets are missing, so dungeon generation never blocks on a missing floor texture.

## Consequences

### Positive

- GPU-accelerated rendering via WebGL, reducing per-frame raster cost for wall strips, sprite billboards, and per-cell floor texturing.
- Retained scene graph (`app.stage`) means only changed containers need re-upload; static walls/sprites persist across frames.
- Automatic CanvasRenderer fallback keeps the game playable in browsers or environments without WebGL.
- `preservingDrawingBuffer: true` enables debug snapshots/screenshots without re-rendering the frame.
- Dirty-flag skip avoids needless frames on static input, saving GPU/battery on idle frames.
- Floor texture fallback keeps dungeon generation resilient to missing assets.

### Negative

- New dependency surface: PixiJS v8 version pinning, bundle size increase, and renderer init are async (`Application.init()`), so `src/main.ts` loop wiring must await readiness before the first frame.
- Two-code-path maintenance during transition (Canvas 2D removed, but CanvasRenderer fallback behavior differs subtly from the old Canvas 2D raycaster — pixel-perfect strip edges may shift).
- `preserveDrawingBuffer: true` carries a small WebGL performance cost (backbuffer copy) on every frame.
- Dirty-flag correctness depends on every state change setting `dirty`; a missed flag produces stale frames until the next user input.

## Alternatives considered

- Keep Canvas 2D renderer: rejected because per-frame CPU raster of wall strips and per-cell floor textures cannot meet the 60 Hz frame budget at target resolutions, and Canvas 2D offers no fallback chain or retained scene graph.
- WebGL only, no CanvasRenderer fallback: rejected because headless/CI environments and browsers without WebGL would fail to render; graceful degradation is required for accessibility and smoke tests.
- Manual WebGL via raw WebGLContext: rejected as over-engineering; PixiJS v8 already handles context loss, texture upload, batching, and the CanvasRenderer fallback.
- Always render every frame (no dirty flag): rejected because static frames (idle, menu open) would waste GPU cycles and battery with no visual change.
- Pre-load all floor textures (grass/dirt/stone) with hard failure on missing asset: rejected because dungeon generation must not block or crash on an absent texture; graceful fall back keeps generation deterministic.

## Validation

- `npm run build` passes (`tsc --noEmit && vite build`) with PixiJS v8 types resolved.
- `Application.init()` is awaited before `src/main.ts` starts `loop(now)`; the first `app.render()` occurs only after init resolves.
- WebGL-first path: `app.render()` uses WebGL when available; `.catch()` retry with `preference: "canvas"` renders when WebGL is unavailable.
- `render()` early-returns when `!dirty`; a state change sets `dirty` and the next frame renders.
- `floorTextures` loads the grass texture; dirt/stone cells fall back to grass/solid color without blocking dungeon generation.
- Gate runs `npm test`, `npm run test:bdd`, and `npm run build`; a red tree blocks commits.
