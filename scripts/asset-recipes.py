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
import re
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
# Sky: raw model output (no pixel-art standardisation), 60 steps, 64 auto colours with a light bayer dither. The
# 14-colour fixed palette posterised it into flat tan/grey bands (measured, 4 candidates).
SKY_ARGS = ["--no-standard", "--steps", "60", "--palette-auto", "64", "--dither", "bayer4", "--dither-strength", "0.15",
            "--negative", "mountains, land, sea, ocean, buildings, trees, birds, text, sun disc, lens flare, dark storm, "
                          "grey overcast, sunset, pink, orange"]
# Ground grass: raw model output (no pixel-art standardisation), 48 auto colours, no dither. The 96 px palette version
# was either flat or posterised; the first 200 px one (big stones) read as a cobbled plaza across open ground.
WATER_ARGS = ["--no-standard", "--palette-auto", "48", "--dither", "none", "--negative",
              "sand, beach, rocks, pebbles, stones, land, islands, foam patches, fish, boat, shore, coral, text"]
GRASS_ARGS = ["--no-standard", "--palette-auto", "48", "--dither", "none"]
SKY_PALETTE = "art/palette/arborea-sky.gpl"  # azure ramp, haze, cloud whites and shadows, warm horizon
VOID = "#0e0d0c"
FLASH = "#d1543c"  # blood-300, the hurt flash

# --- mobs: /v1/sprites/generate --kind figure, cut out, animated -------------------------------
# Prompts describe the creature only (full body, standing). No "bust", "portrait" or "framing":
# that is the portrait endpoint's job and gives opaque head-and-shoulders crops.
MOBS = {
    # kind humanoid = visible face, glowing eyes and open hands; creature = visible head, eyes and limbs.
    # No hoods, cloaks over the face or "dark" body colours: those render as black blobs at 96 px.
    "wretch": ("humanoid", "a gaunt coastal undead wretch, grey-green skin, sunken face with glowing yellow eyes and "
                           "an open mouth, tattered sailcloth rags, seaweed hanging from its bony arms, long clawed "
                           "hands, dark fantasy RPG monster"),
    "drowned": ("humanoid", "a drowned undead sailor, pale blue-white bloated skin, visible face with glowing white "
                            "eyes, torn navy coat with barnacles, kelp draped on the shoulders, dripping wet, hands "
                            "open and reaching forward, dark fantasy RPG monster"),
    "tide-husk": ("humanoid", "a salt-crusted husk of a fisherman, cracked white salt skin, face with hollow glowing "
                              "teal eyes, dried kelp and shells grown into its body, hands with long cracked fingers, "
                              "dark fantasy RPG monster"),
    "brine-crawler": ("creature", "a large crab-like brine crawler monster, teal chitin shell, two big pincers "
                                  "raised, two bright red eyes on stalks, many jointed legs, low wide body, dark "
                                  "fantasy RPG monster"),
    # Thornhollow island mobs (laurel forest / briar maze theme)
    "tibicena": ("creature", "a large shaggy black dog monster with glowing red eyes, a cave-dwelling demon, thick "
                             "shaggy black fur, standing full body, dark fantasy RPG monster"),
    "guacancha": ("creature", "a shadowy shape-shifting spirit monster that misleads travelers, a dark misty shifting "
                              "form with tendrils of mist, full body, dark fantasy RPG monster"),
    "anaga-witch": ("humanoid", "a regional hag of the laurel forest, an old woman with nature magic, a dark hooded "
                                "cloak with the hood down so her face is visible, gnarled hands, standing full body, "
                                "dark fantasy RPG monster"),
    "briar-guardian": ("creature", "a small quick trickster sprite monster, raven-like and fox-like features, bright "
                                   "eyes, a quick cunning posture, standing full body, dark fantasy RPG monster"),
    # Emberfall island mobs (volcanic shoulder theme)
    "timanfaya-devil": ("creature", "a fire-element elite mob monster, a volcanic demon with a magma body and glowing "
                                    "cracks, embers drifting off it, standing full body, dark fantasy RPG monster"),
    "guayota": ("humanoid", "an imposing dark god figure sealed in a volcano, the final boss, a dark god with a "
                            "visible face, standing full body, dark fantasy RPG monster"),
    "cinder-wisp": ("creature", "a small fire spirit monster from vent fields, a glowing ember body, quick and "
                                "fragile, standing full body, dark fantasy RPG monster"),
    "ash-hound": ("creature", "a shaggy magma hound monster that prowls ash fields, dark red fur, glowing eyes, "
                              "standing full body, dark fantasy RPG monster"),
}
# Per-mob framing: "upper" = large readable face (head and shoulders), default = the whole body.
MOB_FRAMING: dict[str, str] = {}
# Output file-name prefix per mob island; defaults to "saltwatch" for the original mobs.
MOB_PREFIX: dict[str, str] = {
    "tibicena": "thornhollow", "guacancha": "thornhollow", "anaga-witch": "thornhollow", "briar-guardian": "thornhollow",
    "timanfaya-devil": "emberfall", "guayota": "emberfall", "cinder-wisp": "emberfall", "ash-hound": "emberfall",
}
MOB_SEEDS = {
    "wretch": 4101, "drowned": 4201, "tide-husk": 4301, "brine-crawler": 4401,
    "tibicena": 5301, "guacancha": 5302, "anaga-witch": 5303, "briar-guardian": 5304,
    "timanfaya-devil": 5305, "guayota": 5306, "cinder-wisp": 5307, "ash-hound": 5308,
}

