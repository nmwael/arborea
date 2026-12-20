# Sprite creation research and proposal

Date: 2026-12-20

## Question

How should Arborea create, store, and render sprites for its first-person Canvas 2D raycaster — original enemies, pickups, props, and UI portraits — without copying *Ishar 2* assets and without adding an art pipeline the project cannot sustain?

## Context

- Renderer: Canvas 2D grid raycaster in `src/main.ts` (see ADR 0002). Walls are solid-colour vertical stripes; there are no textures, no z-buffer, and no sprites yet.
- The render loop draws at CSS pixel dimensions scaled by `devicePixelRatio` (capped at 2). `imageSmoothingEnabled` is not set, so it defaults to `true`.
- The project has no binary art assets yet and no art tools in the devcontainer. `public/audio/**` is reserved for sound; there is no sprite directory.
- Tone: dark, restrained, original. The Vesper Chain lore (`src/content/lore/`) already supplies locations, hazards, and reagents (e.g. Saltglass, Briar resin, Drowned ink) that sprites should belong to.
- Prior research deferred "Blender/GLB asset pipelines"; that decision still holds.

## Sources

- [Lode's Raycasting III: Sprites](https://lodev.org/cgtutor/raycasting3.html) and [Raycasting IV](https://lodev.org/cgtutor/raycasting4.html) — billboard projection, the 1D per-column z-buffer, back-to-front sorting, directional sprites, alpha handling.
- [Academictutorials: Raycasting III — Sprites](https://academictutorials.com/graphics/graphics-raycasting-iii.asp) — same z-buffer technique explained as a short recipe.
- [Aseprite CLI documentation](https://aseprite.org/docs/cli) — headless batch export of sprite sheets and frame data.
- [Free pixel art software roundup](https://tsubu.art/blog/free-pixel-art-software) and [LibreSprite vs Pixelorama](https://www.libhunt.com/compare-LibreSprite-vs-Pixelorama) — FOSS editor options and licences (Pixelorama MIT, LibreSprite GPLv2, Piskel Apache-2.0).
- [Canvas 2D nearest-neighbour and palette quantization notes](https://dev.to/jimmy_fa_df2a6d4a40947e2a/nearest-neighbor-downsampling-and-palette-quantization-in-canvas-2d-4i4n) — `imageSmoothingEnabled = false` before `drawImage`.
- [RespawnStack: AI pixel-art and sprite generators compared by licence](https://www.respawnstack.com/guides/best-ai-sprite-generators-for-games) — commercial-use terms differ per tool and per plan; many produce "pixel-art style" high-resolution images rather than true pixel grids.
- [Jones Day: US Copyright Office on copyrightability of AI outputs](https://www.jonesday.com/en/insights/2025/02/copyrightability-of-ai-outputs-us-copyright-office-analyzes-human-authorship-requirement) and [Authors Alliance summary](https://www.authorsalliance.org/2025/02/20/copyrightability-and-artificial-intelligence-a-new-report-from-the-u-s-copyright-office/) — human authorship is required; selection, arrangement, and meaningful human edits must be analysed case by case.
- [Sprite atlases and texture packing](https://simplified.media/guides/sprite-atlases) — why one atlas image plus metadata beats many loose images for draw calls and loading.

## Findings

### How sprites work in this renderer

A raycaster cannot z-test sprites with the depth of geometry directly, so the standard approach is:

1. While casting wall rays, store the perpendicular wall distance for each screen column in a reusable 1D `Float32Array` z-buffer.
2. Project each billboard sprite into camera space: depth along the view direction and lateral offset against the camera plane.
3. Sort sprites farthest-to-nearest.
4. Scale sprite height by `screenHeight / depth` and anchor its bottom edge to the projected floor line.
5. Draw only the screen columns where the wall z-buffer distance is greater than the sprite depth; skip transparent pixels.

In Canvas 2D, `drawImage` has no per-pixel depth test. The practical equivalent is to draw a sprite as vertical source sub-rectangles mapped to screen-column runs, checking the z-buffer per run. Contiguous visible columns can be merged into runs to keep the number of `drawImage` calls small. Hard-edged pixel art needs `ctx.imageSmoothingEnabled = false`; semi-transparent pixels can be alpha-blended normally without updating the z-buffer.

### Creation options compared

| Option | Originality | Cohesion / animation | Effort per asset | Tooling fit | Main risk |
| --- | --- | --- | --- | --- | --- |
| Hand-authored pixel art (Aseprite, LibreSprite, Pixelorama, Piskel) | High — every pixel is deliberate | High; layers, palettes, animation tags, frame export | High for a human, low for an agent editing pixels | Good: CLI or scripted export to sheet + JSON | Slow throughput; needs an art brief and palette discipline |
| AI image generation + human/scripted pixel cleanup | Medium; requires real human edits for authorship and to remove artefacts | Low across frames; consistency and true pixel grid are hard | Low for concepts, medium for clean frames | Good for ideation; raw output is not game-ready | Plan-specific licences, non-determinism, fake "pixel-art style" output, provenance |
| Procedural / code-drawn sprites (Node or TS pixel writer) | High — generated from our own code | High for simple shapes; weak for organic characters | Low for props, items, runes, effects | Excellent: deterministic, diffable, tiny, palette-driven | Crude look for creatures and portraits |
| 3D pre-render to sprite sheets (Blender low-poly) | High | High consistency across rotations and animation | High setup and skill cost | Poor for the current container and slice | New toolchain; previously deferred |

### Practical conclusions

- Hand-authored pixel art is the only option that reliably produces cohesive, animatable, fully original sprites at this scale. FOSS editors cover it; Aseprite adds polished CLI batch export if the team pays for it.
- AI generation is useful for moodboards, silhouettes, and placeholder art, not for shipping raw frames. If used, keep prompts and outputs in a provenance log and do a real pixel pass in an editor. The US Copyright Office position means purely generated frames are weak to rely on as protected assets.
- Procedural sprites are a strong complement for pickups, sparks, glints, torches, and other simple animated props, and give the project a zero-asset fallback if an atlas fails to load.
- A shared palette and fixed canvas sizes matter more than the editor choice. Consistency is what makes mixed sources look like one game.
- A single PNG atlas plus JSON metadata is the right runtime shape: one image request, frame rects and animation tags in data, easy to pack and cache. Two-pixel padding between frames prevents bleeding when scaling.

## Proposal

### Recommendation

Adopt a **hand-authored pixel-art pipeline with script-assisted export**, complemented by procedural sprites for simple props and effects. Allow AI image generation for internal concept and placeholder work only, never as a direct shipped asset. Keep source files and a provenance registry in the repo; export one atlas to `public/sprites/` for runtime.

### Art direction spec (v1)

- **Master palette:** 24–32 colours shared by walls, sprites, and UI. Cold slate/blue-greys for stone and night, parchment and rust for warmth, bone white and moss green, one restrained blood-red accent for damage and danger. Define it once in `docs/assets/palette.md` (or a `.gpl`/`.pal` file) and import it into the editor.
- **Pixel rules:** native pixel grid, no anti-aliasing, no soft gradients, 3–4 value ramps per material, light from upper-left, hard transparent background, optional 1px dark outline (`#0e0d0c`, already the floor shadow tone). No dithering except on large surfaces.
- **Canvas sizes (px):** wall tile 64×64; humanoid enemy 64×96 (64×64 body inside plus headroom); small creature 48×48; floor pickup 32×32; prop or wall decoration 64×64; boss 96×128. UI adds party portraits 64×64 (96×96 for the sheet), item icons 32×32, and action glyphs 24×24 — see [ishar2-ui.md](ishar2-ui.md). Keep every frame of a sprite the same size and bottom-centre anchored.
- **Readability:** design for silhouette first; check each sprite at final on-screen size against both the dark floor and the ceiling gradient. Avoid detail smaller than 2×2 px that will disappear when scaled.
- **Animation budget:** start with 2-frame idle loops plus a code-driven hit flash and a 4-frame death fade. Add attack frames and directional views only when combat needs them. Directional sprites are a multiplier (3–8 views per frame) and should be a later decision.
- **Originality:** briefs describe genre function and Arborea's own lore, never Ishar 2 characters, maps, or pixel layouts. No tracing. One sprite per brief, recorded in the provenance registry.

### Asset layout and export

```text
art/sprites/<id>/<id>.aseprite | .pxo | .piskel   # editable sources (binary, small)
docs/assets/sprite-registry.md                   # id, brief, tool, author, licence, cleanup notes
public/sprites/atlas.png                         # runtime atlas, PNG with alpha
public/sprites/atlas.json                        # frames, tags, anchors, dimensions
scripts/export-sprites.mjs (or Aseprite CLI)     # source -> atlas + JSON, run manually or via npm script
```

- Export PNG, never JPEG. Keep the atlas at or below 1024×1024 for the first slice, with 2px padding.
- Use Aseprite-compatible JSON (`frames`, and `meta` with `frameTags`) so any FOSS or paid tool can produce it. A thin TypeScript loader maps it into typed records; the game can also keep a tiny hand-written manifest that names logical sprite ids, `heightTiles`, and animation tags.
- Loading is async (`Image.decode()` + `fetch`). Boot should wait for the atlas, and the renderer should fall back to the current solid-colour look (or a flat silhouette) if loading fails.

### Runtime integration sketch

Suggested ownership: Content defines logical sprite ids and animation metadata; Developer implements `src/render/sprites.ts`; Director wires it into `src/main.ts`; QA adds a Playwright screenshot check.

```ts
export interface SpriteFrame { x: number; y: number; w: number; h: number; }
export interface SpriteAnim { frames: string[]; fps: number; loop: boolean; }
export interface SpriteDef {
  frames: Record<string, SpriteFrame>;
  anims: Record<string, SpriteAnim>;
  heightTiles: number;        // 1 = same height as a wall
  anchor: "bottom-center";
}
export interface SpriteInstance { spriteId: string; x: number; y: number; anim?: string; }
```

Renderer rules:

- Add a reusable per-column `Float32Array` z-buffer to the wall pass; no per-frame allocation in the loop.
- Project with the camera plane (Lode's inverse-determinant form), cull sprites behind the player or outside the FOV, sort far-to-near.
- Draw the sprite bottom edge on the projected floor line: `floorY = height / 2 + wallHeight / 2`; sprite pixel height is `heightTiles * wallHeight`.
- Occlude per screen-column run against the z-buffer. Use nearest-neighbour (`imageSmoothingEnabled = false`) and integer-snapped destination coordinates.
- Shading: start without per-sprite distance darkening; add 3–4 pre-generated shade variants or a cached offscreen tint only when needed. Day/night can be a screen-space overlay after the scene, applied to walls and sprites together, with a later exception list for glowing sprites. Avoid `ctx.filter`, which is slow and inconsistent.
- DPR and resolution: for the first slice, stay on the current native-resolution canvas and snap destinations to device pixels. Before the tile and sprite library grows, decide in a separate ADR whether to render the world into a fixed low-resolution backbuffer (for example 384×216) and upscale with nearest-neighbour for a consistent pixel size across windows.

### First playable slice

Goal: "When I walk into the Saltwatch signal room, I see a wretch billboard standing on the floor, correctly scaled and hidden behind walls, and I can pick up a Saltglass shard."

1. **Art (first three assets):** one enemy (`saltwatch.wretch`, 64×96, 2-frame idle, front-facing), one pickup (`reagent.saltglass`, 32×32, 2-frame glint), one optional wall prop (`prop.bell-stump`, 64×64). Author them at native size in a FOSS editor using the master palette.
2. **Export:** one atlas with the three sprites and a JSON manifest, committed under `public/sprites/`.
3. **Renderer:** wall z-buffer, billboard projection, floor anchoring, per-column occlusion, depth sorting, nearest-neighbour scaling, solid-colour fallback. Export the renderer as a typed function instead of growing `src/main.ts`.
4. **Smoke test:** place one sprite in the starter map and one behind a wall; capture Playwright screenshots at two distances. Build and existing tests pass.

**Cut list for the slice:** directional views, attack/death frames, per-sprite lighting, portraits/UI icons, atlas packing tooling beyond a manual export, WebP, fixed low-resolution backbuffer, Blender or 3D pre-renders, AI-generated shipped art.

### Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Art becomes a bottleneck | Start with three assets; reuse palette ramps and a silhouette template; procedural sprites for picks and glints. |
| Mixed-style sprites look incoherent | Enforce one palette, fixed canvas sizes, and a short style checklist in every brief. |
| AI-generated assets carry licence or originality doubt | Concepts only; human/scripted pixel cleanup; provenance registry; no artist-style prompts. |
| Texture bleeding or blurry pixels | Padding in the atlas, nearest-neighbour smoothing off, integer-snapped destinations. |
| Sprite rendering slows the frame loop | Reusable z-buffer and buffers, merge visible column runs, keep sprite count bounded in a room. |
| Scope creep into full 2.5D assets | Hold the cut list; revisit after the first slice is playtested. |

## Open questions

1. Do we adopt a fixed low-resolution backbuffer now (bigger renderer change, more consistent retro pixels) or stay at native resolution for the first slice?
2. Which FOSS editor is the team standard — Pixelorama, LibreSprite, or Piskel — and do we pay for Aseprite to get headless CLI export?
3. Should a new `art` ownership area or an "assets" skill be added, or do sprite briefs stay under Content and export scripts under Tooling?

## Next steps

- Review and approve this direction, then record it as ADR 0007.
- Add the palette file, the provenance registry template, and the three slice briefs.
- Implement the z-buffer and `src/render/sprites.ts`, then wire the slice into the map.
