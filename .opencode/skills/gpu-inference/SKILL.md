---
name: gpu-inference
description: Router for the local RTX 5070 GPU API (arborea-gpu) at host.docker.internal:8188 (health check, which endpoint and skill fits an asset (portraits, sprites, textures, items, effects, audio), house standards, hand-off with /asset-gen). Load first for any image, texture or audio generation request.
---

# GPU Inference

## When to use

Use this skill to generate portraits, companion art, item icons, wall, floor and ceiling textures, outdoor sky
panoramas and forest/cliff faces, mob and prop sprites, ambience, music beds or SFX drafts on the local GPU, instead
of a remote image provider.

## What the pipeline is

The human's Windows host runs **arborea-gpu** ("VGI", https://github.com/nmwael/arborea-gpu). It is a stateless
FastAPI server. Each request takes a prompt and options. The server generates a high-resolution master and turns
it into a finished retro asset: bust crop or seamless tile, downscale, palette lock, ordered dither and pixel
cleanup for images; 8-bit Amiga-style conversion for audio. The asset comes back as base64, and the client writes it
into this repo.

**Division of labour.** VGI knows nothing about Arborea. **Arborea owns** prompts (from `docs/lore/`), the palette
(`art/palette/arborea.gpl`), style references and their licences, provenance (recipes committed next to the assets),
and which assets ship. Never ask VGI to "know" a character; send it the prompt.

## Start here: pick the endpoint by what the asset is

Contract and workflow: `docs/assets/gpu-assets.md` (ADR 0017).

| Asset | Endpoint | How |
|---|---|---|
| Companion portrait (face, bust for the party panel) | portraits | `arborea-portrait.py --character <island>/<slug>` |
| Person or humanoid monster, NPC | **sprites, `--kind humanoid`** (face, eyes, hands visible) | `asset-recipes.py run mob:<name>` |
| Animal, crab, beast, non-humanoid monster, critter | **sprites, `--kind creature`** | `asset-recipes.py run mob:<name>` |
| Tree, bush, rock, decoration billboard | **sprites, `--kind object`** | `asset-recipes.py run prop:<name>` |
| Wall, floor, water, ground tile (as a variant set) | **textures** (`--tiling both`) | `asset-recipes.py run texture:<name>` |
| Sky strip, forest or cliff face | **textures, `--tiling x`** | `asset-recipes.py run texture:sky` … |
| Weapon, equipment, consumable, spell icon | **items** | `asset-recipes.py run item:<name>` |
| Attack, impact, fire, heal effect (animated) | **effects** | `asset-recipes.py run effect:<name>` |
| Music, ambience, SFX | audio | `gpu-api.py audio` / `sfx` |

**The portrait endpoint is only for companion faces.** It crops a head-and-shoulders bust with an opaque
background: used for a mob it gives a framed portrait, not a sprite (this is how commit 3a06f8c went wrong).
`gpu-api.py portrait` and `image` refuse `--out` paths under `sprites/`, `textures/`, `items/` or `effects/`.

**Game assets go through `scripts/asset-recipes.py`.** It holds the exact command per asset (endpoint, size,
tiling, palette, outline, animation), so nobody composes flags by hand:

```bash
python3 scripts/asset-recipes.py list                  # every job; [REDO] = current file made the wrong way
python3 scripts/asset-recipes.py run group:mobs        # or mob:, texture:, prop:, item:, effect:, group:textures|outdoor|items|effects
python3 scripts/asset-recipes.py install mob:wretch --variant 1   # also prop:, item:, effect:; textures need no install
npm run sprites:export                                  # rebuild public/sprites/atlas.png
```

`run` checks `/health` first and prints the hand-off commands if the server is down. Sprite variants are written
to `art/generated/sprites/candidates/` (not committed): the client numbers variants `x-0.png`, `x-1.png`, which are
the same names the atlas export reads as idle frames. Look at them, skip any with an edge warning, then `install`.
For a new asset, add a job to the script (same pattern) rather than running a one-off command.

## Skills and who loads them