# --- textures: /v1/textures/generate (crisp, bevel, 8-shade ramps, dither by default) ---------
# tiling: both = floor/wall tile; x = wraps left/right only (sky panorama, forest/cliff face).
TEXTURES = {
    "wall": ("dark basalt stone wall blocks, dungeon wall texture, dark fantasy RPG, muted dark colors", 684968221, "both", 96),
    "floor": ("dark stone floor tiles, dungeon floor texture, dark fantasy RPG, muted dark colors", 1010737718, "both", 96),
    "floor-wet": ("wet coastal stone floor tiles, damp stone, puddles, dark fantasy RPG, muted dark colors", 1850255837, "both", 96),
    # sea: raw model output like the grass (--no-standard), 192 px. "deep" is not shipped from its own run: use
    # scripts/grade-deep-water.py on the shallow tile (the model only draws pebbles for deep water)
    "shallow": ("calm turquoise sea water surface seen from above, small regular ripple waves with soft white highlights, uniform all over, game tile", 222, "both", 192),
    "deep": ("deep blue ocean water surface seen from above, small regular ripple waves with soft highlights, dark navy and cobalt, uniform all over, game tile", 222, "both", 192),
    "ground-sand": ("pale golden beach sand seen from above, fine grains, faint wind ripples, even and uniform, no stones, game tile", 55, "both", 192),
    "ground-grass": ("short dry green grass meadow seen from above, fine blades, tiny flecks of dark volcanic soil, even and uniform, no stones, game tile", 44, "both", 192),
    # outdoor faces and sky wrap horizontally only: top and bottom differ (crowns / roots, sky / horizon)
    "wall-forest": ("a wall of dense dark pine forest seen from the side, trunks at the bottom, dark green canopy, "
                    "dark fantasy RPG", 780269094, "x", 96),
    "wall-cliff": ("a dark volcanic basalt cliff face, vertical rock columns, dark charcoal and grey stone", 1387609263, "x", 96),
    # 360 degrees around and 60 degrees of elevation (bottom edge = horizon, see skyRow in src/render/surfaces.ts), so
    # 6:1. Smooth gradient: no dither (it is magnified several times in game). Chosen from seeds 11/22/33; 11 grew a
    # mountain range, 33 was streaks.
    "sky": ("a clear bright blue midday sky panorama, saturated cobalt and azure blue overhead fading to pale cyan haze "
            "at the bottom, a few scattered white trade-wind cumulus clouds with soft grey-blue shadows, "
            "painterly game background, clean, no sun disc, no ground, no text", 22, "x", (1536, 256)),
}

