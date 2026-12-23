#!/usr/bin/env python3
"""asset-recipes.py - exact GPU commands for Arborea's game assets.

Agents must not compose gpu-api.py flags by hand: pick a job here. Each job maps
to the right endpoint (sprite / texture / portrait), the right size, tiling,
palette and post flags, so a mob never goes through the portrait endpoint and a
wall never goes through the raw image endpoint.

  python3 scripts/asset-recipes.py list                 # all jobs and their status
  python3 scripts/asset-recipes.py show mob:wretch      # print the command (hand-off to the human)
  python3 scripts/asset-recipes.py run mob:wretch       # run it now (GPU server must be up)
  python3 scripts/asset-recipes.py run group:mobs       # run every job in a group
  python3 scripts/asset-recipes.py install mob:wretch --variant 2
                                                        # copy the picked variant's frames to the
                                                        # names scripts/export-sprites.mjs reads

Portraits of companions are a separate tool: scripts/request-asset-gen.sh <slug>
(.devcontainer/arborea-portrait.py). Generated files land in art/generated/;
only human-approved assets are copied to public/.
"""
from __future__ import annotations

import argparse
import json
import os
import shlex
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLIENT = ".devcontainer/gpu-api.py"
PALETTE = "art/palette/arborea.gpl"
WATER_PALETTE = "art/palette/arborea-water.gpl"  # void, pitch, slate, tide, salt
VOID = "#0e0d0c"
FLASH = "#d1543c"  # blood-300, the hurt flash

# --- mobs: /v1/sprites/generate --kind figure, cut out, animated -------------------------------
# Prompts describe the creature only (full body, standing). No "bust", "portrait" or "framing":
# that is the portrait endpoint's job and gives opaque head-and-shoulders crops.
MOBS = {
    "wretch": "a hunched coastal undead wretch, gaunt grey-green skin, tattered sailcloth rags, seaweed hanging "
              "from its arms, clawed hands, dark fantasy RPG monster, full body, standing",
    "drowned": "a drowned undead sailor, pale bloated body, barnacles and kelp on its torn coat, dripping wet, "
               "dark fantasy RPG monster, full body, standing",
    "tide-husk": "a salt-crusted husk of a fisherman, cracked white salt skin, dried kelp and shells grown into "
                 "its body, empty eye sockets, dark fantasy RPG monster, full body, standing",
    "brine-crawler": "a crab-like brine crawler monster, dark teal chitin shell, large pincers, many jointed legs, "
                     "low crouching body, dark fantasy RPG monster, full body",
}
MOB_SEEDS = {"wretch": 4101, "drowned": 4201, "tide-husk": 4301, "brine-crawler": 4401}

# --- textures: /v1/textures/generate (crisp, bevel, 8-shade ramps, dither by default) ---------
# tiling: both = floor/wall tile; x = wraps left/right only (sky panorama, forest/cliff face).
TEXTURES = {
    "wall": ("dark basalt stone wall blocks, dungeon wall texture, dark fantasy RPG, muted dark colors", 684968221, "both", 96),
    "floor": ("dark stone floor tiles, dungeon floor texture, dark fantasy RPG, muted dark colors", 1010737718, "both", 96),
    "floor-wet": ("wet coastal stone floor tiles, damp stone, puddles, dark fantasy RPG, muted dark colors", 1850255837, "both", 96),
    "shallow": ("calm shallow sea water surface, uniform dark teal and turquoise, small gentle ripples, top-down view, no rocks, no sand", 7731, "both", 96),
    "deep": ("deep dark ocean water surface, uniform dark teal and navy, subtle ripples, top-down view, no foam, no rocks", 8842, "both", 96),
    "ground-grass": ("dark volcanic grass and dirt ground, dark green and brown earth, small stones", 1551143895, "both", 96),
    # outdoor faces and sky wrap horizontally only: top and bottom differ (crowns / roots, sky / horizon)
    "wall-forest": ("a wall of dense dark pine forest seen from the side, trunks at the bottom, dark green canopy, "
                    "dark fantasy RPG", 780269094, "x", 96),
    "wall-cliff": ("a dark volcanic basalt cliff face, vertical rock columns, dark charcoal and grey stone", 1387609263, "x", 96),
    "sky": ("a stormy dusk sky panorama, layered clouds, teal and charcoal, faint light near the horizon", 275483037, "x", (384, 128)),  # scrolling strip
}

