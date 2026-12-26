#!/usr/bin/env python3
"""Shoreline tiles, derived from the shipped sand and shallow-water tiles (no model call):
  shore-sand  ("b")  wet sand at the waterline: the sand darkened and cooled, with a few shine highlights
  shore-water ("W")  foam-streaked shallow water: the shallow tile with white lace foam
Both are seamless (the foam noise is blurred with wrap-around). Usage: make-shore-textures.py <textures-dir>"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

d = sys.argv[1]
sand = np.asarray(Image.open(f"{d}/saltwatch-ground-sand.png").convert("RGB"), dtype=np.float32)
water = np.asarray(Image.open(f"{d}/saltwatch-shallow.png").convert("RGB"), dtype=np.float32)
h, w, _ = sand.shape
rng = np.random.default_rng(11)

def noise(sigma, seed):
    n = np.random.default_rng(seed).random((h, w)).astype(np.float32)
    n = gaussian_filter(n, sigma, mode="wrap")
    return (n - n.min()) / (n.max() - n.min())

# wet sand: darker, a little bluer, with glossy streaks where the water film sits
wet = sand * np.array([0.72, 0.74, 0.80], dtype=np.float32)
film = noise(5, 3)
wet = wet * (0.9 + 0.2 * film[..., None]) + 28 * (noise(1.5, 4) > 0.86)[..., None]
Image.fromarray(np.clip(wet, 0, 255).astype(np.uint8)).save(f"{d}/saltwatch-shore-sand.png")

# foam: lace of thin bright rings from thresholded band noise, plus soft froth patches
band = noise(3.2, 5)
lace = np.clip(1 - np.abs(band - 0.5) * 9, 0, 1) ** 2
froth = np.clip((noise(7, 6) - 0.55) * 4, 0, 1)
foam = np.clip(0.9 * lace + 0.7 * froth, 0, 1)[..., None]
foamy = water * (1 - foam) + np.array([238, 246, 246], dtype=np.float32) * foam
Image.fromarray(np.clip(foamy, 0, 255).astype(np.uint8)).save(f"{d}/saltwatch-shore-water.png")
print("wrote shore-sand and shore-water in", d)