# Texture variant sets: a wall or floor used on many cells needs several looks (picked per cell by hash),
# or a corridor reads as one repeated strip. Variants of one call share a palette, so they match.
TEXTURE_VARIANTS = {  # name: (seeds, roll). Variants = seeds x (tile + rolled copies)
    # One seed plus rolled copies: a roll is the same material by construction. A second seed is NOT safe by default
    # (measured: one wall seed was bricks, the next a noisy pale pattern, so the mix was a patchwork). Raise `seeds`
    # only after looking at each seed's tile on its own, and always run `preview`.
    "wall": (1, "x,y,xy"), "floor": (1, "x,y,xy"), "floor-wet": (1, "x,y,xy"), "ground-grass": (1, "x,y,xy"),
    "wall-forest": (1, "x"), "wall-cliff": (1, "x"), "shallow": (1, None), "deep": (1, None),
}
# Structure guides (--template bricks|flagstones) are OFF: measured on the wall, the bricks guide turned a seed that
# gives good bricks without it into a noisy pale pattern. Add an entry only after comparing against the unguided tile.
TEXTURE_STRUCTURE: dict[str, list[str]] = {}

# --- items: /v1/items/generate (weapons, equipment, consumables, spell icons) ------------------
# A proposed Saltwatch starter kit; `content` decides which ones ship. slot steers framing.
ITEMS = {
    "rusty-cutlass": ("weapon", "a rusty curved sailor's cutlass with a worn leather grip", 5101),
    "driftwood-club": ("weapon", "a single thick wooden club, rough bark, a few rusty nails driven into the head", 5202),
    "harpoon": ("weapon", "a short iron harpoon with a barbed head and a coil of rope on the shaft", 5103),
    "tarred-buckler": ("shield", "a small round wooden buckler painted with black tar, iron rim and boss", 5104),
    "oilskin-coat": ("armor", "a dark yellow oilskin sailor's coat with brass buttons", 5105),
    "salvage-helm": ("helmet", "a dented iron salvage helmet made from a ship's bucket", 5106),
    "healing-draught": ("consumable", "a small glass bottle of glowing green healing draught with a cork", 5107),
    "brass-bell-key": ("key", "a single old ornate brass key, simple, no ring, no frame, no chain", 5208),
}

# --- effects: /v1/effects/generate (glow on black -> transparent animated frames) ---------------
# (motion, prompt, seed). grow = impact or burst, wipe = slash stroke, rise = fire or heal.
EFFECTS = {
    "slash": ("wipe", "one single curved white and gold sword slash streak, thin tapering arc, motion trail", 6101),
    "impact": ("grow", "a hit impact burst, white-yellow star flash with sparks", 6102),
    "fire": ("rise", "one single column of orange and yellow flames", 6103),
    "heal": ("rise", "soft green healing glow with rising sparkles", 6104),
    "tide-burst": ("grow", "a teal water magic burst, glowing energy rings and droplets", 6105),
}

# --- outdoor props: /v1/sprites/generate --kind object (ground-anchored billboards) -------------
PROPS = {
    "pine": ("a tall dark green pine tree, painterly fantasy RPG", 17),
    "bush": ("a low dark green coastal shrub, painterly fantasy RPG", 27),
    "rock": ("one single round grey granite boulder, whole rock visible, smaller in the frame with lots of white space around it, painterly fantasy RPG", 300),
}

GROUPS = {
    "items": [f"item:{i}" for i in ITEMS],
    "effects": [f"effect:{e}" for e in EFFECTS],
    "mobs": [f"mob:{m}" for m in MOBS],
    "textures": [f"texture:{t}" for t in TEXTURES if t not in ("wall-forest", "wall-cliff", "sky", "ground-grass", "ground-sand", "shallow", "deep")],
    "outdoor": ["texture:sky", "texture:wall-forest", "texture:wall-cliff", "texture:ground-grass", "texture:ground-sand",
                "texture:shallow", "texture:deep"]
               + [f"prop:{p}" for p in PROPS],
}


