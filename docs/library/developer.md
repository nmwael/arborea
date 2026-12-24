# Developer best practices — Arborea

Date: 2026-12-24

Status: drafted

Advice for the gameplay/systems/rendering engineer persona. Covers the game loop, raycaster, input, movement, collision, and render performance. Owns `src/gameplay/**`, `src/systems/**`, `src/render/**`, `art/generated/effects/**`.

This is advice only — not an architectural decision. It captures the conventions the developer persona is expected to follow when touching gameplay, systems, and render code. Significant changes that cross into code should be recorded as ADRs and go through `scripts/gate.sh` before commit.

## TL;DR

| Rule | Detail |
|---|---|
| rAF only, rAF last | Drive the loop with `requestAnimationFrame`; pass the callback at the end of the frame body so the OS computes correct delta time. rAF auto-pauses when the tab is hidden. |
| Delta + fixed timestep | Keep game speed consistent across devices and frame rates with a fixed timestep accumulator; separate fixed-step update from interpolated render. |
| Clamp delta | Clamp delta time (e.g. `Math.min(delta, 0.05)`) to avoid the spiral of death when a tab returns from hidden. |
| Measure FPS | Track frame time / FPS so regressions are visible; never allocate per frame in the hot path. |
| Keyboard-first, grid step | One press moves one tile or turns one compass point; holding must not repeat movement; debounce at the logic layer, expose a stable input state object. |
| No per-frame allocations | Reuse buffers, precompute trig tables, avoid `new`/`{}`/`[]` inside raycaster, render, and input-sampling hot paths. |
| Spatial grid, not O(n²) | Collision and visibility checks go against the tile grid or a spatial grid, not an all-pairs entity scan. |
| Original content only | No *Ishar 2* names, story, maps, or assets — borrow mechanics and mood only (see Originality note below). |
| Gate before commit | `npm test`, `npm run test:bdd`, `npm run build` must all be green; never a red tree. |

## Game loop

### The contract

Arborea runs a single requestAnimationFrame (rAF) loop in the browser. The loop owns three concerns:

1. **Timekeeping** — convert wall-clock timestamps into a clamped, fixed-step delta.
2. **Update** — run fixed-timestep game logic (input sampling, movement, collision, combat, state).
3. **Render** — draw the raycaster scene, sprites, HUD, and post-pass lighting at the current interpolated alpha.

rAF is the only timing source the loop uses. `setInterval`/`setTimeout` are not used to drive game time because they do not sync to the display refresh, do not auto-pause hidden tabs, and compound drift with rAF.

### Why rAF last

Passing the rAF callback at the end of the frame body (after update and render have run) lets the operating system measure the true interval between the start of one frame's work and the start of the next. If you call `requestAnimationFrame(loop)` first, the callback is queued before the frame's work is done, so the delta you measure on the next invocation includes an unpredictable slice of the *previous* frame's idle time rather than the frame just rendered. Sources on Canvas 2D game loops (spicyyoghurt, cinevva, drcodes, renfoc.us) all note this ordering as the difference between a smooth loop and one that jitters under load.

### Delta time + fixed timestep

Variable delta from rAF is fine for render interpolation, but game logic must run at a fixed step so movement, collision, and combat are deterministic across 60 Hz, 144 Hz, and throttled background tabs.

The pattern used across Arborea systems (`src/gameplay/**`, `src/systems/**`) is:

```ts
// One place owns the clock. Do not scatter `performance.now()` calls
// across modules; they drift and make the loop impossible to replay or test.
let lastTime = 0;
let accumulator = 0;
const DT = 1 / 60; // fixed logic step, seconds
const MAX_DELTA = 0.05; // clamp: ~50 ms of catch-up max

function loop(now: number) {
  // Clamp first: a hidden tab can report a huge delta that would spiral
  // the accumulator into runaway update calls (the "spiral of death").
  const delta = Math.min((now - lastTime) / 1000, MAX_DELTA);
  lastTime = now;
  accumulator += delta;

  // Fixed-step update: as many whole DT steps as needed, no partial steps.
  while (accumulator >= DT) {
    update(DT);
    accumulator -= DT;
  }

  // Interpolated render: alpha in [0,1] between the last two logic states.
  render(accumulator / DT);

  // rAF is the LAST thing executed in the frame body.
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
```

### What the rules mean in practice

