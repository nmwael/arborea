# AI Portraits — Path A (placeholder / execution plan)
**Local GPU path (current, 2026-12-22):** On the Windows dev host, the `arborea-gpu` service at `http://host.docker.internal:8188` generates portraits locally on the RTX 5070, so no OpenCode image credits are needed. `.devcontainer/arborea-portrait.py` calls `POST /v1/portraits/generate`. It writes the master to `art/generated/portraits/<slug>.png` and a bust-cropped, palette-locked retro bust to `<slug>.bust.png` (96×96 and 128 shared AGA colours around the 32 locked `arborea.gpl` colours by default; `--size 64 --palette-auto 0` gives the strict master-palette look), plus a `.recipe.json`. That replaces the ImageMagick post-process below. See the `gpu-inference` skill. The OpenCode notes below are historical.


**Status: 🔒 BLOCKED on OpenCode API balance (2026-12-21).** `OPENCODE_API_KEY` is now set, but the account balance is empty and every image model bills through it. No portraits generated yet. This file is the ready-to-run plan for Path A (AI-generated painterly portraits).

## Why it's blocked

The `generate_image` tool can only reach image models in OpenCode's catalog. All seven — `muse-image-2.0`, `gemini-nano-banana-3`, `minimax-h3-image`, `seedream-5.5`, `gemini-nano-banana-2.1`, `gpt-image-2.5-sunburst`, `grok-imagine-image-2.0` — belong to the `opencode` provider, billed from the OpenCode API balance.

Verified dead-ends (2026-12-21, so this isn't revisited blindly):

- `opencode/muse-image-2.0` → *"Your balance is empty. Add balance at https://opencode.ai/console/wrk_01KVGCGGWX9XB6AKN7KYBFQ5SY/billing?credits=1, or switch to an OpenCode Go or free model."*
- `opencode/seedream-5.5` (plan fallback) → same empty-balance error.
- No free/Go-tier image model exists in the current catalog; every entry is `opencode`-billed.
- The `nvidia` provider (working `NVIDIA_API_KEY`) is **chat-only** — a direct probe (`GET /v1/models`, 33 models) returns LLMs, embeddings, safety guards, and a video detector, but **no image generation** (`nvclip` is image *understanding*, not creation).

So AI portraits require OpenCode API balance. There is no nvidia route.

## To unblock

1. Add credits at the OpenCode console billing page linked in the error above
   (`OPENCODE_API_KEY` itself is already set and mapped by the devcontainer).
2. Or switch to Path B (procedural portraits) — see Related.
3. Work the checklist below.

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

## Execution checklist (once balance is live)

- [x] Confirm `OPENCODE_API_KEY` is live — test calls now reach the API and
      fail on billing, not credentials (2026-12-21).
- [ ] Add balance; a test `generate_image` call succeeds.
- [ ] Generate batch 1 — Saltwatch (4) — and validate the style before committing to the rest.
- [ ] Generate the remaining 36 in island batches.
- [ ] Post-process all → ~256px 256-colour busts.
- [ ] Integrate (sprite atlas or `public/portraits/`) and verify in the party panel.
- [ ] Commit.

## Related

- Path B (procedural, zero-credential fallback): extend `scripts/export-sprites.mjs` — not started; choose it if balance cannot be added.
- Character lore + portrait briefs: `docs/lore/characters/`.
- Master palette (for the procedural/quantize target): `docs/assets/palette.md`.