def job(name: str) -> dict:
    kind, _, key = name.partition(":")
    if kind == "mob" and key in MOBS:
        prefix = MOB_PREFIX.get(key, "saltwatch")
        out = f"art/generated/sprites/candidates/{prefix}-{key}.png"
        mob_kind, mob_prompt = MOBS[key]
        args = ["sprite", "--kind", mob_kind, "--prompt", mob_prompt, "--seed", str(MOB_SEEDS[key]),
                "--count", "4", "--size", "96", "--palette-gpl", PALETTE, "--outline", VOID,
                *(["--framing", MOB_FRAMING[key]] if key in MOB_FRAMING else []),
                "--animation", "idle=2,attack=3,hurt=1", "--flash", FLASH, "--out", out]
        out_stem = Path(out).stem
        return {"args": args, "out": out,
                "check": lambda _stem=out_stem: _recipe_endpoint(f"art/generated/sprites/{_stem}-0.png") == "/v1/sprites/generate",
                "next": f"look at the 3 variants (no edge warning), then: python3 scripts/asset-recipes.py install {name} --variant N"}
    if kind == "texture" and key in TEXTURES:
        prompt, seed, tiling, size = TEXTURES[key]
        out = f"art/generated/textures/saltwatch-{key}.png"
        size_args = ["--size", str(size)] if isinstance(size, int) else ["--size", f"{size[0]}x{size[1]}"]
        if not isinstance(size, int):
            # panorama master: full width, height keeps the aspect (multiple of 8, at least 256)
            size_args += ["--width", "1536", "--height", str(max(256, round(1536 * size[1] / size[0] / 8) * 8))]
        # water uses a teal/slate-only palette: with the full one, mid-tones snap to umber and read as sand
        seeds_n, roll = TEXTURE_VARIANTS.get(key, (1, None))
        n = seeds_n * (1 + (len(roll.split(",")) if roll else 0))
        args = ["texture", "--prompt", prompt, "--seed", str(seed), "--tiling", tiling, *size_args,
                "--count", str(seeds_n), *(["--roll", roll] if roll else []), *TEXTURE_STRUCTURE.get(key, []),
                "--palette-gpl", {"shallow": WATER_PALETTE, "deep": WATER_PALETTE, "sky": SKY_PALETTE}.get(key, PALETTE),
                *({"sky": SKY_ARGS, "ground-grass": GRASS_ARGS, "ground-sand": GRASS_ARGS, "shallow": WATER_ARGS, "deep": WATER_ARGS}.get(key, [])), "--seam-preview", "--out", out]
        return {"args": args, "out": out, "variants": n,
                "check": lambda: _recipe_has(out, "crisp") and (tiling == "both" or _recipe_tiling(out) == tiling),
                "next": f"python3 scripts/asset-recipes.py preview {name} (mixed strip: does it look like one repeated "
                        "tile?), check the seam previews; the human approves before copying to public/textures/"}
    if kind == "prop" and key in PROPS:
        prompt, seed = PROPS[key]
        out = f"art/generated/sprites/candidates/saltwatch-{key}.png"
        args = ["sprite", "--kind", "object", "--prompt", prompt, "--seed", str(seed), "--count", "4",
                "--size", "96", "--palette-gpl", PALETTE, "--outline", VOID, "--out", out]
        return {"args": args, "out": out,
                "check": lambda: _recipe_endpoint(f"art/generated/sprites/saltwatch-{key}.png") == "/v1/sprites/generate",
                "next": f"pick a variant with no edge warning (crown inside the frame), then: "
                        f"python3 scripts/asset-recipes.py install {name} --variant N"}
    if kind == "item" and key in ITEMS:
        slot, prompt, seed = ITEMS[key]
        out = f"art/generated/items/candidates/{key}.png"
        args = ["item", "--slot", slot, "--prompt", prompt, "--seed", str(seed), "--count", "4", "--size", "48",
                "--palette-gpl", PALETTE, "--outline", VOID, "--out", out]
        return {"args": args, "out": out,
                "check": lambda: _recipe_endpoint(f"art/generated/items/{key}.png") == "/v1/items/generate",
                "next": f"pick a variant (whole item, no white backing), then: python3 scripts/asset-recipes.py install {name} --variant N"}
    if kind == "effect" and key in EFFECTS:
        motion, prompt, seed = EFFECTS[key]
        out = f"art/generated/effects/candidates/{key}.png"
        args = ["effect", "--motion", motion, "--frames", "4", "--prompt", prompt, "--seed", str(seed), "--count", "4",
                "--size", "64", "--palette-gpl", PALETTE, "--out", out]
        return {"args": args, "out": out,
                "check": lambda: _recipe_endpoint(f"art/generated/effects/{key}-fx0.png") == "/v1/effects/generate",
                "next": f"look at the .sheet.png of each variant (one clean effect, not a pattern or a white mass), then: "
                        f"python3 scripts/asset-recipes.py install {name} --variant N"}
    raise SystemExit(f"unknown job: {name}\nrun: python3 scripts/asset-recipes.py list")


