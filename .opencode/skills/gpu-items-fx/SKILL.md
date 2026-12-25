---
name: GPU Items and Effects
description: Generate Arborea weapon, armour, equipment, consumable and spell icons and animated attack, impact, fire and heal effects on the local GPU. Use for inventory icons, equipment art and combat visual effects.
---

# GPU Items and Effects

Load `gpu-inference` first (health check, standards, hand-off). Contract: `docs/assets/gpu-assets.md`.

## Items: weapons, equipment, consumables, keys, spell icons

`POST /v1/items/generate` (`gpu-api.py item`) cuts one item out of a white background and centres it in a
transparent frame (default 96; **use 48 for pack icons**, 32 for tiny ones). `--slot` steers framing: `weapon` and
`tool` lie diagonally, tip up and right; also `shield armor helmet boots accessory consumable key scroll spell`.
Prompt the item only ("a rusty curved sailor's cutlass with a worn leather grip"); the server adds the icon
framing and bans hands, stands and sets.

```bash
python3 scripts/asset-recipes.py run item:rusty-cutlass       # or group:items; 4 variants, 48 px, outlined
python3 scripts/asset-recipes.py install item:rusty-cutlass --variant 1   # -> art/generated/items/rusty-cutlass.png
```

Pick a variant with the whole item, no white backing, no hand. Spell icons (`--slot spell`) often keep a white
backing: prefer an effect for a spell's visual. Which items exist is `content`'s call (item data lives in
`src/content`); the `ITEMS` table in `scripts/asset-recipes.py` is a proposed Saltwatch starter kit. Add an item:
one line (slot, prompt, seed).

## Effects: attack, spell and impact animations

`POST /v1/effects/generate` (`gpu-api.py effect`): SDXL paints a glow on pure black, brightness becomes alpha, and
the one image becomes `--frames N` (1-6) frames named `fx0..` with a motion: `grow` (impact, burst: swells and
dissolves), `wipe` (slash: revealed left to right), `rise` (fire, heal: drifts up). Server default is 216; the recipes pin 48 for item icons and 64 for effects.

```bash
python3 scripts/asset-recipes.py run effect:slash             # or group:effects; 4 variants x 4 frames
python3 scripts/asset-recipes.py install effect:slash --variant 2   # -> art/generated/effects/slash-fx0.png ...
```

Look at each variant's `.sheet.png`. Prompt **one** effect ("one single curved white and gold sword slash
streak"): multi-object prompts give repeated patterns. A warning that the effect reaches the image edge means the
background was not black; skip that variant. Draw the frames over the target for a few ticks; the glow is bright,
so it should read against dark walls.

## Checklist

- Items: whole, centred, outlined, locked to `arborea.gpl`; recipe endpoint `/v1/items/generate`.
- Effects: one clean effect per variant, frames aligned and same size, recipe endpoint `/v1/effects/generate`.
- Shipping icons and frames into `public/` and wiring them in is a `ui` (icons) or `developer` (combat effects) unit.
