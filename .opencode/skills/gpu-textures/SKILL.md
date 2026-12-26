---
name: GPU Textures
description: Generate seamless Arborea wall, floor, water, ground, sky and forest/cliff textures on the local GPU, as variant sets so a corridor does not look like one repeated strip. Use for any tile or outdoor face request.
---

# GPU Textures

Load `gpu-inference` first (health check, standards, hand-off). Contract: `docs/assets/gpu-assets.md`.

## Variant sets (always, for anything repeated)

A wall or floor used on many cells needs several looks, picked per cell by a hash of its coordinates, or a
corridor reads as one long strip. `asset-recipes.py` generates sets (`TEXTURE_VARIANTS`): one seed plus **rolled
copies** (the tile shifted by half its size: wall, floor and ground get 4, forest and cliff faces 2). A roll is the same
material and scale by construction and stays seamless. **Do not add seeds blindly:** measured on the wall, seed 1 was
bricks and seed 2 a noisy pale pattern, so the mix looked like a patchwork. If the rolls repeat too visibly, look at
other seeds one tile at a time, keep only matching ones, and then raise `seeds` for that texture. The files are `saltwatch-wall-0.png` ... `-3.png`; `saltwatch-wall.png` stays = variant 0 for code that
loads one tile. The renderer picking variants is tracker item GPL-08.

```bash
python3 scripts/asset-recipes.py run texture:wall          # or group:textures, group:outdoor
python3 scripts/asset-recipes.py preview texture:wall      # writes saltwatch-wall.mix.png: 12x3 random cells
```

Open the mix preview: if the repetition is still obvious, or one variant stands out (different brightness or
mortar colour), regenerate with other seeds or reword the prompt. Look at each `.seam.png` for visible seams.
Textures are written in place; no `install` step. The human approves before anything is copied to
`public/textures/`.

New texture: add a line to `TEXTURES` (and `TEXTURE_VARIANTS`) in `scripts/asset-recipes.py`, then run it.

```bash
python3 .devcontainer/gpu-api.py texture \
  --prompt "weathered grey granite block wall, salt crust, moss in the joints, overcast light" \
  --template bricks --rows 6 --cols 4 --seed 3 --count 2 \
  --palette-gpl art/palette/arborea.gpl --size 64 --seam-preview \
  --out art/generated/textures/saltwatch-wall.png
```

- Textures are tileable by default, using circular padding, so the edges wrap with no seam. `--seam-preview` writes
  `<out>.seam.png`, a 2×2 tiled preview. Look at it before accepting a tile. `--tiling x` wraps left/right only
  (see "Outdoor areas").
- Structure guides: `--template bricks|flagstones|planks` (with `--rows/--cols/--template-seed/--structure-strength`),
  or `--edge-map file.png` (white lines on black) for your own layout.
- The prompt describes material and wear only. The server adds a texture negative prompt (no perspective, objects or text).

## Outdoor areas (open-air islands)

An open-air island is built from four parts, the way grid-based first-person games of the era did it. The
renderer side is GPL-07; generate the assets with ASSET-06.

| Part | Command |
|---|---|
| Sky panorama above the horizon | `texture --tiling x --width 1536 --height 512 --size 384x128` |
| Ground: grass, dirt, sand | `texture` (default tiling both) |
| Map edge: forest, hedge, cliff, palisade as opaque wall faces | `texture --tiling x` |
| Trees, bushes, rocks standing in the open | `sprite --kind object` (skill `gpu-sprites`) |

```bash
# wrapping sky band with a horizon
python3 .devcontainer/gpu-api.py texture --tiling x --width 1536 --height 512 --size 384x128 \
  --prompt "wide panoramic daytime sky above a calm sea, soft cumulus clouds, distant low green hills on the horizon, painterly fantasy landscape" \
  --seed 5 --count 2 --palette-gpl art/palette/arborea.gpl --seam-preview --out art/generated/textures/<island>-sky.png

# forest wall face (wraps left/right, has a top and a bottom)
python3 .devcontainer/gpu-api.py texture --tiling x \
  --prompt "dense wall of deciduous forest seen from a clearing, thick tree trunks and leafy green foliage fill the whole frame, ferns and bushes at the base, painterly fantasy RPG" \
  --seed 7 --count 2 --palette-gpl art/palette/arborea.gpl --seam-preview --out art/generated/textures/<island>-forest.png

```

- `--tiling x` wraps left/right only, so a panorama or a forest face can repeat around the player while keeping a
  sky at the top and ground at the bottom. Its default negative prompt allows a horizon. The seam preview is 2×1.
- `--size` on a wrapped axis must divide the master evenly (1536/384, 1080/216). Omit `--width`/`--height` and the master follows `--size` automatically.
- Walls with a see-through sky (a treeline with sky between the trunks) are **not** supported: SDXL paints a whole
  landscape instead of a treeline on a plain sky, and no cut-out gave a clean edge. Use opaque forest faces at the
  map edge and tree billboards in the open.
- Ground tiles: say "seen from above" and "even soft daylight" so they read as floor, not as a landscape.

## Water and other hard materials

SDXL paints water badly as a top-down tile (it adds sand, pebbles and foam). Use the water-only palette
`art/palette/arborea-water.gpl` (teal, slate, salt: the full palette snaps mid-tones to umber and reads as sand), a
prompt of dense small ripples ("rippling water surface, dense small ripples all over, dark teal, lit from above,
uniform, game tile") and check candidates; fall back to the ramp/dither of a plain two-colour tile if none reads as
water.

## Checklist

- Seamless (look at the seam preview), locked to `arborea.gpl` (water: `arborea-water.gpl`), 5-8 colours, crisp.
- A variant set per repeated material, and the mix preview checked.
- Recipe's `endpoint` is `/v1/textures/generate`; outdoor faces and the sky were made with `--tiling x`.

## A/B comparison (try a setting before shipping it)

Never judge a texture setting from the PNG alone: sampling at distance changes how it reads. Compare it in the game.

1. Generate the variant into a side folder; shipped files are untouched:
   `python3 scripts/asset-recipes.py run texture:wall texture:floor texture:sky --ab nodither --set dither=none`
   (`--set FLAG[=VALUE]` adds any client flag: `dither=none`, `dither-strength=0.1`, `no-cleanup`, `palette-auto=24`, `size=256`).
   Output goes to `art/generated/ab/<name>/textures/`; `ab-list` shows what exists.
2. `python3 scripts/asset-recipes.py ab-apply <name>` builds a complete texture set in `public/textures/ab/<name>/`
   (every shipped texture, with the variant laid over it). The game loads it with `?ab=<name>`.
3. `node scripts/ab-compare.mjs --variants base,<name>[,<name2>]` screenshots each one (`base` = shipped) and writes a
   side-by-side sheet plus a noise figure (shimmer in sky and far walls; lower is calmer). Look at the sheet; the number
   only flags shimmer, it cannot tell calm from blurry.
4. Ship the winner by re-running the job without `--ab` (same flags without `--set` only if it became the default in
   `asset-recipes.py`), then copy per the usual texture flow. `art/generated/ab/` and `public/textures/ab/` are gitignored.
