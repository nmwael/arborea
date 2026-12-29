#!/usr/bin/env python3
"""Call the local Arborea GPU API (arborea-gpu / VGI) from inside the devcontainer.

Every generating command writes the asset into the repo (the server returns base64),
plus `<out>.recipe.json` (seed, model, versions: how to reproduce it). Use --master-out
to keep the full-resolution master too. Batch jobs belong in a versioned script (ADR 0015).

Examples:
  python3 .devcontainer/gpu-api.py health
  python3 .devcontainer/gpu-api.py models
  python3 .devcontainer/gpu-api.py portrait --prompt "..." --out art/generated/portraits/x.bust.png \\
      --palette-gpl art/palette/arborea.gpl
  python3 .devcontainer/gpu-api.py texture --prompt "mossy granite blocks" --template bricks \\
      --out art/generated/textures/saltwatch-wall.png --palette-gpl art/palette/arborea.gpl --seam-preview
  python3 .devcontainer/gpu-api.py postprocess --in art/x.png --out art/x.64.png --size 64 \\
      --palette-gpl art/palette/arborea.gpl --palette-auto 0
  python3 .devcontainer/gpu-api.py palette --in a.png b.png --colors 128 \\
      --palette-gpl art/palette/arborea.gpl --out art/palette/arborea-aga.gpl
  python3 .devcontainer/gpu-api.py audio --prompt "..." --out art/generated/audio/x.ogg --loop --format ogg
  python3 .devcontainer/gpu-api.py sfx --prompt "heavy wooden door creaking open" \\
      --out art/generated/audio/door-creak.wav --duration 3
  python3 .devcontainer/gpu-api.py image --prompt "..." --out art/generated/example.png   # raw SDXL, no post
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE = os.getenv("VGI_API_BASE", "http://host.docker.internal:8188")

# The server's standard post keys; --no-standard sends null for each to switch it off.
STANDARD_POST_KEYS = ("size", "palette_auto", "dither", "dither_strength", "cleanup", "crisp", "bevel", "ramp")


def get(path: str):
    with urllib.request.urlopen(f"{BASE}{path}", timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def post(path: str, payload: dict):
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=1800) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        # Surface the server's detail (validation errors, gated-licence hints), not only the status line.
        raise RuntimeError(f"HTTP {e.code} from {path}: {e.read().decode('utf-8', 'replace')}") from None


def b64_file(path: str) -> str:
    return base64.b64encode(Path(path).read_bytes()).decode("ascii")


def write_bytes(out: str | Path, encoded: str) -> str:
    path = Path(out)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(base64.b64decode(encoded))
    return str(path.resolve())


def write_recipe(out: str | Path, recipe: dict | None) -> str | None:
    if not recipe:
        return None
    path = Path(str(out) + ".recipe.json")
    path.write_text(json.dumps(recipe, indent=2) + "\n", encoding="utf-8")
    return str(path.resolve())


def numbered(out: str, i: int, count: int) -> Path:
    """x.png stays x.png for one variant; several become x-0.png, x-1.png, ..."""
    p = Path(out)
    return p if count == 1 else p.with_name(f"{p.stem}-{i}{p.suffix}")


def strip_b64(body):
    if isinstance(body, dict):
        return {k: strip_b64(v) for k, v in body.items() if not k.endswith("_base64")}
    if isinstance(body, list):
        return [strip_b64(v) for v in body]
    return body


# --- post options shared by portrait / texture / postprocess --------------------------------

def add_post_args(p: argparse.ArgumentParser, standard: bool = True) -> None:
    title = ("post (merged over the server standard: 216x216, auto 128 colours, bayer4 0.25, cleanup; textures add "
             "crisp, bevel 0.8, ramp 8, dither 0.6; sprites add crisp, binary alpha)" if standard
             else "post (no standard here: only what you set is applied)")
    g = p.add_argument_group(title)
    g.add_argument("--size", help="final size: 96, 64 or 64x80 (server default 216; always pass it, the recipes pin 96/64/48)")
    g.add_argument("--palette-gpl", help="GIMP .gpl (e.g. art/palette/arborea.gpl): locked colours")
    g.add_argument("--palette-auto", type=int,
                   help="shared N-colour palette (2-256) built around the locked colours; 0 = off (fixed palette only)")
    g.add_argument("--dither", choices=["none", "bayer4", "bayer8", "fs"])
    g.add_argument("--dither-strength", type=float)
    g.add_argument("--channel-bits", type=int, choices=[8, 4], help="4 = OCS/ECS 12-bit colour")
    g.add_argument("--no-cleanup", action="store_true")
    g.add_argument("--alpha", choices=["keep", "opaque", "binary"])
    g.add_argument("--resample", choices=["box", "lanczos", "nearest"])
    g.add_argument("--crisp", action=argparse.BooleanOptionalAction, default=None,
                   help="simplify detail under one final pixel, then restore edges (texture/sprite default on)")
    g.add_argument("--bevel", type=float, help="lit upper-left rim, 0-3 (texture default 0.8; 0 = off)")
    g.add_argument("--ramp", type=int, help="max same-hue shades per material, 2-32 (texture default 8; 0 = off)")
    g.add_argument("--ramp-hues", type=int, choices=[1, 2, 3], help="materials for --ramp (default: decided per image)")
    g.add_argument("--outline", help="#rrggbb 1 px outline around opaque pixels (sprites), e.g. #0e0d0c")
    if standard:
        g.add_argument("--no-standard", action="store_true", help="switch off the server standard except what you set")


def build_post(args) -> dict:
    out: dict = {k: None for k in STANDARD_POST_KEYS} if getattr(args, "no_standard", False) else {}
    if args.size:
        w, _, h = args.size.partition("x")
        out["size"] = [int(w), int(h or w)]
    if args.palette_gpl:
        out["palette_gpl"] = Path(args.palette_gpl).read_text(encoding="utf-8")
    if args.palette_auto is not None:
        out["palette_auto"] = None if args.palette_auto == 0 else args.palette_auto
    for key in ("dither", "dither_strength", "channel_bits", "alpha", "resample"):
        if getattr(args, key) is not None:
            out[key] = getattr(args, key)
    if args.no_cleanup:
        out["cleanup"] = False
    if args.crisp is not None:
        out["crisp"] = args.crisp
    if args.bevel is not None:
        out["bevel"] = args.bevel
    if args.ramp is not None:
        out["ramp"] = None if args.ramp == 0 else args.ramp
    for key in ("ramp_hues", "outline"):
        if getattr(args, key) is not None:
            out[key] = getattr(args, key)
    return out


def add_gen_args(p: argparse.ArgumentParser) -> None:
    p.add_argument("--prompt", required=True)
    p.add_argument("--out", required=True, help="final asset path; several variants get -0, -1, ...")
    p.add_argument("--master-out", help="also save the full-resolution master here")
    p.add_argument("--negative", default=None, help="omit for the endpoint default; '' for none")
    p.add_argument("--seed", type=int)
    p.add_argument("--count", type=int, default=1, help="variants (seed, seed+1, ...) sharing one palette, max 8")
    p.add_argument("--steps", type=int)
    p.add_argument("--width", type=int, help="master width (default 896 portrait / texture: --size x a whole factor near 1080 / 832 sprite)")
    p.add_argument("--height", type=int, help="master height (default 1152 portrait / texture: --size x a whole factor near 1080 / 1216 sprite)")
    p.add_argument("--guidance", type=float)
    p.add_argument("--model")
    p.add_argument("--name", help="server-side file stem")
    p.add_argument("--style-ref", action="append", default=[], metavar="PATH|LICENSE|URL|AUTHOR",
                   help="style reference (max 3); LICENSE = cc0|public-domain|own|cc-by; URL required unless own")
    p.add_argument("--style-scale", type=float)
    add_post_args(p)


def build_gen(args) -> dict:
    payload: dict = {"prompt": args.prompt, "count": args.count, "return_base64": True,
                     "return_master": bool(args.master_out)}
    for key, val in (("negative_prompt", args.negative), ("seed", args.seed), ("steps", args.steps),
                     ("width", args.width), ("height", args.height), ("guidance_scale", args.guidance),
                     ("model", args.model), ("name", args.name)):
        if val is not None:
            payload[key] = val
    if args.style_ref:
        refs = []
        for spec in args.style_ref:
            parts = spec.split("|")
            ref = {"image_base64": b64_file(parts[0]), "license": parts[1] if len(parts) > 1 else "own"}
            if len(parts) > 2 and parts[2]:
                ref["source_url"] = parts[2]
            if len(parts) > 3 and parts[3]:
                ref["author"] = parts[3]
            refs.append(ref)
        payload["style"] = {"references": refs}
        if args.style_scale is not None:
            payload["style"]["scale"] = args.style_scale
    post_opts = build_post(args)
    if post_opts:
        payload["post"] = post_opts
    return payload


def save_variants(body: dict, args) -> dict:
    variants = body.get("variants", [])
    saved = []
    for i, v in enumerate(variants):
        out = numbered(args.out, i, len(variants))
        item = {"seed": v.get("seed"), "path": write_bytes(out, v["image_base64"]),
                "size": [v.get("width"), v.get("height")], "colors_used": v.get("colors_used")}
        if getattr(args, "master_out", None) and v.get("master_base64"):
            item["master"] = write_bytes(numbered(args.master_out, i, len(variants)), v["master_base64"])
        if v.get("seam_preview_base64"):
            item["seam_preview"] = write_bytes(out.with_name(out.stem + ".seam.png"), v["seam_preview_base64"])
        if v.get("frames"):
            # animation frames: <out>.idle0.png, <out>.idle1.png, <out>.attack0.png, ...
            item["frames"] = {f["name"]: write_bytes(out.with_name(f"{out.stem}.{f['name']}.png"), f["image_base64"])
                              for f in v["frames"]}
        saved.append(item)
    return {"ok": body.get("ok"), "seconds": body.get("seconds"), "saved": saved,
            "recipe": write_recipe(args.out, body.get("recipe")), "palette": body.get("palette"),
            "warnings": body.get("warnings"), "attributions": body.get("attributions")}


# --- audio ------------------------------------------------------------------------------------

def add_audio_args(p: argparse.ArgumentParser, default_duration: float) -> None:
    p.add_argument("--prompt", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--master-out", help="also save the 16-bit master WAV here")
    p.add_argument("--duration", type=float, default=default_duration)
    p.add_argument("--seed", type=int)
    p.add_argument("--model")
    p.add_argument("--negative", default=None)
    p.add_argument("--steps", type=int, help="sfx diffusion steps (default 100)")
    m = p.add_argument_group("ACE-Step music only (server music engine = ace-step; ignored by sfx)")
    m.add_argument("--lyrics", help="sung lyrics, [verse]/[chorus] tags on their own lines; omit for instrumental")
    m.add_argument("--vocal-language", help="language code of the lyrics, e.g. da, de, ja (server default en)")
    m.add_argument("--bpm", type=int)
    m.add_argument("--keyscale", help='e.g. "D minor"')
    m.add_argument("--timesignature", choices=["2", "3", "4", "6"])
    m.add_argument("--reference", help="cover mode: wav/ogg/flac to re-render in the prompt's style (e.g. a synth render of a score)")
    m.add_argument("--cover-strength", type=float, help="cover mode 0..1, higher stays closer (default 0.7)")
    g = p.add_argument_group("post (merged over the Amiga standard: 8-bit, 22050 Hz, -1 dBFS, wav)")
    g.add_argument("--loop", action="store_true", help="seamless loop (equal-power crossfade)")
    g.add_argument("--format", choices=["wav", "ogg"])
    g.add_argument("--bits", type=int, choices=[8, 16])
    g.add_argument("--sample-rate", type=int)
    g.add_argument("--amiga-filter", action="store_true", help="3.3 kHz LED low-pass")
    g.add_argument("--mono", action="store_true")
    g.add_argument("--fade-in", type=float)
    g.add_argument("--fade-out", type=float)
    g.add_argument("--raw", action="store_true", help="no post; return the raw master")


def build_audio(args, engine: str) -> dict:
    payload: dict = {"prompt": args.prompt, "engine": engine, "duration": args.duration,
                     "return_base64": True, "return_master": bool(args.master_out)}
    for key, val in (("seed", args.seed), ("model", args.model), ("negative_prompt", args.negative),
                     ("steps", args.steps), ("lyrics", args.lyrics), ("vocal_language", args.vocal_language),
                     ("bpm", args.bpm), ("keyscale", args.keyscale), ("timesignature", args.timesignature),
                     ("cover_strength", args.cover_strength)):
        if val is not None:
            payload[key] = val
    if args.reference:
        payload["reference_audio_base64"] = base64.b64encode(Path(args.reference).read_bytes()).decode("ascii")
    if args.raw:
        payload["post"] = None
        return payload
    opts: dict = {}
    for key, val in (("format", args.format), ("bits", args.bits), ("sample_rate", args.sample_rate),
                     ("fade_in_s", args.fade_in), ("fade_out_s", args.fade_out)):
        if val is not None:
            opts[key] = val
    if args.loop:
        opts["loop"] = True
    if args.amiga_filter:
        opts["amiga_filter"] = True
    if args.mono:
        opts["channels"] = "mono"
    if opts:
        payload["post"] = opts
    return payload


def save_audio(body: dict, args) -> dict:
    result = strip_b64({k: v for k, v in body.items() if k != "recipe"})
    result["local_path"] = write_bytes(args.out, body["audio_base64"])
    if args.master_out and body.get("master_base64"):
        result["local_master"] = write_bytes(args.master_out, body["master_base64"])
    result["recipe"] = write_recipe(args.out, body.get("recipe"))
    return result


def wrong_endpoint(args) -> str | None:
    """Refuse the classic mistakes: mobs through the portrait endpoint (opaque bust crops),
    sprites or textures through the raw image endpoint (SDXL breaks down far below 1024 px)."""
    out = Path(getattr(args, "out", "") or "").as_posix()
    if args.command in ("portrait", "image") and any(f"/{d}/" in out for d in ("sprites", "textures", "items", "effects")):
        need = {"sprites": "sprite --kind figure|object", "textures": "texture", "items": "item", "effects": "effect"}[
            next(d for d in ("sprites", "textures", "items", "effects") if f"/{d}/" in out)]
        return (f"'{args.command}' cannot make {out}: use 'gpu-api.py {need}', or pick a job from "
                "'python3 scripts/asset-recipes.py list'. The portrait endpoint gives an opaque bust crop and "
                "the image endpoint gives an unpaletted raw render.")
    return None


def _type(sch: dict, spec: dict) -> str:
    if "$ref" in sch:
        return sch["$ref"].rsplit("/", 1)[-1]
    if "enum" in sch:
        return "|".join(str(e) for e in sch["enum"])
    for key in ("anyOf", "oneOf", "allOf"):
        if key in sch:
            return " or ".join(t for t in (_type(x, spec) for x in sch[key]) if t != "null") or "any"
    if sch.get("type") == "array":
        return f"[{_type(sch.get('items', {}), spec)}]"
    return sch.get("type", "any")


def schema_text(spec: dict, endpoint: str) -> str:
    """Request fields of one endpoint, compact: name, type, default, description."""
    op = (spec.get("paths", {}).get(endpoint) or {}).get("post")
    if not op:
        have = ", ".join(p for p, v in spec.get("paths", {}).items() if "post" in v)
        raise SystemExit(f"no POST {endpoint} in the spec; have: {have}")
    ref = op["requestBody"]["content"]["application/json"]["schema"]["$ref"].rsplit("/", 1)[-1]
    schemas = spec["components"]["schemas"]

    def fields(name: str, indent: str, seen: tuple = ()) -> list[str]:
        out = []
        for key, sch in schemas[name].get("properties", {}).items():
            default = f" = {json.dumps(sch['default'])}" if "default" in sch and sch["default"] not in ({}, []) else ""
            desc = " ".join((sch.get("description") or "").split())
            out.append(f"{indent}{key}: {_type(sch, spec)}{default}" + (f"  - {desc}" if desc else ""))
            sub = sch.get("$ref") or next((x["$ref"] for k in ("anyOf", "allOf") for x in sch.get(k, []) if "$ref" in x), None)
            if sub:
                n = sub.rsplit("/", 1)[-1]
                if n in schemas and "properties" in schemas[n] and n not in seen:
                    out += fields(n, indent + "    ", seen + (name,))
        return out

    head = f"POST {endpoint} ({ref}): {' '.join((op.get('description') or op.get('summary') or '').split())[:300]}"
    return head + "\n" + "\n".join(fields(ref, "  "))


def load_spec() -> dict:
    """Live spec if the server answers, else the committed copy (docs/assets/vgi-openapi.json)."""
    try:
        return get("/openapi.json")
    except Exception:
        path = Path(__file__).resolve().parent.parent / "docs" / "assets" / "vgi-openapi.json"
        return json.loads(path.read_text(encoding="utf-8"))


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="command", required=True)

    sub.add_parser("health", help="GET /health")
    sub.add_parser("models", help="GET /v1/models (endpoints, standards, loaded models)")
    sch = sub.add_parser("schema", help="request fields of one endpoint from the OpenAPI spec (live, else the "
                                        "committed docs/assets/vgi-openapi.json), e.g. schema /v1/sprites/generate")
    sch.add_argument("endpoint", nargs="?", help="omit to list the endpoints")
    sch.add_argument("--update", action="store_true", help="refresh docs/assets/vgi-openapi.json from the live server")

    por = sub.add_parser("portrait", help="POST /v1/portraits/generate (bust crop + retro post)")
    add_gen_args(por)
    por.add_argument("--crop", choices=["bust", "none"])

    tex = sub.add_parser("texture", help="POST /v1/textures/generate (seamless tile + retro post)")
    add_gen_args(tex)
    tex.add_argument("--not-tileable", action="store_true", help="old switch; prefer --tiling none")
    tex.add_argument("--tiling", choices=["both", "x", "none"],
                     help="both = floors/dungeon walls (default); x = wraps left/right only: sky panoramas, "
                          "forest/cliff/hedge wall faces")
    tex.add_argument("--template", choices=["bricks", "flagstones", "planks", "none"], help="structure guide")
    tex.add_argument("--rows", type=int)
    tex.add_argument("--cols", type=int)
    tex.add_argument("--template-seed", type=int)
    tex.add_argument("--structure-strength", type=float)
    tex.add_argument("--edge-map", help="own structure guide: white lines on black PNG")
    tex.add_argument("--roll", help="extra variants of each tile shifted by half its size: x, y, xy or a comma list "
                                    "(e.g. xy, or x,y,xy); same material and scale, still seamless")
    tex.add_argument("--seam-preview", action="store_true",
                     help="also write a tiled preview (<out>.seam.png): 2x2, or 2x1 for --tiling x")

    spr = sub.add_parser("sprite", help="POST /v1/sprites/generate (cut-out figure or object in a transparent frame)")
    add_gen_args(spr)
    spr.add_argument("--kind", choices=["figure", "humanoid", "creature", "object"],
                     help="humanoid = people and humanoid monsters (visible face, eyes, hands); creature = animals "
                          "and non-humanoid monsters (visible head, eyes, limbs); figure = plain framing (default); "
                          "object = trees, bushes, rocks, props")
    spr.add_argument("--framing", choices=["full", "upper"],
                     help="upper = waist-up portrait with a large face (humanoid/creature): eyes and expression stay "
                          "readable at 96 px; head-and-shoulders, hands mostly drop out (default full)")
    spr.add_argument("--lift", type=float,
                     help="gamma on the figure's colours before the downscale, <1 brightens (default 0.75 for "
                          "humanoid/creature)")
    spr.add_argument("--anchor", choices=["bottom", "center"], help="bottom = stands on the frame floor (default)")
    spr.add_argument("--margin", type=int, help="free pixels around the figure at final size (default 2)")
    spr.add_argument("--no-single-subject", action="store_true", help="allow groups (default: one figure)")
    spr.add_argument("--animation", metavar="idle=2,attack=3,hurt=1",
                     help="frames derived from the one figure: idle 2-4 (sway, breathe), attack 2-3 (lunge), "
                          "hurt 1-2 (flash); written as <out>.idle0.png, <out>.idle1.png, ...")
    spr.add_argument("--flash", help="#rrggbb hurt flash colour, e.g. #d1543c (blood-300); default white")

    itm = sub.add_parser("item", help="POST /v1/items/generate (weapon, equipment, consumable or spell icon, centred in a transparent frame)")
    add_gen_args(itm)
    itm.add_argument("--slot", choices=["weapon", "shield", "armor", "helmet", "boots", "accessory", "consumable",
                                        "tool", "key", "scroll", "spell"],
                     help="what it is (default weapon); weapons and tools are drawn diagonally")
    itm.add_argument("--margin", type=int)
    itm.add_argument("--no-single-subject", action="store_true")

    fx = sub.add_parser("effect", help="POST /v1/effects/generate (glow on black -> transparent animated effect frames)")
    add_gen_args(fx)
    fx.add_argument("--frames", type=int, help="1-6 (default 4); written as <out>.fx0.png ...")
    fx.add_argument("--motion", choices=["grow", "wipe", "rise"],
                    help="grow = impact/burst, wipe = slash stroke, rise = fire/heal")
    fx.add_argument("--margin", type=int)

    pp = sub.add_parser("postprocess", help="POST /v1/images/postprocess (CPU: crop/downscale/palette)")
    pp.add_argument("--in", dest="inp", required=True)
    pp.add_argument("--out", required=True)
    pp.add_argument("--crop", choices=["none", "bust"], default="none")
    pp.add_argument("--tileable", action="store_true")
    add_post_args(pp, standard=False)

    pal = sub.add_parser("palette", help="POST /v1/palettes/extract (CPU: N-colour palette from approved art)")
    pal.add_argument("--in", dest="inp", nargs="+", required=True)
    pal.add_argument("--colors", type=int, required=True)
    pal.add_argument("--palette-gpl", help="locked colours (kept first, unchanged)")
    pal.add_argument("--channel-bits", type=int, choices=[8, 4], default=8)
    pal.add_argument("--name", default="Arborea extended")
    pal.add_argument("--out", required=True, help=".gpl output path")

    aud = sub.add_parser("audio", help="POST /v1/audio/generate engine=music (MusicGen max 30 s; ACE-Step max 240 s, vocals, cover mode)")
    add_audio_args(aud, 8.0)
    sfx = sub.add_parser("sfx", help="POST /v1/audio/generate engine=sfx (Stable Audio Open, max 47 s)")
    add_audio_args(sfx, 3.0)

    img = sub.add_parser("image", help="POST /v1/images/generate (raw SDXL, no retro post)")
    img.add_argument("--prompt", required=True)
    img.add_argument("--out", required=True)
    img.add_argument("--negative", default=None)
    img.add_argument("--width", type=int, default=1024)
    img.add_argument("--height", type=int, default=1024)
    img.add_argument("--steps", type=int, default=30)
    img.add_argument("--guidance", type=float, default=7.5)
    img.add_argument("--seed", type=int, default=None)
    img.add_argument("--model", default=None)

    args = p.parse_args()
    if args.command == "schema":
        if args.update:
            path = Path(__file__).resolve().parent.parent / "docs" / "assets" / "vgi-openapi.json"
            path.write_text(json.dumps(get("/openapi.json"), indent=2, sort_keys=True) + "\n", encoding="utf-8", newline="\n")
            print(f"updated {path}")
            return 0
        spec = load_spec()
        if not args.endpoint:
            print("\n".join(f"{path}" for path, v in spec["paths"].items() if "post" in v))
        else:
            ep = args.endpoint
            if ":" in ep or "Program Files" in ep:  # Git Bash rewrote /v1/... into a Windows path
                ep = "/v1/" + ep.replace("\\", "/").split("/v1/", 1)[-1]
            print(schema_text(spec, ep if ep.startswith("/") else "/" + ep))
        return 0
    wrong = wrong_endpoint(args)
    if wrong:
        print(json.dumps({"ok": False, "error": wrong}, indent=2))
        return 2
    try:
        if args.command == "health":
            result = get("/health")
        elif args.command == "models":
            result = get("/v1/models")
        elif args.command == "portrait":
            payload = build_gen(args)
            if args.crop:
                payload["crop"] = args.crop
            result = save_variants(post("/v1/portraits/generate", payload), args)
        elif args.command == "texture":
            payload = build_gen(args)
            if args.not_tileable:
                payload["tileable"] = False
            if args.tiling:
                payload["tiling"] = args.tiling
            if args.seam_preview:
                payload["seam_preview"] = True
            if args.roll:
                payload["roll"] = [r.strip() for r in args.roll.split(",")]
            structure = {}
            for key, val in (("template", args.template), ("rows", args.rows), ("cols", args.cols),
                             ("template_seed", args.template_seed), ("strength", args.structure_strength)):
                if val is not None:
                    structure[key] = val
            if args.edge_map:
                structure["template_base64"] = b64_file(args.edge_map)
            if structure:
                payload["structure"] = structure
            result = save_variants(post("/v1/textures/generate", payload), args)
        elif args.command == "sprite":
            payload = build_gen(args)
            for key, val in (("kind", args.kind), ("anchor", args.anchor), ("margin", args.margin), ("lift", args.lift),
                         ("framing", args.framing)):
                if val is not None:
                    payload[key] = val
            if args.no_single_subject:
                payload["single_subject"] = False
            if args.animation:
                payload["animation"] = {k.strip(): int(v) for k, v in
                                        (part.split("=") for part in args.animation.split(","))}
            if args.flash:
                payload["flash"] = args.flash
            result = save_variants(post("/v1/sprites/generate", payload), args)
        elif args.command == "item":
            payload = build_gen(args)
            for key, val in (("slot", args.slot), ("margin", args.margin)):
                if val is not None:
                    payload[key] = val
            if args.no_single_subject:
                payload["single_subject"] = False
            result = save_variants(post("/v1/items/generate", payload), args)
        elif args.command == "effect":
            payload = build_gen(args)
            for key, val in (("frames", args.frames), ("motion", args.motion), ("margin", args.margin)):
                if val is not None:
                    payload[key] = val
            result = save_variants(post("/v1/effects/generate", payload), args)
        elif args.command == "postprocess":
            payload = {"image_base64": b64_file(args.inp), "crop": args.crop, "tileable": args.tileable,
                       "post": build_post(args), "return_base64": True}
            result = save_variants(post("/v1/images/postprocess", payload), args)
        elif args.command == "palette":
            payload = {"images_base64": [b64_file(f) for f in args.inp], "colors": args.colors,
                       "channel_bits": args.channel_bits, "name": args.name}
            if args.palette_gpl:
                payload["palette_gpl"] = Path(args.palette_gpl).read_text(encoding="utf-8")
            body = post("/v1/palettes/extract", payload)
            out = Path(args.out)
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(body["gpl"], encoding="utf-8")
            result = {"ok": body["ok"], "colors": len(body["colors"]), "locked": body["locked"],
                      "local_path": str(out.resolve())}
        elif args.command in ("audio", "sfx"):
            engine = "sfx" if args.command == "sfx" else "music"
            result = save_audio(post("/v1/audio/generate", build_audio(args, engine)), args)
        elif args.command == "image":
            payload = {
                "prompt": args.prompt,
                "negative_prompt": args.negative,
                "width": args.width,
                "height": args.height,
                "steps": args.steps,
                "guidance_scale": args.guidance,
                "seed": args.seed,
                "model": args.model,
                "return_base64": True,
            }
            body = post("/v1/images/generate", payload)
            result = strip_b64(body)
            result["local_path"] = write_bytes(args.out, body["image_base64"])
        else:
            return 2
    except Exception as e:
        print(f"error: {e}", file=sys.stderr)
        return 1

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
