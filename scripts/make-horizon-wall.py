#!/usr/bin/env python3
"""The 'h' wall tile that closes the sea at the map edge: a haze bank. The top half is the sky's horizon colour so it
melts into the sky, the bottom half is distant sea. Hand-drawn (gradient plus soft periodic swell), no model call.
Usage: make-horizon-wall.py <out.png>"""
import math, sys
from PIL import Image

W = H = 96
im = Image.new("RGB", (W, H))
sky_top, sky_hor = (158, 190, 216), (170, 194, 210)
sea_hor, sea_bot = (122, 168, 192), (84, 134, 166)
mix = lambda a, b, t: tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
for y in range(H):
    for x in range(W):
        if y < H // 2:
            c = mix(sky_top, sky_hor, y / (H / 2))
        else:
            t = (y - H / 2) / (H / 2)
            swell = 6 * math.sin(2 * math.pi * (x / W * 3 + t * 5)) * (0.3 + 0.7 * t) + 3 * math.sin(2 * math.pi * x / W * 7)
            c = tuple(max(0, min(255, round(v + swell))) for v in mix(sea_hor, sea_bot, t))
        im.putpixel((x, y), c)
im.save(sys.argv[1])
print("wrote", sys.argv[1])