| Asset | Skill with the details | Persona that does it |
|---|---|---|
| Mobs, non-hostile creatures, props, decorations | `gpu-sprites` | `content` (art), `developer` (renderer/billboards), `tooling` (atlas export) |
| Walls, floors, water, ground, sky, forest/cliff faces (variant sets) | `gpu-textures` | `content` (art), `developer` (per-cell variant picking, GPL-08) |
| Weapons, equipment, consumables, spell icons | `gpu-items-fx` | `content` (which items), `ui` (pack/HUD icons) |
| Attack, impact, fire, heal effects | `gpu-items-fx` | `developer` (combat playback), `ui` (HUD feedback) |
| Companion portraits | this skill, "Companion portraits" | `content` |
| Music, ambience, SFX | this skill, "Audio" | `sound` |

## Server

- Base (`VGI_API_BASE`): `http://host.docker.internal:8188`
- `GET /health`: ok flag, loaded models, VRAM
- `GET /v1/models`: endpoints, current standards, suggested models

| Endpoint | Use | Client command |
|---|---|---|
| `POST /v1/portraits/generate` | Portrait bust: SDXL master, bust crop, retro post | `arborea-portrait.py`, `gpu-api.py portrait` |
| `POST /v1/textures/generate` | Seamless wall/floor/ceiling/door tile, optional structure guide; `--tiling x` for sky panoramas and forest/cliff faces | `gpu-api.py texture` |
| `POST /v1/sprites/generate` | Mob/NPC (`--kind humanoid`), animal or monster (`--kind creature`), tree/bush/rock (`--kind object`) cut out into a transparent frame, with idle/attack/hurt frames | `gpu-api.py sprite` |
| `POST /v1/items/generate` | Weapon, equipment, consumable or spell icon, centred in a transparent frame | `gpu-api.py item` |
| `POST /v1/effects/generate` | Attack/impact/fire/heal effect: glow on black keyed to alpha, animated frames | `gpu-api.py effect` |
| `POST /v1/images/postprocess` | Re-crop, downscale or re-palette an existing image (CPU, fast) | `gpu-api.py postprocess` |
| `POST /v1/palettes/extract` | Build an N-colour palette (up to 256) from approved art, keeping locked colours | `gpu-api.py palette` |
| `POST /v1/audio/generate` | `engine: music` (MusicGen ≤30 s, or ACE-Step 1.5 turbo ≤240 s, chosen on the server with `vgi.ps1 music`; vocals via `--lyrics` and `--vocal-language` (e.g. `da`), plus `--bpm`, `--keyscale`, `--timesignature`; cover mode via `--reference`, e.g. a synth render of a `src/audio/scores.ts` cue) or `sfx` (Stable Audio Open, ≤47 s) | `gpu-api.py audio` / `gpu-api.py sfx` |
| `POST /v1/audio/postprocess` | Loop, resample or 8-bit an existing clip (CPU) | `curl` (no client command yet) |
| `POST /v1/images/generate` | Raw SDXL image, no retro post: concept art only, **never game sprites or textures** | `gpu-api.py image` |

Run `python3 .devcontainer/gpu-api.py <command> --help` for every option. For the exact request fields of an endpoint
(types, defaults, enums, descriptions) run `python3 .devcontainer/gpu-api.py schema v1/sprites/generate` (no leading
slash needed; `schema` alone lists the endpoints). It reads the live server's OpenAPI spec, or the committed copy
`docs/assets/vgi-openapi.json` when the server is down. After arborea-gpu changes, refresh the copy with
`gpu-api.py schema --update` (server up) and commit it.

## Step 0: is the host API up? (always do this first)

The API only exists while the human's Windows host is running the GPU server, so it is often down. Check once,
with a short timeout:

```bash
curl -fsS -m 5 "$VGI_API_BASE/health" | python3 -m json.tool
```

- **Up** (`ok: true`): continue with the sections below.
- **Down** (timeout, connection refused, or `ok` is not true): do **not** retry or poll. Hand the job to the human
  with `scripts/request-asset-gen.sh <slug>` (the `/asset-gen` command), which prints the exact host command.
  Then move on to other work, and pick the asset up when the human says it is ready.

