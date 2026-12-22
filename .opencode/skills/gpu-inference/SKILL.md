---
name: GPU Inference
description: Generate original Arborea portraits, concept art, and audio with the local RTX 5070 GPU API at host.docker.internal:8188 when the host server is up; otherwise hand off with /asset-gen. Use for image/audio generation requests.
---

# GPU Inference

## When to use

Use this skill when asked to generate portraits, companion art, item icons, scene graphics, textures, ambience, music beds, or SFX drafts with the local GPU instead of a remote image provider.

## Server

The host API is available inside the devcontainer at:

- Base (`VGI_API_BASE`): `http://host.docker.internal:8188`
- Health: `GET $VGI_API_BASE/health`
- Image (`VGI_IMAGE_URL`): `POST $VGI_API_BASE/v1/images/generate`
- Audio (`VGI_AUDIO_URL`): `POST $VGI_API_BASE/v1/audio/generate`

`VGI_API_URL` is kept as a backwards-compatible alias for the image endpoint. The base env var covers both audio and visual generation.

## Step 0: is the host API up? (always, before anything else)

The API only exists while the human's Windows host is running the GPU server,
so it is often down. Check once, with a short timeout:

```bash
curl -fsS -m 5 "$VGI_API_BASE/health" | python3 -m json.tool
```

- **Up** (`ok: true`): continue with the sections below.
- **Down** (timeout, connection refused, or `ok` is not true): do **not** retry
  or poll. Hand the job to the human with `scripts/request-asset-gen.sh <slug>`
  (the `/asset-gen` command), which prints the exact host command, and move on
  to other work. Pick the asset up when the human says it is ready.

## Companion portraits

Generate from an Arborea character brief:

```bash
python3 .devcontainer/arborea-portrait.py \
  --character saltwatch/brannoc-tull \
  --out art/generated/portraits/brannoc-tull.png
```

The script reads `docs/lore/characters/**/<slug>.md`, applies the dark-fantasy portrait style template from `docs/assets/ai-portraits.md`, calls the local GPU API, and writes the PNG into the repo. It uses `return_base64`, so the file lands in the devcontainer rather than only on the Windows host.

For a one-off prompt:

```bash
python3 .devcontainer/gpu-api.py image \
  --prompt "painterly dark-fantasy RPG companion portrait bust, original character, no text" \
  --out art/generated/portraits/example.png \
  --width 768 --height 1024
```

## Audio

```bash
python3 .devcontainer/gpu-api.py audio \
  --prompt "dark ambient coastal dungeon drone, low bell, distant tide, loopable" \
  --out art/generated/audio/saltwatch-ambience.wav \
  --duration 10
```

Arborea's runtime audio is procedural Web Audio. Treat generated audio as reference/import candidates; keep all shipped audio original and avoid third-party samples.

## Batch work and troubleshooting

- Run batch generation through a versioned script under `scripts/` (ADR 0015), never an inline loop: scripts must skip outputs that already exist and log per-item failures instead of swallowing them.
- Do NOT call `POST /v1/admin/unload` mid-session. The in-process model reload path can break: models then fail to reload and generation returns HTTP 500 with an empty error. For a clean slate, restart the server process on the host.
- `Input type (struct c10::Half) and bias type (float) should be the same` means the loaded model instance is corrupted. Restart the host server process; a fresh process loads models correctly.
- If `/health` is up but a request fails, inspect the response body (e.g. `curl -s -X POST ...`) before retrying; the client scripts surface only the status line.

## Originality

Only generate original Arborea characters and designs. Ishar-era *style* is fine; no Ishar names, characters, or assets. Follow the `content-originality` skill.

## Success criteria

- Generated files are written inside the repo, not left only on the host.
- Prompts come from Arborea character briefs or original art briefs.
- No copyrighted characters, logos, text, or watermarks.
- `GET /health` reports `ok: true`, or the job was handed off via
  `/asset-gen` after a single failed health check.
- Portraits land at `art/generated/portraits/<slug>.png` (the path
  `request-asset-gen.sh list` checks); in-game busts go to `public/portraits/`.
