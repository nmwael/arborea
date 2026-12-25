#!/usr/bin/env python
"""Generate an Arborea companion portrait with the local GPU API (POST /v1/portraits/generate).

Reads the character's `## Portrait` brief from docs/lore/characters/<island>/<slug>.md, adds the
style template, and writes into the repo:

  art/generated/portraits/<slug>.png              full-resolution master (896x1152 by default)
  art/generated/portraits/<slug>.bust.png         retro bust: bust crop, downscale, palette-locked
  art/generated/portraits/<slug>.bust.png.recipe.json   seed/model/versions to reproduce it

The bust is locked to art/palette/arborea.gpl (32 colours kept exactly) and, by the server's
standard, extended to a shared 128-colour AGA palette at 216x216. Use --size 64 for the current
in-game bust size, --palette-auto 0 for the strict 32-colour palette. Copying a bust into
public/portraits/ (shipping it) is a separate, reviewed step.

Run inside the devcontainer (VGI_API_BASE=http://host.docker.internal:8188) or on the host.

Example:
  python3 .devcontainer/arborea-portrait.py --character saltwatch/brannoc-tull --seed 101
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

API_BASE = os.getenv("VGI_API_BASE", "http://127.0.0.1:8188")
DEFAULT_URL = f"{API_BASE}/v1/portraits/generate"

STYLE_TEMPLATE = (
    "Painterly dark-fantasy RPG companion portrait bust, three-quarter framing, "
    "dramatic chiaroscuro lighting from the upper left, rich saturated 256-colour "
    "palette, highly detailed face, original character design in the spirit of "
    "classic 1990s computer-RPG companion portraits but entirely original artwork, "
    "dark muted background, no text, no watermark."
)


def portrait_section(markdown: str) -> str:
    lines = markdown.splitlines()
    start = None
    for i, line in enumerate(lines):
        if line.strip().lower() == "## portrait":
            start = i + 1
            break
    if start is None:
        raise ValueError("character file has no ## Portrait section")
    collected: list[str] = []
    for line in lines[start:]:
        if line.startswith("## "):
            break
        if line.strip():
            collected.append(line.strip())
    return "\n".join(collected)


def clean_brief(section: str) -> str:
    # Soften markdown-only syntax for the image model.
    section = section.replace("**", "").replace("`", "")
    section = re.sub(r"^-\s+", "• ", section, flags=re.MULTILINE)
    section = re.sub(r"^\s*•\s*", "• ", section, flags=re.MULTILINE)
    return section.strip()


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--repo", default=os.getenv("ARBOREA_ROOT", "/workspaces/arborea"))
    p.add_argument("--character", required=True, help="Path under docs/lore/characters, e.g. saltwatch/brannoc-tull")
    p.add_argument("--out", help="Master PNG path (default: art/generated/portraits/<slug>.png)")
    p.add_argument("--bust-out", help="Retro bust path (default: next to the master as <slug>.bust.png)")
    p.add_argument("--url", default=DEFAULT_URL)
    p.add_argument("--width", type=int, default=None, help="master width (server default 896)")
    p.add_argument("--height", type=int, default=None, help="master height (server default 1152)")
    p.add_argument("--steps", type=int, default=None, help="server default 30")
    p.add_argument("--guidance", type=float, default=None, help="server default 6.5")
    p.add_argument("--seed", type=int, default=None)
    p.add_argument("--model", default=None)
    p.add_argument("--negative", default=None, help="Negative prompt (omit for the server's portrait default)")
    p.add_argument("--palette-gpl", default="art/palette/arborea.gpl",
                   help="locked palette, relative to --repo; '' for none")
    p.add_argument("--palette-auto", type=int, default=None,
                   help="shared palette size (server default 128); 0 = only the locked palette")
    p.add_argument("--size", default=None, help="bust size, e.g. 64 or 96 (server default 216; the game uses 64)")
    args = p.parse_args()

    repo = Path(args.repo).resolve()
    rel = args.character.strip().replace("\\", "/")
    if not rel.endswith(".md"):
        rel += ".md"
    char_file = repo / "docs" / "lore" / "characters" / rel
    if not char_file.exists():
        print(f"error: character file not found: {char_file}", file=sys.stderr)
        return 2

    markdown = char_file.read_text(encoding="utf-8")
    title_match = re.search(r"^#\s+(.+)$", markdown, flags=re.MULTILINE)
    character_name = title_match.group(1).strip() if title_match else char_file.stem
    brief = clean_brief(portrait_section(markdown))
    prompt = (
        f"{character_name}. {STYLE_TEMPLATE}\n\n"
        f"Character portrait brief (follow it closely):\n{brief}"
    )

    slug = char_file.stem
    if not args.out:
        args.out = str(repo / "art" / "generated" / "portraits" / f"{slug}.png")
    out = Path(args.out)
    if not out.is_absolute():
        out = repo / out

    bust_out = Path(args.bust_out) if args.bust_out else out.with_name(f"{out.stem}.bust.png")
    if not bust_out.is_absolute():
        bust_out = repo / bust_out

    payload = {"prompt": prompt, "name": f"arborea-{slug}", "return_base64": True, "return_master": True}
    for key, val in (("width", args.width), ("height", args.height), ("steps", args.steps),
                     ("guidance_scale", args.guidance), ("seed", args.seed), ("model", args.model),
                     ("negative_prompt", args.negative)):
        if val is not None:
            payload[key] = val
    post: dict = {}
    if args.palette_gpl:
        gpl = Path(args.palette_gpl)
        post["palette_gpl"] = (gpl if gpl.is_absolute() else repo / gpl).read_text(encoding="utf-8")
    if args.palette_auto is not None:
        post["palette_auto"] = None if args.palette_auto == 0 else args.palette_auto
    if args.size:
        w, _, h = args.size.partition("x")
        post["size"] = [int(w), int(h or w)]
    if post:
        payload["post"] = post
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(args.url, data=data, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=1200) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        print(f"error: HTTP {e.code}: {e.read().decode('utf-8', 'replace')}", file=sys.stderr)
        return 1
    except Exception as e:
        print(f"error: {e}", file=sys.stderr)
        return 1

    variants = body.get("variants") or []
    if not variants or not variants[0].get("image_base64") or not variants[0].get("master_base64"):
        print(f"error: unexpected response: {json.dumps(body)[:500]}", file=sys.stderr)
        return 1
    v = variants[0]
    for path, key in ((out, "master_base64"), (bust_out, "image_base64")):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(base64.b64decode(v[key]))
    recipe_path = Path(str(bust_out) + ".recipe.json")
    recipe_path.write_text(json.dumps(body.get("recipe"), indent=2) + "\n", encoding="utf-8")

    print(json.dumps({
        "ok": body.get("ok"), "seed": v.get("seed"), "seconds": body.get("seconds"),
        "master": str(out.resolve()), "bust": str(bust_out.resolve()),
        "bust_size": [v.get("width"), v.get("height")], "colors_used": v.get("colors_used"),
        "recipe": str(recipe_path.resolve()), "warnings": body.get("warnings"),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