| Rule | Reasoning | Arborea pattern |
|---|---|---|
| Clamp delta | Without a clamp, a tab hidden for seconds returns a huge delta; the `while` loop runs hundreds of updates in one frame, freezing the tab or tunneling through collisions. | `Math.min(delta, 0.05)` in the loop; never clamp inside `update` — clamping belongs at the loop boundary so `update(DT)` always sees a sane step. |
| Fixed step + interpolation | Render can run at any refresh; logic runs at exactly 60 Hz. The render alpha smooths movement between logic ticks. | `render(accumulator / DT)` — the fractional remainder becomes the interpolation factor for entity positions. |
| Measure FPS | Frame-time telemetry is the only way to know whether a new sprite effect or texture variant broke the budget. | A small ring buffer of the last N frame times (allocated once, reused), never `new Array()` per frame. Exposed as read-only so UI or debug HUD can sample it without allocating. |
| No per-frame allocations | GC pauses on a 60 Hz loop are visible as stutter; on throttled background tabs they compound. | Preallocate `Float32Array`/`Uint32Array` buffers for the z-buffer, trig tables, and offscreen image data; reuse them across frames. |

### What changes when

- **Outdoor textured walls / sprites (GPL-07, GPL-08):** The loop itself does not change; the render step does more work per column (texture sampling, sprite projection, z-buffer occlusion). The fixed-step accumulator still gates logic; render alpha interpolates sprite positions between ticks so billboards do not jitter when the frame rate exceeds the logic rate.
- **Real-time combat (CMB-03):** Combat ticks ride the same fixed step as movement. Do not start a second rAF loop or a `setInterval` for damage ticks — one clock, one accumulator.

## Raycaster

### Architecture (ADR 0002)

Arborea's renderer is a first-person, grid-based dungeon raycaster in Canvas 2D (`src/render/**`). Walls are cast with a DDA-style grid traversal over the same tile grid used for collision and visibility. Wall height uses perpendicular-distance correction to avoid fisheye distortion. The renderer outputs solid-colour vertical stripes in the first slice, with wall/floor textures and sprites added in later slices (GPL-06, GPL-07).

### Per-column rules

| Rule | Detail | Reasoning |
|---|---|---|
| DDA over the tile grid | Cast one ray per screen column, stepping cell-by-cell until a wall is hit. The tile grid is the single source of truth for both rendering and collision. | Keeps map data simple and authorable; visibility and collision stay consistent by construction. |
| Perpendicular-distance correction | Wall height is computed from the perpendicular (camera-plane) distance, not the raw ray length. | Removes fisheye distortion — walls near the screen edge would otherwise appear unnaturally tall and curved. |
| Wall shading | Darken walls by side (N/S vs E/W) and by distance; ceiling and floor get a subtle gradient. | Gives depth cues without per-pixel JS lighting; matches the dark, restrained tone. |
| Reusable z-buffer | Store the perpendicular wall distance for every screen column in a preallocated `Float32Array`; sprites consult it for occlusion. | One allocation at boot, reused every frame; no `new Float32Array` inside the column loop. |
| No per-column allocations | Trig tables, direction vectors, and step values are precomputed and reused. | The column loop runs at screen width × frame rate; any allocation there is a stutter source. |

### Sprite billboards (ADR 0007, docs/research/sprite-pipeline.md)

Sprites are enemies, pickups, and props rendered as floor-anchored billboards after walls:

1. While casting wall rays, write each column's perpendicular distance into the reusable z-buffer.
2. Project each sprite into camera space: depth along the view direction, lateral offset against the camera plane. Cull sprites behind the player or outside the FOV.
3. Sort sprites farthest-to-nearest (painter's algorithm).
4. Scale sprite height by `screenHeight / depth`; anchor the bottom edge to the projected floor line.
5. Draw only the screen columns where the wall z-buffer distance is greater than the sprite depth; skip transparent pixels. Use nearest-neighbour (`imageSmoothingEnabled = false`) and integer-snapped destination coordinates for crisp pixel art.
6. Merge contiguous visible columns into runs to keep the number of `drawImage` calls small.

### Lighting as post-pass

Day/night tinting and atmospheric shading are applied as a full-screen overlay *after* walls and sprites are drawn — never per-pixel in JavaScript. A single semi-transparent `fillRect` over the canvas (or a precomputed gradient) is far cheaper than per-column or per-pixel shading, and it tints walls and sprites consistently.

### Anti-examples (what not to do)

```ts
// BAD: allocates a new array every column — stutters at 60 Hz.
for (let x = 0; x < width; x++) {
  const zBuffer = new Float32Array(width); // never this
  const dir = { x: Math.cos(angle), y: Math.sin(angle) }; // never this either
  castRay(dir);
}

// BAD: fisheye — using raw ray length for wall height.
const wallHeight = (tileSize * screenHeight) / rayLength; // distorted at screen edges

// BAD: per-pixel lighting in JS.
for (let y = 0; y < wallHeight; y++) {
  ctx.fillStyle = shadeAt(x, y); // far too slow; do a post-pass overlay instead
}
```

### What changes when

- **Textured walls (GPL-06):** The DDA traversal is unchanged; the hit now returns a texture id plus the wall-x offset within the tile for texture sampling. The z-buffer still stores perpendicular distance for sprite occlusion. Texture sampling reads from preloaded `ImageBitmap`s or `Image`s; never decode images inside the column loop.
- **Outdoor areas (GPL-07, GPL-08):** A wrapping sky band is drawn above the horizon and scrolled with the view angle. Per-cell wall textures (forest/cliff faces) and ground-anchored billboard props (trees, bushes, rocks) enter the sprite pass. The same z-buffer and back-to-front sort apply; outdoor maps do not change the loop contract.

## Input

### Keyboard-first contract

Every pointer action has a keyboard path. The game is playable without a mouse. Focus states are always visible, and the HUD never hides the only way to perform an action.

### Grid step movement

Movement is grid-step: one press moves the party one tile or turns one compass point (45°). Holding a key must **not** cause continuous movement — the first slice treats input as discrete commands, not analog streams. Real-time combat (later slices) still tiles movement to the grid; it does not switch to free-form analog input.

### Debounce at the logic layer

Raw DOM keydown events fire at the OS repeat rate and can burst when a tab regains focus. Arborea debounces/repeats input at the game-logic layer, not the raw DOM layer:

- The DOM layer only records the current physical state of keys (pressed / released) in a stable input state object.
- The update step consumes that object, applies a press-once debounce per key, and emits discrete commands (move, turn, action).
- The same stable input state object is handed to `update(DT)` each tick so logic is deterministic and testable without a DOM.

### Anti-examples

```ts
// BAD: reading keydown repeat directly in the loop — a held key walks the
// party across the map at OS repeat rate.
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowForward") player.moveForward(); // runs ~20–30 times/sec
});

// BAD: scattering input reads across systems — no stable state to test.
function update() {
  if (keys.w) ...; // where did keys come from? is it current?
}
```

### What changes when

- **Real-time combat:** Input sampling stays on the fixed step; attack inputs are debounced the same way movement is, so a tap never fires twice and a held attack key does not auto-repeat.

## Movement & collision

### Grid step

Movement is one tile per press in the first slice (tracker CMB-01/CMB-02). The player cannot walk through monsters; enemies are solid obstacles. Movement and collision share the same tile grid the raycaster casts over, so what the player sees and what blocks them are identical.

### Collision radius and reach

| Concept | Value (first slice) | Notes |
|---|---|---|
| Entity collision radius | ~0.4–0.5 tiles | Player and monsters are treated as circles on the grid; radius prevents two entities occupying the same tile. |
| Melee reach | ~1.5 tiles | Enemies deal damage only at melee reach; the player attacks within the same envelope. |
| Ranged reach | ~6 tiles | Applied to spells/projectiles in later slices (magic system, stage 5). |

### Spatial grid, not O(n²)

Collision checks go against the tile map or a spatial grid keyed by cell. An all-pairs entity scan is O(n²) and becomes a frame budget killer as soon as a room holds more than a handful of entities. In the first slice the map is the spatial index: a candidate move is valid only if the target tile is walkable and no entity's collision radius overlaps it.

### Anti-examples

```ts
// BAD: O(n²) entity scan every frame.
for (const a of entities) {
  for (const b of entities) {
    if (a !== b && overlaps(a, b)) resolve(a, b);
  }
}

// BAD: free-form analog movement breaking grid assumptions.
player.x += speed * delta; // not grid-step; breaks raycaster/tile consistency
```

### What changes when

- **Outdoor areas:** The same tile grid and spatial-grid rules apply; outdoor cells can be walkable grass or blocked cliff, and billboard props (trees, rocks) are treated as solid obstacles with their own collision radius anchored to their floor cell.

## Render performance

### The budget

Arborea targets a stable 60 Hz frame budget on Canvas 2D. The whole frame — update + raycaster + sprites + HUD + post-pass — must fit in one refresh interval (~16.7 ms). On throttled background tabs rAF slows automatically; the clamp rule (delta ≤ 0.05) prevents catch-up work from exploding.

### Rules

| Rule | Detail |
|---|---|
| No per-frame allocations | No `new`, `{}`, `[]`, `Array.from`, or closures that capture per-frame data inside the raycaster, render, or input-sampling hot paths. Allocate once at boot; reuse. |
| Precompute trig tables | Sin/cos for the compass directions and view angles are tables, not per-column `Math.sin`/`Math.cos` calls. |
| Reuse image data | Offscreen buffers and pixel buffers are allocated once and painted into, never re-created per frame. |
| Dirty-rect or full-clear | At dungeon resolution a full clear each frame is acceptable; dirty-rect is an option if profiling shows fill-rate pressure. Do not reallocate image data to implement either. |
| Measure FPS | Frame-time ring buffer (allocated once); surface regressions through the debug HUD or CI, not through ad-hoc `console.log` timing. |
| Optimize the hottest loop first | Profile before optimizing. The raycaster column loop is usually the hottest path; sprite drawing and the post-pass come second. |

### Code shape (allocation-free hot path)

```ts
// Preallocated once; never reallocated in the frame loop.
const zBuffer = new Float32Array(SCREEN_WIDTH);
const sinTable = new Float32Array(ANGLE_STEPS);
const cosTable = new Float32Array(ANGLE_STEPS);

// Column loop: reads tables, writes zBuffer, draws stripes. No `new`.
for (let x = 0; x < SCREEN_WIDTH; x++) {
  const rayAngle = player.angle - FOV / 2 + (x / SCREEN_WIDTH) * FOV;
  // ... DDA using sinTable/cosTable, writes zBuffer[x] ...
}
```

### What changes when

- **Textured walls:** Texture sampling adds per-column memory reads from `ImageBitmap` sources. Preload and decode textures at boot; sample into the same per-column loop without allocating.
- **Sprites:** The z-buffer is shared between walls and sprites, so sprite occlusion costs one read per column run, not one allocation per sprite.

## Originality

Arborea borrows mechanics and mood from *Ishar 2: Messenger of Doom* — first-person grid exploration, party management, real-time combat, map discovery, dark day/night atmosphere — but never its names, story, text, maps, or assets. This applies to code as well as content: do not port Ishar 2 map layouts, enemy names, spell names, or UI text. When a rule references a retro technique (DDA raycaster, billboard sprites, fixed timestep), the technique itself is generic game programming; what Arborea builds with it must be original.

## Arborea conventions

These are the cross-cutting rules the developer persona follows wherever they apply:

- **Typed modules.** Prefer small typed modules with exported APIs over growing `src/main.ts`. Define clear data shapes; export functions, not side-effect-heavy scripts.
- **Keyboard-first.** Every pointer action has a keyboard path; focus states are always visible.
- **Stable frame loop.** rAF only, rAF last, delta + fixed timestep, clamped delta, measured FPS.
- **No per-frame allocations in hot paths.** Precompute, reuse buffers, avoid `new` in the raycaster/render/input loops.
- **Spatial grid, not O(n²).** Collision and visibility use the tile grid or a spatial grid.
- **Gate before every commit.** `npm test`, `npm run test:bdd`, `npm run build` all green; never a red tree; only `build` commits and pushes.

## Sources

- [spicyyoghurt.com — Create a proper game loop with requestAnimationFrame](https://spicyyoghurt.com/tutorials/html5-javascript-game-development/create-a-proper-game-loop-with-requestanimationframe)
- [cinevva.com — Canvas 2D game loop](https://app.cinevva.com/tutorials/canvas-2d-game-loop)
- [drcodes.com — Master frame rate independent game loops with requestAnimationFrame](https://drcodes.com/posts/master-frame-rate-independent-game-loops-with-requestanimationframe)
- [renfoc.us — Building a JS game loop](https://renfoc.us/posts/1764713109-building_a_js_gameloop)
- [MDN — requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/window/requestAnimationFrame)
- [MDN — Canvas 2D API / imageSmoothingEnabled](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/imageSmoothingEnabled)
- [Arborea AGENTS.md — team playbook, ownership, hot-path rules](AGENTS.md) (repo-internal)
- [Arborea ADR 0002 — First-person grid raycaster](docs/adr/0002-first-person-grid-raycaster.md) (repo-internal)
- [Arborea ADR 0007 — Sprite creation pipeline and atlas format](docs/adr/0007-sprite-pipeline.md) (repo-internal)
- [Arborea ADR 0016 — Thin-delegator build agent](docs/adr/0016-thin-delegator-build-agent.md) (repo-internal)
- [Arborea docs/research/sprite-pipeline.md — Sprite creation research and proposal](docs/research/sprite-pipeline.md) (repo-internal)
- [Arborea docs/commit-protocol.md — Commit Protocol: Logical Work Clusters](docs/commit-protocol.md) (repo-internal)
- [Arborea scripts/gate.sh — verification gate](scripts/gate.sh) (repo-internal)