## House standards (what you get without asking)

**Images: "AGA 128 shared, 216 px" (server default; always pass `--size`, the recipes pin 96 for sprites and tiles, 64 for
busts and effects, 48 for item icons).** Left unset, the final asset is 216×216. It uses a 128-colour palette built from the images of
this call and shared by all its variants, Bayer 4×4 dither at 0.25, and removal of isolated stray pixels. Masters are
textures derive from `--size` (a whole factor near 1080 px: 96 → 1056², 64 → 1088²), 896×1152 for portraits, 832×1216
for figure sprites and 1024² for object sprites. Sampler steps default to 45. Sprite prompts are subject-first: the
server puts your brief before its framing words, so describe the creature, not the framing.

**Textures add the AGA wall look** on top of that: `crisp` (detail finer than one final pixel is simplified away,
then edges are sharpened), `bevel 0.8` (a lit rim on upper-left edges) and `ramp 8` with dither 0.6. Each
material is drawn from at most 8 same-hue shades of `arborea.gpl` (e.g. a slate ramp for a stone wall), with
visible ordered dither between them; an image with two clear materials (water over sand) gets two ramps. Expect
5–8 colours per texture. `--ramp 0`, `--bevel 0`, `--no-crisp` switch the parts off; `--ramp-hues 2` forces two
materials.

**Sprites add** `crisp` and binary alpha; add `--outline "#0e0d0c"` (void) for the 1 px outline.

- **Always pass `--palette-gpl art/palette/arborea.gpl`.** Its 32 colours are locked, so they stay exact, and the
  auto palette adds up to 96 more colours around them.
- `--palette-auto 0` means the strict 32-colour master palette only, which matches the procedural busts and the palette rules.
- `--size 64` gives 64×64. The in-game busts in `public/portraits/` are currently 64×64. Textures take any size, e.g. `--size 64`.
- `--channel-bits 4` snaps colours to 12-bit (OCS/ECS Amiga). The default is 24-bit (AGA).
- `--count N` gives N variants (seeds seed, seed+1, …) that **share one palette**. Use it for sets that must match,
  such as a wall and its door, or one island's companions.
- `--no-standard` switches the standard off except for what you set.

**Audio: "Amiga Paula".** 8-bit mono or stereo at 22.05 kHz, peaks normalized to -1 dBFS, WAV by default.

- `--loop` makes a seamless loop (equal-power crossfade). The response's `loop_seam` should be about 1 or below.
- `--format ogg` gives small browser files. `--amiga-filter` adds the 3.3 kHz LED low-pass. `--mono` gives mono.
- `--raw` returns the untreated master. `--master-out` also keeps the 16-bit master.

**Recipes.** Every generated file gets `<file>.recipe.json`, with prompt, seed, model, options and library versions.
Commit it next to the asset; it is the provenance record and the way to regenerate the asset exactly.

## Companion portraits

```bash
python3 .devcontainer/arborea-portrait.py --character saltwatch/brannoc-tull --seed 101
```

This reads `docs/lore/characters/<island>/<slug>.md` (its `## Portrait` section), adds the style template from
`docs/assets/ai-portraits.md`, and writes:

- `art/generated/portraits/<slug>.png`: the master (this path is what `request-asset-gen.sh list` checks)
- `art/generated/portraits/<slug>.bust.png`: the retro bust (locked to `arborea.gpl`; server default 216×216, the recipes pin 64)
- `art/generated/portraits/<slug>.bust.png.recipe.json`

Add `--size 64` for the current in-game size, or `--palette-auto 0` for the strict 32 colours. A bust goes into
`public/portraits/<slug>.png` only after the human approves it. That copy is the shipping step.

To re-bust an existing master without the GPU (fast, CPU only):

```bash
python3 .devcontainer/gpu-api.py postprocess --in art/generated/portraits/brannoc-tull.png --crop bust \
  --size 64 --palette-gpl art/palette/arborea.gpl --out art/generated/portraits/brannoc-tull.bust64.png
```

## Style references (optional)

