# 0017: GPU-generated sprites and textures through fixed recipes

- Date: 2026-12-23
- Status: Accepted (amends 0007)

## Context

ADR 0007 limited AI image generation to internal concepts, because raw AI sprite sheets had inconsistent frames,
fake pixel grids and no palette discipline. Since then the human's host runs **arborea-gpu** (VGI,
`http://host.docker.internal:8188`), which returns finished retro assets rather than raw renders: cut-out sprites in
a transparent frame with binary alpha and aligned animation frames, seamless textures, all palette-locked to
`art/palette/arborea.gpl`, each with a `.recipe.json`. Agents still produced bad assets because they only knew the
portrait path: commit 3a06f8c regenerated the Saltwatch mobs through `/v1/portraits/generate` and got opaque bust
crops. The contract between Arborea and VGI has to be written down and enforced in tooling, not left to each agent.

## Decision

We will ship GPU-generated sprites and textures when they come from the asset endpoint that matches the asset, via
a versioned recipe in `scripts/asset-recipes.py`, and a human approves them. The contract:

| Asset | VGI endpoint | Arborea entry point |
| --- | --- | --- |
| Companion portrait (party panel bust) | `POST /v1/portraits/generate` | `.devcontainer/arborea-portrait.py` |
| Humanoid mob / NPC billboard | `POST /v1/sprites/generate`, `kind: humanoid` (face, eyes, hands) | `asset-recipes.py run mob:<name>` |
| Animal / creature billboard | `POST /v1/sprites/generate`, `kind: creature` | `asset-recipes.py run mob:<name>` |
| Tree / bush / rock billboard | `POST /v1/sprites/generate`, `kind: object` | `asset-recipes.py run prop:<name>` |
| Wall, floor, water, ground tile | `POST /v1/textures/generate`, `tiling: both` | `asset-recipes.py run texture:<name>` |
| Sky strip, forest or cliff face | `POST /v1/textures/generate`, `tiling: x` | `asset-recipes.py run texture:<name>` |
| Weapon / equipment / spell icon | `POST /v1/items/generate` | `asset-recipes.py run item:<name>` |
| Attack / impact / fire / heal effect | `POST /v1/effects/generate` | `asset-recipes.py run effect:<name>` |
| Music, ambience, SFX | `POST /v1/audio/generate` | `.devcontainer/gpu-api.py audio` / `sfx` |

- `/v1/images/generate` (raw SDXL) stays concept-only, as in 0007. The portrait endpoint is only for companion
  faces. `gpu-api.py` refuses `portrait`/`image` output under `sprites/` or `textures/`.
- VGI is generic and stateless. Arborea owns the prompts, seeds, palette, sizes and which assets ship, all in
  `scripts/asset-recipes.py` (ADR 0015: written once, versioned).
- Sprite candidates go to `art/generated/sprites/candidates/` (not committed); `asset-recipes.py install` copies the
  picked variant to the shipped names that `scripts/export-sprites.mjs` reads.
- Provenance is the committed `.recipe.json` next to each asset: endpoint, full request, seeds, prompt actually
  used, palette and model versions. `asset-recipes.py list` marks an asset `[REDO]` when its recipe endpoint is wrong.
- Agents load the `gpu-inference` router, then `gpu-sprites`, `gpu-textures` or `gpu-items-fx`. `content` owns mobs,
  props, textures and portraits; `ui` item icons; `developer` combat effects; `sound` generated audio; `tooling` the
  atlas export and the recipe script. Repeated textures are generated as variant sets so the renderer can vary cells.
  Agents run the jobs themselves, pick variants by looking at them, and install the pick. When the server is down, `/asset-gen <slug|job>` hands the exact command to the human.

## Consequences

### Positive

- Organic creatures and natural textures look far better than scripted pixel art, while staying on the palette.
- Any asset can be regenerated exactly from its recipe; the endpoint check makes misuse visible.
- Agents run a named job instead of composing endpoint flags.

### Negative

- Depends on the human's GPU host being up; otherwise generation is a hand-off.
- Variants still need a human (or careful agent) pick: edge warnings flag bad cut-outs, not bad taste.
- Animation frames are derived from one figure (sway, lunge, flash), not drawn poses.
- `export-sprites.mjs` must learn the attack/hurt frames (ASSET-04).

## Alternatives considered

- Let agents call the endpoints directly from the skill text: that is what produced the portrait-endpoint mobs;
  rejected.
- Keep 0007 as is (scripted pixel art only): too crude for creatures and outdoor scenery; rejected.
- Put Arborea's asset list into VGI: breaks VGI's generic, stateless scope; rejected.

## Validation

`asset-recipes.py list` shows no `[REDO]` for the Saltwatch mobs and textures (ASSET-04, ASSET-05), every shipped
sprite has a registry row and a recipe with `/v1/sprites/generate`, and the atlas renders the mobs with transparent
backgrounds in game. Revisit if the GPU host goes away or hand-drawn art replaces generated assets.
