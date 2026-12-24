#!/usr/bin/env python3
"""cells.py sheet.png cols rows [out.jpg]   split a pose sheet into figures (connected blobs, grouped by cell) and draw them with rulers.
   The rulers are what the anchors in tools/atlas.py were read from."""
import sys, os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
KEY = {'brute': (205, 252), 'die_ground': (140, 250)} # sheets the model left a haze on: alpha below the first number is nothing
def split(path, cols, rows):
    lo, hi = KEY.get(os.path.basename(path)[:-4], (70, 235)); im = np.array(Image.open(path).convert('RGBA')); a = im[..., 3].astype(float); a = np.clip((a - lo) / (hi - lo), 0, 1); im[..., 3] = (a * 255).astype(np.uint8)
    H, W = a.shape; lab, n = nd.label(nd.binary_dilation(a > .15, iterations=2)); sl = nd.find_objects(lab); area = nd.sum(a > .15, lab, range(1, n + 1)); big = [i for i in range(n) if area[i] > .004 * W * H]
    cm = {i: nd.center_of_mass(lab == i + 1) for i in big}
    # each big blob is a figure; small bits join the nearest one
    order = sorted(big, key=lambda i: (int(cm[i][0] / (H / rows)), cm[i][1])); own = {i: [i] for i in big}
    for i in range(n):
        if i in own or area[i] < 12: continue
        c = nd.center_of_mass(lab == i + 1); s = sl[i]
        def gap(j): t = sl[j]; dy = max(t[0].start - s[0].stop, s[0].start - t[0].stop, 0); dx = max(t[1].start - s[1].stop, s[1].start - t[1].stop, 0); return dx * dx + dy * dy
        own[min(big, key=gap)].append(i)
    out = []
    for i in order:
        m = np.isin(lab, [k + 1 for k in own[i]]); ys, xs = np.where(m & (a > .05)); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        q = im[y0:y1, x0:x1].copy(); q[..., 3] = np.where(m[y0:y1, x0:x1], q[..., 3], 0); out.append(((x0, y0), q))
    return out
if __name__ == '__main__':
    path, cols, rows = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); F = split(path, cols, rows); cw = max(f[1].shape[1] for f in F) + 30; ch = max(f[1].shape[0] for f in F) + 30
    S = Image.new('RGBA', (cw * cols, ch * ((len(F) + cols - 1) // cols)), (91, 127, 140, 255)); d = ImageDraw.Draw(S)
    for k, (_, q) in enumerate(F):
        x, y = (k % cols) * cw, (k // cols) * ch; S.alpha_composite(Image.fromarray(q), (x + 24, y + 14))
        for t in range(0, q.shape[1], 50): d.line([x + 24 + t, y + 12, x + 24 + t, y + ch - 14], (255, 255, 255, 60 if t % 100 else 130)); t % 100 or d.text((x + 26 + t, y), str(t), 'white')
        for t in range(0, q.shape[0], 50): d.line([x + 22, y + 14 + t, x + cw - 6, y + 14 + t], (255, 255, 255, 60 if t % 100 else 130)); t % 100 or d.text((x, y + 9 + t), str(t), 'white')
        d.text((x + cw - 30, y + 4), f'#{k}', 'yellow')
    if len(sys.argv) > 4: S.convert('RGB').save(sys.argv[4], quality=88)
    print(path.split('/')[-1], len(F), [f[1].shape[:2][::-1] for f in F])