def with_ab(j: dict, ab: str | None, extra: list[str]) -> dict:
    """A/B variant of a job: same recipe, but written under art/generated/ab/<ab>/ (the shipped files are
    never touched) with extra client flags, e.g. --set dither=none --set no-cleanup."""
    if not ab:
        if extra:
            raise SystemExit("--set needs --ab <name>: it would overwrite the shipped asset")
        return j
    if not re.fullmatch(r"[\w-]+", ab):
        raise SystemExit("--ab name: letters, digits, - and _ only")
    args = list(j["args"])
    i = args.index("--out")
    new = args[i + 1].replace("art/generated/", f"art/generated/ab/{ab}/", 1)
    args[i + 1] = new
    for s in extra:
        k, _, v = s.partition("=")
        args += [f"--{k}"] + ([v] if v else [])
    return {**j, "args": args, "out": new}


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
    return ([f"mob:{m}" for m in MOBS] + [f"texture:{t}" for t in TEXTURES] + [f"prop:{p}" for p in PROPS]
            + [f"item:{i}" for i in ITEMS] + [f"effect:{e}" for e in EFFECTS])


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
        j = with_ab(job(name), a.ab, a.set)
        print(f"== {name}{' [ab ' + a.ab + ']' if a.ab else ''}: {shlex.join(['python3', CLIENT, *j['args']])}", flush=True)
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
        if j.get("variants", 1) > 1:
            # the client wrote <stem>-0.png ...; keep <stem>.png (what the game loads today) = variant 0
            base = ROOT / j["out"]
            shutil.copyfile(base.with_name(f"{base.stem}-0.png"), base)
        print(f"   next: {j['next']}\n")
    return rc


def cmd_ab_apply(a):
    """Build a complete texture set for ?ab=<name>: every shipped texture, with the A/B outputs laid over it.
    Written to public/textures/ab/<name>/ (gitignored); the game loads it when opened with ?ab=<name>."""
    src, base = ROOT / "art/generated/ab" / a.name / "textures", ROOT / "public/textures"
    if not src.is_dir():
        raise SystemExit(f"no A/B output at {src}: run `run texture:<name> --ab {a.name} --set ...` first")
    dst = base / "ab" / a.name
    shutil.rmtree(dst, ignore_errors=True)
    dst.mkdir(parents=True)
    for f in base.glob("*.png"):
        shutil.copyfile(f, dst / f.name)
    over = [f for f in src.glob("*.png") if not f.name.endswith((".seam.png", ".mix.png"))]
    for f in over:
        shutil.copyfile(f, dst / f.name)
    print(f"{len(over)} A/B textures over {len(list(base.glob('*.png')))} shipped -> {dst}")
    print(f"open the game with ?ab={a.name}, or: node scripts/ab-compare.mjs --variants base,{a.name}")


def cmd_ab_list(a):
    root = ROOT / "art/generated/ab"
    for d in sorted(root.iterdir()) if root.is_dir() else []:
        n = len(list((d / "textures").glob("*.png"))) if (d / "textures").is_dir() else 0
        built = (ROOT / "public/textures/ab" / d.name).is_dir()
        print(f"{d.name}: {n} textures{', applied (?ab=' + d.name + ')' if built else ', not applied'}")