# --- outdoor props: /v1/sprites/generate --kind object (ground-anchored billboards) -------------
PROPS = {
    "pine": ("a tall dark green pine tree, painterly fantasy RPG", 17),
    "bush": ("a low dark green coastal shrub, painterly fantasy RPG", 27),
    "rock": ("a single large weathered dark grey basalt boulder resting on the ground, painterly fantasy RPG", 37),
}

GROUPS = {
    "mobs": [f"mob:{m}" for m in MOBS],
    "textures": [f"texture:{t}" for t in TEXTURES if t not in ("wall-forest", "wall-cliff", "sky", "ground-grass")],
    "outdoor": ["texture:sky", "texture:wall-forest", "texture:wall-cliff", "texture:ground-grass"]
               + [f"prop:{p}" for p in PROPS],
}


def job(name: str) -> dict:
    kind, _, key = name.partition(":")
    if kind == "mob" and key in MOBS:
        out = f"art/generated/sprites/candidates/saltwatch-{key}.png"
        args = ["sprite", "--kind", "figure", "--prompt", MOBS[key], "--seed", str(MOB_SEEDS[key]),
                "--count", "3", "--size", "96", "--palette-gpl", PALETTE, "--outline", VOID,
                "--animation", "idle=2,attack=3,hurt=1", "--flash", FLASH, "--out", out]
        return {"args": args, "out": out,"check": lambda: _recipe_endpoint(f"art/generated/sprites/saltwatch-{key}-0.png") == "/v1/sprites/generate",
                "next": f"look at the 3 variants (no edge warning), then: python3 scripts/asset-recipes.py install {name} --variant N"}
    if kind == "texture" and key in TEXTURES:
        prompt, seed, tiling, size = TEXTURES[key]
        out = f"art/generated/textures/saltwatch-{key}.png"
        size_args = ["--size", str(size)] if isinstance(size, int) else ["--size", f"{size[0]}x{size[1]}"]
        if not isinstance(size, int):
            size_args += ["--width", "1536", "--height", "512"]  # panorama master
        # water uses a teal/slate-only palette: with the full one, mid-tones snap to umber and read as sand
        args = ["texture", "--prompt", prompt, "--seed", str(seed), "--tiling", tiling, *size_args,
                "--palette-gpl", WATER_PALETTE if key in ("shallow", "deep") else PALETTE, "--seam-preview", "--out", out]
        return {"args": args, "out": out,
                "check": lambda: _recipe_has(out, "crisp") and (tiling == "both" or _recipe_tiling(out) == tiling),
                "next": f"check {Path(out).stem}.seam.png; the human approves before copying to public/textures/"}
    if kind == "prop" and key in PROPS:
        prompt, seed = PROPS[key]
        out = f"art/generated/sprites/candidates/saltwatch-{key}.png"
        args = ["sprite", "--kind", "object", "--prompt", prompt, "--seed", str(seed), "--count", "4",
                "--size", "96", "--palette-gpl", PALETTE, "--outline", VOID, "--out", out]
        return {"args": args, "out": out,
                "check": lambda: _recipe_endpoint(f"art/generated/sprites/saltwatch-{key}.png") == "/v1/sprites/generate",
                "next": f"pick a variant with no edge warning (crown inside the frame), then: "
                        f"python3 scripts/asset-recipes.py install {name} --variant N"}
    raise SystemExit(f"unknown job: {name}\nrun: python3 scripts/asset-recipes.py list")


def expand(names: list[str]) -> list[str]:
    out = []
    for n in names:
        if n.startswith("group:"):
            g = n.split(":", 1)[1]
            if g not in GROUPS:
                raise SystemExit(f"unknown group: {g} (have: {', '.join(GROUPS)})")
            out += GROUPS[g]
        else:
            out.append(n)
    return out


def _recipe(path: str) -> dict | None:
    p = ROOT / (path + ".recipe.json")
    if not p.exists():
        p = ROOT / (str(Path(path).with_suffix("")) + ".png.recipe.json")
    try:
        return json.loads(p.read_text())
    except (OSError, ValueError):
        return None


def _recipe_endpoint(path: str) -> str | None:
    r = _recipe(path)
    return r.get("endpoint") if r else None


def _recipe_has(path: str, post_key: str) -> bool:
    r = _recipe(path)
    return bool(r and ((r.get("request") or {}).get("post") or {}).get(post_key))


def _recipe_tiling(path: str) -> str | None:
    r = _recipe(path)
    return (r.get("request") or {}).get("tiling") if r else None


