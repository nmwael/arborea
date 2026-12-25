# PixiJS v8 rendering in Arborea

Developer notes for the PixiJS v8 renderer used by Arborea's first-person raycaster and sprite billboards. Grounded in Arborea's own source (`src/main.ts`, `src/render/raycaster.ts`, `src/render/sprites.ts`, `src/render/spriteAtlas.ts`) and the PixiJS v8 docs cited below.

## Overview

Arborea migrated its dungeon raycaster and sprite billboards from Canvas 2D to PixiJS v8 using the **CanvasRenderer** (software-rendered, selected with `preference: "canvas"`). WebGL was dropped because it fails to paint in headless CI/container environments; CanvasRenderer is reliable everywhere the game runs. PixiJS is retained mode: display objects persist across frames until removed, which fits a view that is redrawn every frame.

## Setup & Application init

`createGame()` stays synchronous: it runs `new Application()` immediately, then starts `app.init()` fire-and-forget so the renderer lands on the next microtask.

- `app.init({ canvas, width, height, resizeTo, resolution, antialias, autoDensity, preference: "canvas" })` — `canvas:` is the v8 option (`view:` is deprecated since v8.0.0); read `app.canvas`, not `app.view`.
- `new Application()` no longer creates a renderer in v8; `app.init()` does, and it is async.
- `preference: "canvas"` forces the CanvasRenderer for headless/container runs; failure is caught, rendering is disabled, and game logic keeps running.

## Render loop

A `requestAnimationFrame` loop calls `update()` then `render()` every frame. `render()` asks the raycaster for a fresh `PIXI.Container` of wall/floor/ceiling strips plus sky sprites, then `app.stage.removeChildren()`, `app.stage.addChild(container)`, and `app.render()` to paint `#game`. Without the explicit `app.render()` call the canvas stays blank. `performance.mark`/`measure` timing runs only when the `?perf` URL flag is set.

## Textures & atlases

Loaded images become `PIXI.Texture`s via `PIXI.Assets.load<Texture>()`. Wall/floor/sky textures load per-URL with `Promise.allSettled`, so one missing variant never aborts the set. In the raycaster, `Texture.frame` is read-only in v8, so each 1px screen strip is a new `Texture` sharing the base source, cropped to a `Rectangle` frame. The sprite renderer caches billboard textures by frame rectangle and reuses a pooled `PIXI.Sprite` billboard list across draw calls.

## Performance (PixiJS v8 guide)

From [PixiJS performance tips](https://pixijs.com/8.x/guides/concepts/performance-tips): profile first; group similar object types in the scene graph to minimize draw calls (sprite/sprite/graphic/graphic = 2 calls, sprite/graphic/sprite/graphic = 4); `backgroundAlpha: 1` plus `antialias: false` help older devices; culling is off by default (`cullable = true` to opt in); use spritesheets (up to 16 textures can batch); `Graphics` objects are fastest when not constantly modified, and small ones (<100 points) batch like sprites; avoid changing `Text` every frame — use `BitmapText` for dynamic text; texture disposal is automatic via the Texture GC, but stagger bulk destruction across frames; release `container.filters = null`; filters are expensive and full-screen blurs pad to the next power of two.

## Render loop (PixiJS v8 guide)

From [PixiJS render loop](https://pixijs.com/8.x/guides/concepts/render-loop): the loop is a continuous animation cycle driven by `Ticker` over `requestAnimationFrame` — tickers run, the scene graph updates (transforms, culling), then rendering occurs. Control it with `ticker.stop()`/`start()` or `maxFPS`, or drive `app.renderer.render(app.stage)` manually without the ticker.

## Gotchas / migration notes

- `new Application()` no longer creates the renderer; call `app.init()` and `app.render()` explicitly.
- Swap the scene with `app.stage.removeChildren()` + `app.stage.addChild(container)`.
- happy-dom test stubs painting; `Window.__arborea.metrics` / `snapshot` still work.
- `CanvasRenderer` is forced via `preference: "canvas"` for headless/container runs.

## Known perf gaps

Render runs every frame even when idle — a dirty-flag render skip is a known gap in `src/main.ts`. The raycaster allocates `Sprite`/`Texture`/`Rectangle` per column each pass; it is the largest per-frame allocator. Fix candidate: dirty-flag render skip plus strip node reuse.

## Pitfalls that fail silently

- **`new Application()` ignores constructor options.** `app.init()` creates the renderer and is async (`await app.init()`; Arborea: `void app.init()` fire-and-forget). Until resolved, `app.renderer` is `undefined` and `app.canvas`/`app.screen` throw pre-init.
- **Extension-less or `blob:` URLs need a parser.** `Assets.load({ src, parser: 'texture' })`; without `parser` the result is `null`. Arborea uses `Assets.load<Texture>(url)` for real URLs; object form for blob/API routes.
- **`Texture.from(url)` / `Sprite.from(url)` read cache only in v8.** `await Assets.load(url)` first; Arborea does this via `Assets.load<Texture>`.
- **`new Sprite(textureSource)` draws nothing.** Wrap the source: `new Sprite(Texture.from(source))` or `Sprite.from(source)`; pass a `Texture`, never a raw `TextureSource`.
- **`Texture.frame` is read-only in v8.** A screen strip is a new `Texture` sharing the base source with a `Rectangle` frame; Arborea caches these per frame rectangle.
- **Top-level `await` fails `vite build`.** Wrap async init in an IIFE; Arborea is compliant (`createGame()` synchronous, `app.init()` fire-and-forget).

## Reference router

| What you touch | Read first | Read when |
|---|---|---|
| `Application`, `app.init()`, `renderer`, `canvas`, `screen`, `resizeTo` | `application` | App lifecycle, init options, renderer/canvas/screen access, resize |
| `Container`, `addChild`, `removeChildren`, `zIndex`, `sortChildren` | `scene-container` | Scene graph, add/remove children, draw order, bounds |
| `Sprite`, `Texture`, `AnimatedSprite`, billboard frames | `scene-sprite` | Textures vs sources, frames, spritesheets |
| `Assets.load()`, bundles, spritesheets | `assets` | Loading, `parser` for extension-less/blob URLs, keys |
| `Ticker`, `onRender`, frame loop | `ticker` | Per-frame logic, delta time, pause |
| Pointer events, `hitArea`, drag | `events` | `eventMode`, `pointertap`, hit testing, drag |
| Filters, blend modes | `filters`, `blend-modes` | `BlurFilter`, `DisplacementFilter`, `add`/`multiply`/`screen`/`erase` |
| `Text`, `BitmapText` | `scene-text` | Dynamic text cost, bitmap fonts, per-frame text |
| WebGL / WebGPU / Canvas renderer choice | `core-concepts`, `renderers` | Backend selection, `preference` |
| Performance, teardown, `cacheAsTexture` | `performance` | Draw calls, GC, `destroy` |

## Sources

- PixiJS v8 docs: https://pixijs.com/8.x/
- Performance tips: https://pixijs.com/8.x/guides/concepts/performance-tips
- Render loop: https://pixijs.com/8.x/guides/concepts/render-loop
- Arborea sources: `src/main.ts`, `src/render/raycaster.ts`, `src/render/sprites.ts`, `src/render/spriteAtlas.ts`
