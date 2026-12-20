---
name: Raycaster
description: Implement and debug the first-person grid dungeon raycaster in Canvas 2D. Use for rendering, lighting, sprites, resize, or raycasting bugs.
---

# Grid raycaster

## When to use

Use this skill for wall projection, fisheye correction, fog/shading, floor and ceiling, sprite billboards, DPR/resize handling, or raycaster performance.

## Steps

1. Confirm the collision grid and the rendering grid are the same data source.
2. Cast one ray per screen column, using DDA or a bounded step loop; never allow an infinite loop.
3. Use perpendicular distance (or `distance * cos(angle - playerAngle)`) for wall height to avoid fisheye distortion.
4. Clamp wall height and shade by corrected distance; handle exact axis-aligned rays without producing `NaN`.
5. Draw ceiling and floor as gradients before walls; keep UI outside the renderer.
6. Reuse vectors and avoid per-frame array or object creation in the hot loop.
7. Handle `devicePixelRatio`, canvas resize, and style-size separation.
8. Export a render function that takes a typed view state; do not edit `src/main.ts` directly.

## Success criteria

- No `NaN`, infinite loops, or wall flicker at grid boundaries.
- Resizing keeps the projection centered.
- Movement and rendering agree on wall tiles.
- Frame loop avoids avoidable allocations.