def command(name: str, py: str = "python3") -> str:
    return " ".join([py, CLIENT] + [shlex.quote(a) for a in job(name)["args"]])


def all_jobs() -> list[str]:
    return [f"mob:{m}" for m in MOBS] + [f"texture:{t}" for t in TEXTURES] + [f"prop:{p}" for p in PROPS]


def cmd_list(_):
    print("Jobs (status = current file was made with the right endpoint and post):\n")
    for name in all_jobs():
        j = job(name)
        ok = j["check"]()
        print(f"  {'[ok]   ' if ok else '[REDO] '} {name:22} -> {j['out']}")
    print("\nGroups: " + ", ".join(f"group:{g}" for g in GROUPS))
    print("Companion portraits: scripts/request-asset-gen.sh list")


def server_up() -> bool:
    base = os.environ.get("VGI_API_BASE", "http://host.docker.internal:8188")
    try:
        with urllib.request.urlopen(base.rstrip("/") + "/health", timeout=5) as r:
            return bool(json.load(r).get("ok"))
    except Exception:
        return False


def cmd_show(a):
    for name in expand(a.jobs):
        j = job(name)
        # printed for the human's Windows host, where the interpreter is `python`
        print(f"# {name}\n{command(name, 'python')}\n# then: {j['next']}\n")


def cmd_run(a):
    if not server_up():
        print("GPU server is not reachable ($VGI_API_BASE/health). Hand these to the human instead:\n")
        cmd_show(a)
        return 2
    rc = 0
    for name in expand(a.jobs):
        j = job(name)
        print(f"== {name}: {command(name)}", flush=True)
        r = subprocess.run([sys.executable, CLIENT, *j["args"]], cwd=ROOT, capture_output=True, text=True)
        sys.stdout.write(r.stdout)
        sys.stderr.write(r.stderr)
        if r.returncode:
            rc = r.returncode
            continue
        try:
            warnings = json.loads(r.stdout).get("warnings") or []
        except ValueError:
            warnings = []
        for w in warnings:
            print(f"   WARNING: {w}")
        print(f"   next: {j['next']}\n")
    return rc


def cmd_install(a):
    """Copy a picked candidate into the shipped names. Candidates live in sprites/candidates/
    because the client numbers variants x-0.png, x-1.png: the same names the exporter reads
    as idle frames."""
    kind, _, key = a.job.partition(":")
    if kind not in ("mob", "prop"):
        raise SystemExit("install is for mob:<name> and prop:<name> jobs")
    job(a.job)  # validates the name
    cand = ROOT / "art/generated/sprites/candidates"
    dest = ROOT / "art/generated/sprites"
    stem = f"saltwatch-{key}-{a.variant}"
    recipe = cand / f"saltwatch-{key}.png.recipe.json"
    if kind == "mob":
        # idle0/idle1 -> saltwatch-<mob>-0/-1.png (what scripts/export-sprites.mjs reads);
        # attack/hurt frames -> saltwatch-<mob>-attack0.png ... for the atlas anims
        pairs = [(f"{stem}.idle0.png", f"saltwatch-{key}-0.png"), (f"{stem}.idle1.png", f"saltwatch-{key}-1.png")]
        pairs += [(f"{stem}.{f}.png", f"saltwatch-{key}-{f}.png") for f in ("attack0", "attack1", "attack2", "hurt0")]
    else:
        pairs = [(f"{stem}.png", f"saltwatch-{key}.png")]
    for src, dst in pairs:
        if (cand / src).exists():
            shutil.copyfile(cand / src, dest / dst)
            if recipe.exists():
                shutil.copyfile(recipe, dest / (dst + ".recipe.json"))
            print(f"candidates/{src} -> {dst}")
        elif "attack" not in src and "hurt" not in src:
            raise SystemExit(f"missing {cand / src}: run the job first, or pick another --variant")
    print("then: npm run sprites:export, check the atlas in game; candidates/ is not committed")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list").set_defaults(fn=cmd_list)
    for n, fn in (("show", cmd_show), ("run", cmd_run)):
        p = sub.add_parser(n)
        p.add_argument("jobs", nargs="+", help="mob:<name>, texture:<name>, prop:<name> or group:<name>")
        p.set_defaults(fn=fn)
    p = sub.add_parser("install")
    p.add_argument("job")
    p.add_argument("--variant", type=int, required=True)
    p.set_defaults(fn=cmd_install)
    a = ap.parse_args()
    return a.fn(a) or 0


if __name__ == "__main__":
    sys.exit(main())
