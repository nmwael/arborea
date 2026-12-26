# 0021: Saltwatch is the reference island; per-pixel filtered surfaces in the raycaster

- Date: 2026-12-26
- Status: Accepted

## Context

Saltwatch looked bad in game although its textures were fine as images. Two causes, both in the renderer:

1. `src/render/raycaster.ts` drew every wall, floor, ceiling and sky piece as a PixiJS `Sprite` whose texture was a 1x1 frame of the source (one texel stretched over 2x8 px of floor, 2x16 px of ceiling, a full column of sky). Nothing was ever filtered, so distant surfaces point-sampled a 200 px texture and shimmered; `scaleMode = linear` had no effect on a single texel. Further: the sky was squashed into each column's sky band (stretching differently under every wall height), and floor textures were chosen from the wall cell instead of the floor cell, giving vertical colour stripes.
2. Dithered textures made the aliasing worse. An A/B run (`scripts/ab-compare.mjs`) with dithering off lowered the shimmer figure 9.40 to 7.07 but left the sky and far floor blocky, which pointed at the sampler.

## Decision

1. **Per-pixel filtered surfaces.** `src/render/surfaces.ts` keeps a mip chain per texture and samples it per pixel into one framebuffer texture: nearest texel when a texel covers a pixel or more (pixel art stays crisp up close), bilinear on the mip matching the texel footprint when minified. Floors and ceilings are cast per row to the cell they actually show and pick that cell's texture. The sky is anchored to the horizon (rows depend only on the screen row). Walls are upright. A ceiling texture that is the sky texture is drawn as sky.
2. **Fallback.** If texture pixels or a 2D canvas are unavailable (happy-dom unit tests), the previous strip-sprite path runs unchanged.
3. **Saltwatch is the reference.** Saltwatch defines the visual and technical bar; other islands are brought up to it, not the other way round:
   - Textures 200 px, sprites 96 px, palette `art/palette/arborea.gpl`; a texture setting ships only after an A/B in game (`asset-recipes.py run --ab`, `ab-apply`, `ab-compare`, see the `gpu-textures` skill).
   - Renderer rules above apply to every island; new surface types go through `surfaces.ts`.
   - `node scripts/ab-compare.mjs --variants base@saltwatch,base@thornhollow,base@emberfall --reference base@saltwatch --budget 1.25` fails when another island's shimmer figure exceeds Saltwatch's by 25%. The figure only catches noise; it does not catch an island that looks generic.

## Consequences

### Positive

- Distant walls, floor and sky no longer shimmer; Saltwatch shows its real floor (grass and cobble per cell) and a horizon-anchored overcast sky.
- Measured in headless software Chrome: a full 1280x720 frame fell from about 117 ms to 33 ms (half scale 33 ms to 17 ms), because one texture upload replaces thousands of sprites.
- The standard is checkable (`--reference`) and the process for changing it is defined (A/B first).

### Negative / follow-ups

- This is a CPU software rasteriser that uses PixiJS only to present a canvas texture. It is not idiomatic PixiJS: the best practice is a GPU fragment shader (custom `Mesh`/`Filter`) sampling textures with `autoGenerateMipmaps` and trilinear or anisotropic filtering, which would cost almost nothing on a real GPU. It was not chosen because ADR 0020 requires a working CanvasRenderer fallback (shaders do not run there) and headless BDD runs on software rendering. A shader path with this CPU path as the fallback is the next step if full-resolution frame time matters on real hardware.
- The CPU path scales with pixel count; `?renderScale=` remains the lever.
- Thornhollow and Emberfall currently reuse Saltwatch's walls and sky with a generic stone floor. They pass the noise budget but are not yet at the reference bar: each needs its own wall, floor and sky set generated through the A/B flow.
