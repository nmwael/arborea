# Sprite provenance registry

Every shipped sprite is listed here before it enters `public/sprites/atlas.json`. Record method, source, tool, licence/terms, and cleanup. Never ship raw AI-generated output; concepts belong in the notes column only. GPU sprites from `/v1/sprites/generate` are finished assets, not raw output (ADR 0017): record method "GPU sprite (VGI)", the `scripts/asset-recipes.py` job and the `.recipe.json` path. See `gpu-assets.md`.

| Sprite id | Source file | Method | Tool / author | Licence / terms | Cleanup notes |
| --- | --- | --- | --- | --- | --- |
| `saltwatch.wretch` | `scripts/export-sprites.mjs` | Scripted original pixel art | Arborea project | Original project work | Drawn from the palette and brief in `sprite-briefs.md`; no external reference. |
| `reagent.saltglass` | `scripts/export-sprites.mjs` | Scripted original pixel art | Arborea project | Original project work | Drawn from the palette and brief in `sprite-briefs.md`. |
| `prop.bell-stump` | `scripts/export-sprites.mjs` | Scripted original pixel art | Arborea project | Original project work | Drawn from the palette and brief in `sprite-briefs.md`. |
| `ui.portrait.wayfarer` | `scripts/export-sprites.mjs` | Scripted original pixel art | Arborea project | Original project work | Original hooded traveller; no resemblance to Ishar 2 portraits. |
| `ui.glyph.*` | `scripts/export-sprites.mjs` | Scripted original pixel art | Arborea project | Original project work | Interact, First Aid, Map, Pack glyphs at 24×24. |

## Template row

| Sprite id | Source file | Method (hand pixel art / scripted / AI-assisted concept) | Tool / author | Licence / terms | Cleanup notes |
| --- | --- | --- | --- | --- | --- |
