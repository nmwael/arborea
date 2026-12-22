---
name: GPU Inference
description: Generate original Arborea portraits, wall/floor/ceiling textures, music/ambience and SFX with the local RTX 5070 GPU API (arborea-gpu) at host.docker.internal:8188 when the host server is up; otherwise hand off with /asset-gen. Use for any image, texture or audio generation request.
---

# GPU Inference

## When to use

Use this skill to generate portraits, companion art, item icons, wall, floor and ceiling textures, ambience, music
beds or SFX drafts on the local GPU, instead of a remote image provider.

## What the pipeline is

The human's Windows host runs **arborea-gpu** ("VGI", https://github.com/nmwael/arborea-gpu). It is a stateless
FastAPI server. Each request takes a prompt and options. The server generates a high-resolution master and turns
it into a finished retro asset: bust crop or seamless tile, downscale, palette lock, ordered dither and pixel
cleanup for images; 8-bit Amiga-style conversion for audio. The asset comes back as base64, and the client writes it
into this repo.

**Division of labour.** VGI knows nothing about Arborea. **Arborea owns** prompts (from `docs/lore/`), the palette
(`art/palette/arborea.gpl`), style references and their licences, provenance (recipes committed next to the assets),
and which assets ship. Never ask VGI to "know" a character; send it the prompt.

## Server

- Base (`VGI_API_BASE`): `http://host.docker.internal:8188`
- `GET /health`: ok flag, loaded models, VRAM
- `GET /v1/models`: endpoints, current standards, suggested models

| Endpoint | Use | Client command |
|---|---|---|
| `POST /v1/portraits/generate` | Portrait bust: SDXL master, bust crop, retro post | `arborea-portrait.py`, `gpu-api.py portrait` |
| `POST /v1/textures/generate` | Seamless wall/floor/ceiling/door tile, optional structure guide | `gpu-api.py texture` |
| `POST /v1/images/postprocess` | Re-crop, downscale or re-palette an existing image (CPU, fast) | `gpu-api.py postprocess` |
| `POST /v1/palettes/extract` | Build an N-colour palette (up to 256) from approved art, keeping locked colours | `gpu-api.py palette` |
| `POST /v1/audio/generate` | `engine: music` (MusicGen, ≤30 s) or `sfx` (Stable Audio Open, ≤47 s) | `gpu-api.py audio` / `gpu-api.py sfx` |
| `POST /v1/audio/postprocess` | Loop, resample or 8-bit an existing clip (CPU) | `curl` (no client command yet) |
| `POST /v1/images/generate` | Raw SDXL image, no retro post (concept art only) | `gpu-api.py image` |

Run `python3 .devcontainer/gpu-api.py <command> --help` for every option.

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

**Images: "AGA 128 shared, 96 px".** The final asset is 96×96. It uses a 128-colour palette built from the images of
this call and shared by all its variants, Bayer 4×4 dither at 0.25, and removal of isolated stray pixels. Masters are
960² for textures and 896×1152 for portraits.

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
- `art/generated/portraits/<slug>.bust.png`: the retro bust (locked to `arborea.gpl`, 96×96 by default)
- `art/generated/portraits/<slug>.bust.png.recipe.json`

Add `--size 64` for the current in-game size, or `--palette-auto 0` for the strict 32 colours. A bust goes into
`public/portraits/<slug>.png` only after the human approves it. That copy is the shipping step.

To re-bust an existing master without the GPU (fast, CPU only):

```bash
python3 .devcontainer/gpu-api.py postprocess --in art/generated/portraits/brannoc-tull.png --crop bust \
  --size 64 --palette-gpl art/palette/arborea.gpl --out art/generated/portraits/brannoc-tull.bust64.png
```

## Textures (raycaster walls, floors, ceilings, doors)

```bash
python3 .devcontainer/gpu-api.py texture \
  --prompt "weathered grey granite block wall, salt crust, moss in the joints, overcast light" \
  --template bricks --rows 6 --cols 4 --seed 3 --count 2 \
  --palette-gpl art/palette/arborea.gpl --size 64 --seam-preview \
  --out art/generated/textures/saltwatch-wall.png
```

- Textures are tileable by default, using circular padding, so the edges wrap with no seam. `--seam-preview` writes
  `<out>.seam.png`, a 2×2 tiled preview. Look at it before accepting a tile.
- Structure guides: `--template bricks|flagstones|planks` (with `--rows/--cols/--template-seed/--structure-strength`),
  or `--edge-map file.png` (white lines on black) for your own layout.
- The prompt describes material and wear only. The server adds a texture negative prompt (no perspective, objects or text).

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
  variant, 10–40 s per music clip and 40–120 s per SFX. It is slower while the human is gaming, because the GPU is shared.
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
