# GPU-generated game assets

How Arborea gets sprites, textures and outdoor scenery from the local GPU service (arborea-gpu, "VGI"). Decision
record: [ADR 0017](../adr/0017-gpu-generated-game-assets.md). Agent instructions: the `gpu-inference` skill.
Companion portraits: [ai-portraits.md](ai-portraits.md).

## Contract

> **Sizes are pinned by the recipes.** The server's default frame is now 216×216 (45 sampler steps), but
> `scripts/asset-recipes.py` passes `--size` explicitly (96 sprites and tiles, 64 busts and effects, 48 item icons), so
> the sizes in the table below are what Arborea requests. To move the game to 216 px, change the sizes in the recipes,
> regenerate every set (mixing 96 and 216 px art would look inconsistent) and check the atlas and render cost.

| Asset | Endpoint | Output |
| --- | --- | --- |
| Companion portrait | `/v1/portraits/generate` | bust crop, opaque, `art/generated/portraits/<slug>.bust.png` |
| Humanoid mob / NPC | `/v1/sprites/generate` `kind: humanoid` | 96×96 RGBA, binary alpha, bare face with glowing eyes and visible hands, brightened, 1 px void outline, idle/attack/hurt frames |
| Animal / creature / non-humanoid monster | `/v1/sprites/generate` `kind: creature` | same, head, eyes and limbs visible |
| Tree / bush / rock / decoration | `/v1/sprites/generate` `kind: object` | 96×96 (or 24-32 for small decor) RGBA billboard, ground-anchored |
| Weapon / equipment / consumable / spell icon | `/v1/items/generate` | 48×48 (32 small) RGBA icon, centred, outlined |
| Attack / impact / fire / heal effect | `/v1/effects/generate` | 64×64 RGBA, 4 frames `fx0..`, motion grow / wipe / rise |
| Wall / floor / water / ground | `/v1/textures/generate` `tiling: both` | a **variant set** of 2-4 seamless 96×96 tiles (shared palette, `<name>-0..N.png`, base name = variant 0), crisp, bevel, 8-shade ramps, dither |
| Sky strip | `/v1/textures/generate` `tiling: x` | 384×128, wraps left/right |
| Forest / cliff face | `/v1/textures/generate` `tiling: x` | 96×96, wraps left/right, distinct top and bottom |

All images are locked to `art/palette/arborea.gpl`. `/v1/images/generate` is concept art only. Never use the portrait
endpoint for mobs or props: it gives an opaque head-and-shoulders crop.

## API reference (OpenAPI)

arborea-gpu is a FastAPI server, so the contract is machine-readable: live at `$VGI_API_BASE/openapi.json` (and
`/docs`), committed in arborea-gpu as `docs/openapi.json` (a test fails when it is stale) and copied here as
`vgi-openapi.json` for when the server is down. `python3 .devcontainer/gpu-api.py schema v1/sprites/generate` prints
one endpoint's fields compactly; `schema --update` refreshes the copy from the live server. This file is the
authority for field names and defaults; the tables above say which endpoint fits which asset.

## Workflow

```bash
python3 scripts/asset-recipes.py list                     # jobs and [ok]/[REDO] status
python3 scripts/asset-recipes.py run group:mobs           # server down? it prints the hand-off commands
python3 scripts/asset-recipes.py install mob:wretch --variant 1   # also prop:, item:, effect:
python3 scripts/asset-recipes.py preview texture:wall     # mixed strip of the variants: one repeated tile?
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
way. Skills: `gpu-inference` (router), `gpu-sprites`, `gpu-textures`, `gpu-items-fx`; owners by asset are in the router's table (`content`: mobs, props, textures, portraits; `ui`: items; `developer`: effects; `sound`: audio; `tooling`: atlas export). Prompts are original Arborea descriptions; no Ishar names, characters or assets (`content-originality` skill).
