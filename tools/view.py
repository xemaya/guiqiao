#!/usr/bin/env python3
"""view.py out.jpg cols cellw img...   lay transparent pictures on a mid tone and tile them, to look at them"""
import sys
from PIL import Image
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); ims = []
for f in sys.argv[4:]:
    i = Image.open(f).convert('RGBA'); b = Image.new('RGBA', i.size, (91, 127, 140, 255)); b.alpha_composite(i); ims.append(b.convert('RGB').resize((w, round(w * i.height / i.width)), Image.LANCZOS))
rows = [ims[k:k + cols] for k in range(0, len(ims), cols)]; H = [max(i.height for i in r) for r in rows]; S = Image.new('RGB', (cols * w, sum(H)))
y = 0
for r, h in zip(rows, H):
    for k, i in enumerate(r): S.paste(i, (k * w, y))
    y += h
S.save(out, quality=88)
