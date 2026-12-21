# AI Portraits — Path A (placeholder / execution plan)

**Status: 🔒 BLOCKED on `OPENCODE_API_KEY`.** No portraits generated yet. This file is the ready-to-run plan for Path A (AI-generated painterly portraits). It exists so generation can resume instantly once the key is set — nothing here needs re-deriving.

## Why it's blocked

The `generate_image` tool can only reach image models in OpenCode's catalog. All three — `opencode/muse-image-2.0`, `opencode/seedream-5.5`, `opencode/grok-imagine-image-2.0` — belong to the `opencode` provider, which authenticates with `OPENCODE_API_KEY`. That key is **unset** in this devcontainer, so every image request returns `Invalid credential`.

Verified dead-ends (so this isn't revisited blindly):

- The `nvidia` provider (working `NVIDIA_API_KEY`) is **chat-only** — 16 text models, zero image models.
- A direct probe of the NVIDIA API (`GET /v1/models`) returns 33 models — all LLMs, embeddings, safety guards, a video detector. **No image generation.** (`nvclip` is image *understanding*, not creation.)

So AI portraits require `OPENCODE_API_KEY`. There is no nvidia route.

## To unblock

1. Set `OPENCODE_API_KEY` in the local environment you launch the devcontainer from (same place `NVIDIA_API_KEY` is set).
2. `.devcontainer/devcontainer.json` already maps it — `"OPENCODE_API_KEY": "${localEnv:OPENCODE_API_KEY}"` — so no config change is needed.
3. Reload the devcontainer.
4. Work the checklist below.

## Plan

- **Tool:** `generate_image` (OpenCode). Model `opencode/muse-image-2.0`; fallbacks `opencode/seedream-5.5`, `opencode/grok-imagine-image-2.0`.
- **Source:** ~1K resolution, aspect `3:4`.
- **Output:** downscale to a ~256×256 (or 192×240) bust, quantize to a 256-colour palette.
- **Post-process:** ImageMagick `convert` (already installed): `convert in.png -resize 256x256 -colors 256 out.png`.
- **Destinations:** ~1K source → `art/portraits/<slug>.png`; final bust → `public/portraits/<slug>.png` (or packed into the sprite atlas).
- **Originality:** all 40 are original Arborea characters from `docs/lore/characters/`. Ishar-era *style* only — no Ishar names, characters, or assets (see the `content-originality` skill).

## Style template

> Painterly dark-fantasy RPG companion portrait bust, three-quarter framing, dramatic chiaroscuro lighting from the upper left, rich saturated 256-colour palette, highly detailed face, original character design in the spirit of classic 1990s computer-RPG companion portraits but entirely original artwork, dark muted background, no text, no watermark.

Each prompt = the character's `## Portrait` description (from `docs/lore/characters/<island>/<slug>.md`) + this template. The first 8 (Saltwatch + Briarwick) were drafted previously and re-derive cleanly from those files.

## The 40 characters

Saltwatch (4) · Briarwick (4) · Thornhollow (4) · Highmarch (5) · Emberfall (4) · Stillmere (4) · Lumenfall (5) · Bonegate (4) · Glassharbor (3) · Mournhaven (3).

Full roster + portrait briefs: [`docs/lore/characters/README.md`](../lore/characters/README.md).

## Execution checklist (once the key is live)

- [ ] Confirm `OPENCODE_API_KEY` is live — a test `generate_image` call no longer errors.
- [ ] Generate batch 1 — Saltwatch (4) — and validate the style before committing to the rest.
- [ ] Generate the remaining 36 in island batches.
- [ ] Post-process all → ~256px 256-colour busts.
- [ ] Integrate (sprite atlas or `public/portraits/`) and verify in the party panel.
- [ ] Commit.

## Related

- Path B (procedural, zero-credential fallback): extend `scripts/export-sprites.mjs` — not started; choose it only if `OPENCODE_API_KEY` is unavailable.
- Character lore + portrait briefs: `docs/lore/characters/`.
- Master palette (for the procedural/quantize target): `docs/assets/palette.md`.