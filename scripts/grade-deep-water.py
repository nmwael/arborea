#!/usr/bin/env python3
"""Deep sea tile = the shallow-water tile regraded to navy. The model never gave a usable deep-water tile on its own
(pebbles, mosaics), but it gives a clean uniform ripple, so we map its luminance onto a navy-to-cobalt ramp.
Usage: grade-deep-water.py <shallow-source.png> <out.png>"""
import sys
from PIL import Image, ImageOps

src, out = sys.argv[1], sys.argv[2]
im = ImageOps.autocontrast(Image.open(src).convert("L"), cutoff=1)
ImageOps.colorize(im, black=(8, 26, 66), mid=(22, 66, 128), white=(70, 128, 184)).save(out)
print("wrote", out)
