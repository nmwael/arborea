# GPU-generated game assets

How Arborea gets sprites, textures and outdoor scenery from the local GPU service (arborea-gpu, "VGI"). Decision
record: [ADR 0017](../adr/0017-gpu-generated-game-assets.md). Agent instructions: the `gpu-inference` skill.
Companion portraits: [ai-portraits.md](ai-portraits.md).

## Contract

| Asset | Endpoint | Output |
| --- | --- | --- |
| Companion portrait | `/v1/portraits/generate` | bust crop, opaque, `art/generated/portraits/<slug>.bust.png` |
| Mob / NPC | `/v1/sprites/generate` `kind: figure` | 96×96 RGBA, binary alpha, standing on the bottom edge, 1 px void outline, idle/attack/hurt frames |
| Tree / bush / rock | `/v1/sprites/generate` `kind: object` | 96×96 RGBA billboard, ground-anchored |
| Wall / floor / water / ground | `/v1/textures/generate` `tiling: both` | 96×96 seamless tile, crisp, bevel, 8-shade ramps, dither |
| Sky strip | `/v1/textures/generate` `tiling: x` | 384×128, wraps left/right |
| Forest / cliff face | `/v1/textures/generate` `tiling: x` | 96×96, wraps left/right, distinct top and bottom |

All images are locked to `art/palette/arborea.gpl`. `/v1/images/generate` is concept art only. Never use the portrait
endpoint for mobs or props: it gives an opaque head-and-shoulders crop.

## Workflow

```bash
python3 scripts/asset-recipes.py list                     # jobs and [ok]/[REDO] status
python3 scripts/asset-recipes.py run group:mobs           # server down? it prints the hand-off commands
python3 scripts/asset-recipes.py install mob:wretch --variant 1
npm run sprites:export                                     # rebuild public/sprites/atlas.png
```

1. **Run** a job (`mob:`, `prop:`, `texture:` or `group:mobs|textures|outdoor`). Sprite variants land in
   `art/generated/sprites/candidates/` (ignored by git); textures land in `art/generated/textures/` with a
   `.seam.png` preview.
2. **Pick** a sprite variant without an edge warning ("the cut-out reaches the image edge" means a painted
   backdrop or a cut-off figure). Check texture seam previews.
3. **Install** the pick: idle frames become `saltwatch-<mob>-0.png` / `-1.png` (what the atlas export reads);
   attack/hurt frames become `saltwatch-<mob>-attack0.png` …, `-hurt0.png`.
4. **Approve**: the human approves before anything is copied to `public/` or exported into the atlas. Add a row to
   [sprite-registry.md](sprite-registry.md) with method "GPU sprite (VGI)" and the recipe path.
5. **Commit** the assets with their `.recipe.json`.

New asset: add a job to `scripts/asset-recipes.py` following the existing ones, rather than running a one-off
`gpu-api.py` command, so it can be regenerated later.

## Provenance

Each `.recipe.json` records the endpoint, the full request, seeds, the prompt and negative prompt actually used, the
final palette and model/library versions. `asset-recipes.py list` reads the endpoint to flag assets made the wrong
way. Prompts are original Arborea descriptions; no Ishar names, characters or assets (`content-originality` skill).
