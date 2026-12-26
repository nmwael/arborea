---
name: GPU Sprites
description: Generate cut-out Arborea mob, NPC, creature and prop sprites with idle, attack and hurt frames on the local GPU, install the picked variant and rebuild the atlas. Use for any monster, non-hostile creature, tree, bush, rock or decoration billboard.
---

# GPU Sprites

Load `gpu-inference` first (health check, standards, hand-off). Contract: `docs/assets/gpu-assets.md`.

## Pick the kind

| Asset | `--kind` | Framing the server adds |
|---|---|---|
| Person, undead, humanoid monster, NPC | `humanoid` | front view, **bare face with glowing eyes**, hands visible with fingers, arms away from the body, rim light; negative bans hoods, hidden hands, side/back views |
| Animal, crab, beast, non-humanoid monster | `creature` | front view, **head and bright eyes visible**, all limbs separate, readable silhouette, rim light |
| Either, plain framing (legacy) | `figure` | full body on white, no face/hand guidance |
| Tree, bush, rock, signpost, decoration | `object` | subject first, white background, keeps airy foliage |

`humanoid` and `creature` also brighten the figure (`--lift 0.75`, gamma) because dark figures lose face and
hands at 96 px. The server also asks for cel shading, bold dark outlines and flat colours, and sprites default to no dither and a 1 px
margin: painterly texture and dither turn to mush at 96 px (do not add "painterly" or "chunky large head" wording: the
latter turns full-body figures into busts). With attack frames the resting figure is drawn smaller to leave room for the
lunge; if a mob is too small on screen, generate `idle` only or fewer attack frames.
**Eyes and expression:** at 96 px a full-body head is ~12 px wide, so eyes and expression vanish. For a mob whose
face matters (a boss, a talker, a close-up), set `MOB_FRAMING["name"] = "upper"` in `scripts/asset-recipes.py` (or
`--framing upper`): a waist-up portrait with the face a quarter of the frame, eyes and expression clearly readable;
the cost is that it becomes head-and-shoulders and hands mostly drop out. Keep crisp on (off is softer).
Never prompt "hooded", "cloaked" or "faceless" for a mob you want to read: those render as black blobs.

## One creature per install (hard rule)

Idle, attack and hurt frames must come from the same candidate. Use only `asset-recipes.py install mob:<name> --variant N`.
Do not run `gpu-api.py sprite --out art/generated/sprites/<name>.png` (or a bulk "regenerate at larger size" pass): the
client's variant files `<name>-0.png`/`-1.png` overwrite the idle frames and the attack/hurt frames stay from an older
run, so one mob shows as several monsters. After installing, look at idle0, idle1, attack1 and hurt0 side by side.
`tests/spriteConsistency.test.ts` checks frame sizes and stray files. Changing the size means re-running and
re-installing every frame of that mob.

## Workflow (do the work, not only the tooling)

```bash
python3 scripts/asset-recipes.py list                         # [REDO] = wrong endpoint or old standard
python3 scripts/asset-recipes.py run mob:wretch               # 4 variants with idle/attack/hurt frames; or group:mobs, prop:pine
# look at art/generated/sprites/candidates/*.idle0.png and the sheets: face, eyes and hands readable? no edge warning?
python3 scripts/asset-recipes.py install mob:wretch --variant 2
npm run sprites:export                                         # developer/tooling: rebuild public/sprites/atlas.png
```

New mob or prop: add a line to `MOBS` / `PROPS` in `scripts/asset-recipes.py` (kind, prompt, seed), then run it.
Small decorations and critters (birds, lizards, crabs, flowers, bones) use the same jobs at `--size 24` or `32`:
`creature` or `object`, `--anchor center` for flyers. A bird or lizard gets an idle bob and sway only: the
animation deforms one drawing, there are no wing or leg poses.

```bash
python3 .devcontainer/gpu-api.py sprite --kind humanoid \
  --prompt "a drowned undead sailor, pale blue-white skin, visible face with glowing white eyes, torn navy coat, hands open and reaching forward, dark fantasy RPG monster" \
  --seed 21 --count 3 --palette-gpl art/palette/arborea.gpl --outline "#0e0d0c" \
  --animation idle=2,attack=3,hurt=1 --flash "#d1543c" \
  --out art/generated/sprites/candidates/saltwatch-drowned.png
```

- The server renders at an SDXL-native size, cuts the figure out of its background, trims it and stands it on the
  bottom edge of a transparent frame (server default 216; the recipes pin `--size 96`, `--size 64` for smaller props, `--anchor center` for flying things,
  `--margin N` for free pixels around it). It adds the framing words itself ("full body, isolated on a plain
  background", plus a one-figure guard), so the prompt describes only the creature.
- **Never** make sprites with `gpu-api.py image` at sprite size. SDXL breaks down far below 1024 px; the Saltwatch
  mobs made that way at 256×384 came out as opaque, repeated colour fragments (ASSET-04).
- Ask for `--count 3` or more and pick. A response **warning** that a variant's "cut-out reaches the image edge"
  means SDXL painted a backdrop shape (an orb, a panel) or cut the figure off: don't use that variant.
- Prompt with strong colour words. Without them the figures come out dark and grey, and small features (a bell
  head) need to be named as large to read at 96 px.
- **Animation:** `--animation idle=2,attack=3,hurt=1` derives frames from the one figure (a second seed would be
  a different creature). Idle (2-4 frames) sways the top 1 px and breathes; attack (2-3) lunges toward the viewer;
  hurt (1-2) recoils and flashes toward `--flash` (use `#d1543c`, blood-300). Frames are written as
  `<out>.idle0.png`, `<out>.idle1.png`, `<out>.attack0.png`, …; with `--count N` each variant gets its own set
  (`<out>-0.idle0.png`, …). They share one crop and one palette, so they align. The atlas export
  (`scripts/export-sprites.mjs`) reads `saltwatch-<mob>-0.png` / `-1.png` as the two idle frames:
  `asset-recipes.py install` copies `idle0`/`idle1` there and the attack/hurt frames to
  `saltwatch-<mob>-attack0.png` … (the export does not read those yet: ASSET-04). With attack
  frames the resting figure is drawn smaller, to leave room for the lunge; generate idle alone if a mob never
  attacks on screen.
- `--kind object` is for trees, bushes, rocks, signposts. Objects render square and use a white-background cut-out
  that keeps airy foliage. Wide tree crowns often reach the frame edge and get flagged; ask for `--count 4`. Say
  "shrub growing from the ground", not "round bush with berries" (that gave a wreath).

## Checklist

- Face, eyes and hands readable at 96 px (look at the 3x enlargement, not the master).
- Binary alpha, 96x96 (or `--size`), locked to `arborea.gpl`, chosen variant has no edge warning.
- Recipe's `endpoint` is `/v1/sprites/generate`; `asset-recipes.py list` shows no `[REDO]` for the item.
- Registry row in `docs/assets/sprite-registry.md`; human approval before the atlas ships it.