def cmd_install(a):
    """Copy a picked candidate to the shipped names. Candidates live in <dir>/candidates/ because the
    client numbers variants x-0.png, x-1.png: for mobs the same names the exporter reads as idle frames."""
    kind, _, key = a.job.partition(":")
    if kind not in ("mob", "prop", "item", "effect"):
        raise SystemExit("install is for mob:, prop:, item: and effect: jobs (textures are written in place)")
    job(a.job)  # validates the name
    base = "art/generated/" + {"mob": "sprites", "prop": "sprites", "item": "items", "effect": "effects"}[kind]
    cand, dest = ROOT / base / "candidates", ROOT / base
    if kind == "mob":
        pre = MOB_PREFIX.get(key, "saltwatch") + "-"
    else:
        pre = "saltwatch-" if kind in ("mob", "prop") else ""
    stem = f"{pre}{key}-{a.variant}"
    recipe = cand / f"{pre}{key}.png.recipe.json"
    optional = ("attack", "hurt")
    if kind == "mob":
        # idle0/idle1 -> saltwatch-<mob>-0/-1.png (what scripts/export-sprites.mjs reads);
        # attack/hurt frames -> saltwatch-<mob>-attack0.png ... for the atlas anims
        pairs = [(f"{stem}.idle0.png", f"{pre}{key}-0.png"), (f"{stem}.idle1.png", f"{pre}{key}-1.png")]
        pairs += [(f"{stem}.{f}.png", f"{pre}{key}-{f}.png") for f in ("attack0", "attack1", "attack2", "hurt0")]
    elif kind == "effect":
        pairs = [(f"{stem}.fx{i}.png", f"{key}-fx{i}.png") for i in range(6)]
        optional = ("fx4", "fx5", "fx3", "fx2", "fx1")
    else:
        pairs = [(f"{stem}.png", f"{pre}{key}.png")]
    copied = 0
    for src, dst in pairs:
        if (cand / src).exists():
            shutil.copyfile(cand / src, dest / dst)
            if recipe.exists():
                shutil.copyfile(recipe, dest / (dst + ".recipe.json"))
            print(f"candidates/{src} -> {dst}")
            copied += 1
        elif not any(o in src for o in optional) or copied == 0 and "fx0" in src:
            raise SystemExit(f"missing {cand / src}: run the job first, or pick another --variant")
    print("then: " + ("npm run sprites:export, check the atlas in game; " if kind in ("mob", "prop") else "")
          + "candidates/ is not committed")


def cmd_preview(a):
    """Mixed strip of a texture's variants (random per cell, fixed seed): does the corridor read as one
    repeated tile? Written next to the texture as <stem>.mix.png."""
    import random

    from PIL import Image

    kind, _, key = a.job.partition(":")
    out = ROOT / job(a.job)["out"]
    tiles = sorted(out.parent.glob(f"{out.stem}-[0-9].png"))
    if not tiles:
        raise SystemExit(f"no variants next to {out}: run the job first")
    imgs = [Image.open(t).convert("RGBA") for t in tiles]
    w, h = imgs[0].size
    rng = random.Random(1)
    sheet = Image.new("RGBA", (w * 12, h * 3))
    for y in range(3):
        for x in range(12):
            sheet.paste(rng.choice(imgs), (x * w, y * h))
    dst = out.with_name(out.stem + ".mix.png")
    sheet.save(dst)
    print(f"{len(imgs)} variants -> {dst}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list").set_defaults(fn=cmd_list)
    for n, fn in (("show", cmd_show), ("run", cmd_run)):
        p = sub.add_parser(n)
        p.add_argument("jobs", nargs="+", help="mob:, texture:, prop:, item:, effect: <name> or group:<name>")
        if n == "run":
            p.add_argument("--ab", help="write to art/generated/ab/<name>/ instead of the shipped path (A/B variant)")
            p.add_argument("--set", action="append", default=[], metavar="FLAG[=VALUE]",
                           help="extra client flag for an A/B run, e.g. dither=none, no-cleanup, dither-strength=0.1")
        p.set_defaults(fn=fn)
    p = sub.add_parser("preview")
    p.add_argument("job", help="texture:<name>")
    p.set_defaults(fn=cmd_preview)
    p = sub.add_parser("ab-apply", help="build public/textures/ab/<name>/ so the game can load ?ab=<name>")
    p.add_argument("name")
    p.set_defaults(fn=cmd_ab_apply)
    sub.add_parser("ab-list").set_defaults(fn=cmd_ab_list)
    p = sub.add_parser("install")
    p.add_argument("job")
    p.add_argument("--variant", type=int, required=True)
    p.set_defaults(fn=cmd_install)
    a = ap.parse_args()
    return a.fn(a) or 0


if __name__ == "__main__":
    sys.exit(main())