`--style-ref "PATH|LICENSE|URL|AUTHOR"` (up to 3) steers the style only, through IP-Adapter, not the content.
`LICENSE` is `cc0`, `public-domain`, `own` or `cc-by`. A URL is required unless the licence is `own`, and an author is
required for `cc-by`. The server rejects anything else and lists attributions in the response. Use only
CC0/public-domain sources or Arborea's own approved art, record the source in the commit, and never use Ishar or other
commercial game art.

## Audio

```bash
# looping ambience bed (MusicGen)
python3 .devcontainer/gpu-api.py audio --prompt "dark ambient coastal dungeon drone, low bell, distant tide" \
  --duration 10 --loop --format ogg --out art/generated/audio/saltwatch-ambience.ogg

# sound effect (Stable Audio Open)
python3 .devcontainer/gpu-api.py sfx --prompt "steel sword swooshing through the air then hitting armour" \
  --duration 2.5 --mono --out art/generated/audio/sword-swoosh-hit.wav
```

- Short, concrete SFX prompts work best: say what makes the sound, what it hits, the room, and "close up" or "dry".
  Generate 3–4 seeds and pick one.
- `sfx` uses a gated model. If the server returns **403** about a licence, the human must accept it at
  https://huggingface.co/stabilityai/stable-audio-open-1.0 and restart the host server with an `HF_TOKEN`. Hand
  that off; don't retry.
- Arborea's runtime audio is procedural Web Audio (`src/audio/*`, the `sound` agent). Treat generated audio as
  reference or import candidates. Any file that ships goes to `public/audio/` through the `sound` agent, with its
  recipe. Keep all shipped audio original; no third-party samples.

## Timing and the GPU

- Requests are serialized: one GPU job at a time, and later calls queue. Expect about 10–20 s per portrait or texture
  variant, 20–25 s per sprite variant (plus about 1 s for the cut-out), 10–40 s per music clip and 40–120 s per SFX. It is slower while the human is gaming, because the GPU is shared.
- Postprocess and palette calls are CPU only and take well under a second. Prefer re-posting an existing master to
  regenerating it.
- Do not call `POST /v1/admin/unload` mid-session. Leave memory management to the server, which runs in low-VRAM mode.

## Batch work and troubleshooting

- Run batch generation through a versioned script under `scripts/` (ADR 0015), never an inline loop. Scripts must
  skip outputs that already exist and log per-item failures instead of swallowing them. Build on
  `.devcontainer/gpu-api.py` / `arborea-portrait.py`.
- Fix the seed for anything that will ship, so the recipe reproduces it.
- On an HTTP error the clients print the server's `detail`. Read it before retrying. A 422 means a bad option (it
  names the field). A 403 on `sfx` means the licence (see above). A 500 means the human should check the host server log.
- `Input type (struct c10::Half) and bias type (float) should be the same` means the loaded model is corrupted.
  The human should restart the host server process.

## Originality

Only generate original Arborea characters and designs. Ishar-era *style* is fine; no Ishar names, characters or
assets. Follow the `content-originality` skill.

## Success criteria

- Generated files and their `.recipe.json` are written inside the repo, not left only on the host.
- Prompts come from Arborea character briefs or original art briefs.
- Images are locked to `art/palette/arborea.gpl`; any style references are CC0, public-domain or own.
- No copyrighted characters, logos, text or watermarks.
- `GET /health` reported `ok: true`, or the job was handed off via `/asset-gen` after a single failed health check.
- Portrait masters are at `art/generated/portraits/<slug>.png` and busts at `<slug>.bust.png`. Only approved busts are
  copied to `public/portraits/`.
- Every sprite and texture recipe's `endpoint` is `/v1/sprites/generate` or `/v1/textures/generate`, never
  `/v1/portraits/generate` or `/v1/images/generate` (`asset-recipes.py list` shows no `[REDO]` for the item).
- Sprites come from `gpu-api.py sprite` (never `image`), are RGBA with binary alpha at `--size` (the recipes pin 96; the server default is 216), and the
  chosen variant had no edge warning.
