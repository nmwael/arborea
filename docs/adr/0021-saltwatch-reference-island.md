# 0021: Saltwatch is the reference island; per-pixel filtered surfaces in the raycaster

- Date: 2026-12-26
- Status: Accepted

## Context

Saltwatch looked bad in game although its textures were fine as images. Two causes, both in the renderer:

1. `src/render/raycaster.ts` drew every wall, floor, ceiling and sky piece as a PixiJS `Sprite` whose texture was a 1x1 frame of the source (one texel stretched over 2x8 px of floor, 2x16 px of ceiling, a full column of sky). Nothing was ever filtered, so distant surfaces point-sampled a 200 px texture and shimmered; `scaleMode = linear` had no effect on a single texel. Further: the sky was squashed into each column's sky band (stretching differently under every wall height), and floor textures were chosen from the wall cell instead of the floor cell, giving vertical colour stripes.
2. Dithered textures made the aliasing worse. An A/B run (`scripts/ab-compare.mjs`) with dithering off lowered the shimmer figure 9.40 to 7.07 but left the sky and far floor blocky, which pointed at the sampler.

## Decision

1. **GPU shader first (idiomatic PixiJS).** `src/render/gpuSurfaces.ts` renders floor, ceiling, sky and walls in one fragment shader on a PixiJS `Mesh` with a custom `Shader`, sampling a single mipmapped texture atlas with hardware trilinear filtering (`textureGrad` with analytic gradients). Tiles carry a 16 px gutter of their own wrapped content so `fract()` repeats have no seams or neighbour bleed up to mip level 5; beyond that the shader blends to the tile's average colour. The CPU still casts the rays (z-buffer, billboards) and uploads per-column wall data as a plain RGBA8 texture (alpha always 255, no float textures) plus a floor-tile grid. It is used whenever WebGL2 is available; `?gpu=0` forces it off for comparison.
2. **CPU per-pixel fallback.** `src/render/surfaces.ts` keeps a mip chain per texture and samples it per pixel into one framebuffer texture, used when WebGL2 is unavailable (canvas renderer): nearest texel when a texel covers a pixel or more (pixel art stays crisp up close), bilinear on the mip matching the texel footprint when minified. Floors and ceilings are cast per row to the cell they actually show and pick that cell's texture. The sky is anchored to the horizon (rows depend only on the screen row). Walls are upright. A ceiling texture that is the sky texture is drawn as sky.
3. **Strip sprites last.** If texture pixels or a 2D canvas are unavailable (happy-dom unit tests), the previous strip-sprite path runs unchanged.
4. **Sky.** The sky is a 6:1 panorama (360 degrees around, 60 degrees of elevation, bottom edge = horizon) mapped by elevation angle (`skyRow`, shared by the shader and the CPU path), so it keeps its proportions and walls cover it instead of squashing it per column. In the shader it has its own mipmapped sampler that repeats horizontally. The earlier bulk regeneration had turned the 384x128 panorama recipe into a 200x200 square stretched about 30x horizontally, which is what made the sky read as streaks. The shipped sky is now a bright Atlantic trade-wind sky (`art/palette/arborea-sky.gpl`, no dither) chosen from three seeds.
5. **Saltwatch is the reference.** Saltwatch defines the visual and technical bar; other islands are brought up to it, not the other way round:
   - Textures 200 px, sprites 96 px, palette `art/palette/arborea.gpl`; a texture setting ships only after an A/B in game (`asset-recipes.py run --ab`, `ab-apply`, `ab-compare`, see the `gpu-textures` skill).
   - Renderer rules above apply to every island; new surface types go through `surfaces.ts`.
   - `node scripts/ab-compare.mjs --variants base@saltwatch,base@thornhollow,base@emberfall --reference base@saltwatch --budget 1.25` fails when another island's shimmer figure exceeds Saltwatch's by 25%. The figure only catches noise; it does not catch an island that looks generic.

## Consequences

### Positive

- Distant walls, floor and sky no longer shimmer; Saltwatch shows its real floor (grass and cobble per cell) and a horizon-anchored overcast sky.
- Measured in headless software Chrome, against the old strip renderer (about 117 ms per full 1280x720 frame): the CPU per-pixel path takes 33 ms. The shader path matches the CPU image closely (mean difference 3/255; 0.2% of pixels differ visibly) and moves the per-pixel work to the GPU.
- The standard is checkable (`--reference`) and the process for changing it is defined (A/B first).

### Negative / follow-ups

- Three render paths now exist (shader, CPU per-pixel, strips). The shader path is the one that ships on real hardware; the other two keep the canvas fallback of ADR 0020 and the unit tests working. Headless BDD runs on software WebGL, so it exercises the shader but not at GPU speed: measured in that environment a full 1280x720 frame is about 66 ms on the shader path against 33 ms on the CPU path, which says nothing about real GPUs.
- The CPU path scales with pixel count; `?renderScale=` remains the lever.
- Thornhollow and Emberfall currently reuse Saltwatch's walls and sky with a generic stone floor. They pass the noise budget but are not yet at the reference bar: each needs its own wall, floor and sky set generated through the A/B flow.
