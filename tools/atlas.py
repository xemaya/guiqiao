#!/usr/bin/env python3
"""Pose sheets (assets/raw/char) -> one texture per cast (assets/art/cast_*.webp) + src/cast.json.
   Every frame carries: where the body stands in it, its scale, the head, the tip of the weapon, a coarse mesh of the
   cells that hold paint, and how loosely each mesh point hangs (hair, sash, cape) so cloth can move between drawings.
   needs pillow numpy scipy"""
import sys, os, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cells import split
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); raw = os.path.join(root, 'assets/raw/char'); CELL = 26
# name: (sheet, cols, index, ax, base, scale, head(x,y), tip(x,y)) — ax/base = the point under the hips on the ground line, read off the rulers of tools/cells.py
def F(sheet, cols, k, i, ax, base, head=None, tip=None, k2=1, rows=2, wipe=None): return dict(wipe=wipe, sheet=sheet, cols=cols, rows=rows, i=i, ax=ax, base=base, s=k * k2, head=head, tip=tip)
H, R = .40, .42; g = lambda i, *a, **q: F('die_ground', 3, H, i, *a, **q); a = lambda i, *z, **q: F('die_air', 3, H, i, *z, **q); c = lambda i, *z, **q: F('die_cut', 3, H, i, *z, **q); m = lambda i, *z, **q: F('die_more', 3, H, i, *z, **q); r = lambda i, *z, **q: F('die_run', 4, R, i, *z, **q)
HERO = {
  'idle': g(0, 285, 420, (335, 62), (5, 300)), 'wind': g(1, 240, 438, (290, 125), (85, 0)), 'cut1': g(2, 250, 348, (350, 70), (540, 325)), 'cut2': g(3, 255, 447, (262, 105), (470, 0)), 'spin': g(4, 250, 403, (292, 85), (583, 127)), 'heavy': g(5, 270, 412, (380, 185), (512, 424)),
  'jump': a(0, 300, 385, (355, 45), (5, 325)), 'apex': a(1, 330, 405, (340, 62), (548, 155)), 'fall': a(2, 285, 465, (405, 260), (5, 215)), 'tuck': a(3, 175, 390, (260, 130), (120, 285)), 'airA': a(4, 330, 412, (455, 155), (680, 392)), 'plunge': a(5, 180, 500, (197, 235), (178, 528)),
  'dash': c(0, 340, 310, (460, 55), (628, 79)), 'glide': c(1, 330, 297, (462, 90), (85, 115)), 'sh1': c(2, 195, 345, (255, 80), (385, 240)), 'sh2': c(3, 250, 400, (270, 80), (360, 245), k2=.9), 'up': c(4, 285, 530, (270, 165), (365, 5)), 'hurt': c(5, 265, 478, (190, 15), (425, 25)),
  'land': m(0, 300, 372, (418, 160), (5, 235)), 'skid': m(1, 340, 342, (298, 60), (0, 245)), 'airB': m(2, 280, 390, (283, 65), (455, 0)), 'airC': m(3, 325, 412, (410, 125), (627, 175)), 'down': m(4, 240, 282, (345, 55), (470, 270)), 'guard': m(5, 275, 437, (300, 120), (325, 0)),
  'sip0': F('die_drink', 3, .25, 0, 385, 660, (430, 75), (5, 325), rows=1), 'sip1': F('die_drink', 3, .25, 1, 445, 662, (410, 80), (5, 408), rows=1), 'sip2': F('die_drink', 3, .25, 2, 440, 645, (560, 110), (832, 508), rows=1, wipe=(0, 130, 145, 212)), # the bottle she throws is a thing of its own
  'wing0': F('wings', 2, .34, 0, 588, 330), 'wing1': F('wings', 2, .34, 1, 632, 208), 'wing2': F('wings', 2, .34, 2, 605, 75), 'wing3': F('wings', 2, .34, 3, 712, 45),
  'run0': r(0, 310, 305, (400, 65)), 'run1': r(1, 270, 305, (365, 65)), 'run2': r(2, 272, 318, (380, 60)), 'run3': r(3, 280, 320, (375, 60)), 'run4': r(4, 312, 305, (400, 65)), 'run5': r(5, 268, 304, (365, 65)), 'run6': r(6, 275, 319, (380, 60)), 'run7': r(7, 285, 322, (375, 60)),
}
s = lambda i, *z, **q: F('spear', 4, .5, i, *z, **q); b = lambda i, *z, **q: F('bow', 4, .45, i, *z, **q); u = lambda i, *z, **q: F('brute', 4, .64, i, *z, **q); f = lambda i, *z, **q: F('fan', 4, .47, i, *z, **q)
FOES = {
  'spear.sleep': s(0, 130, 411, (170, 115), (222, 5)), 'spear.walk0': s(1, 190, 333, (240, 60), (420, 160)), 'spear.walk1': s(2, 215, 330, (270, 60), (455, 158)), 'spear.wind': s(3, 200, 322, (252, 52), (455, 130)), 'spear.thrust': s(4, 215, 282, (268, 45), (508, 92)), 'spear.leap': s(5, 195, 335, (183, 70), (368, 5)), 'spear.slam': s(6, 205, 242, (295, 75), (395, 240)), 'spear.hurt': s(7, 195, 322, (120, 35), (415, 230)),
  'bow.sleep': b(0, 115, 427, (168, 60), (240, 390)), 'bow.walk0': b(1, 150, 432, (170, 60), (270, 275)), 'bow.walk1': b(2, 190, 428, (203, 62), (300, 290)), 'bow.draw': b(3, 165, 435, (160, 95), (378, 132)), 'bow.loose': b(4, 195, 470, (165, 95), (345, 160)), 'bow.up': b(5, 175, 498, (108, 125), (290, 42)), 'bow.hop': b(6, 165, 378, (155, 60), (300, 175)), 'bow.hurt': b(7, 245, 410, (150, 30), (5, 370)),
  'brute.sleep': u(0, 170, 381, (195, 55), (220, 350)), 'brute.walk0': u(1, 205, 390, (205, 80), (60, 60)), 'brute.walk1': u(2, 225, 376, (215, 55), (60, 60)), 'brute.over': u(3, 260, 418, (270, 110), (60, 70)), 'brute.crush': u(4, 180, 283, (215, 50), (365, 235)), 'brute.side': u(5, 265, 347, (300, 50), (60, 150)), 'brute.sweep': u(6, 205, 331, (205, 48), (490, 105)), 'brute.hurt': u(7, 215, 277, (270, 62), (130, 250)),
  'fan.sleep': f(0, 165, 408, (175, 65), (235, 395)), 'fan.guard': f(1, 210, 386, (215, 75), (370, 190)), 'fan.glide': f(2, 270, 385, (330, 70), (455, 200)), 'fan.wind': f(3, 270, 407, (335, 135), (90, 30)), 'fan.whirl': f(4, 290, 415, (295, 60), (20, 110)), 'fan.throw': f(5, 245, 368, (280, 60), (420, 85)), 'fan.dance': f(6, 195, 418, (210, 70), (100, 10)), 'fan.hurt': f(7, 240, 385, (150, 35), (300, 60)), 'fan.disc': f(8, 120, 108),
}
x = lambda i, *z, **q: F('self_a', 3, .44, i, *z, **q); y = lambda i, *z, **q: F('self_b', 3, .44, i, *z, **q)
BOSS = {
  'self.stand': x(0, 195, 430, (220, 60), (265, 435)), 'self.run': x(1, 360, 345, (505, 110), (20, 148)), 'self.wind': x(2, 280, 432, (358, 120), (350, 0)), 'self.cut': x(3, 285, 370, (385, 150), (555, 367)), 'self.spin': x(4, 290, 360, (365, 105), (575, 145)), 'self.dash': x(5, 345, 295, (455, 70), (615, 100)),
  'self.hover': y(0, 455, 415, (450, 65), (110, 282)), 'self.plunge': y(1, 240, 475, (300, 220), (263, 508)), 'self.sh1': y(2, 320, 355, (430, 110), (545, 240)), 'self.sh2': y(3, 310, 352, (400, 100), (380, 210)), 'self.hurt': y(4, 400, 372, (285, 20), (540, 60)), 'self.down': y(5, 300, 322, (450, 120), (488, 325)),
}
A = lambda i, *z, **q: F('actor_a', 3, .5, i, *z, **q); B = lambda i, *z, **q: F('actor_b', 3, .5, i, *z, **q)
BOSS.update({
  'actor.stand': A(0, 255, 432, (235, 70), (300, 100)), 'actor.wind': A(1, 300, 416, (310, 70), (30, 330)), 'actor.strike': A(2, 250, 363, (290, 80), (600, 95)), 'actor.spin': A(3, 310, 440, (310, 60), (520, 190)), 'actor.leap': A(4, 295, 415, (285, 75), (480, 150)), 'actor.slam': A(5, 215, 392, (355, 140), (575, 375)),
  'actor.veil': B(0, 245, 445, (235, 70), (290, 70)), 'actor.draw': B(1, 345, 430, (330, 70), (5, 290)), 'actor.thrust': B(2, 320, 377, (365, 95), (670, 113)), 'actor.kneel': B(3, 220, 376, (320, 145), (460, 350)), 'actor.hurt': B(4, 310, 440, (270, 60), (590, 170)), 'actor.bow': B(5, 170, 450, (335, 145), (300, 380)),
})
C = lambda i, *z, **q: F('actor_c', 3, .483, i, *z, rows=1, **q)
BOSS.update({'actor.torn': C(0, 210, 414, (192, 40), (260, 150)), 'actor.tidy': C(1, 204, 414, (190, 40), (260, 150)), 'actor.last': C(2, 78, 375, (205, 60), (200, 125))}) # after the last cut: sleeves gone, collar straightened, the bow he does not rise from
BOSS.update({'sleeve': F('sleeve', 1, .5, 0, 0, 68), 'sleevetip': F('sleeve', 1, .5, 1, 0, 125)})
K = lambda sh, i, *z, **q: F(sh, 2, 1, i, *z, rows=1, **q)
KITE = {'head': K('kite_head', 0, 40, 440, (735, 240), (920, 300)), 'roar': K('kite_head', 1, 40, 440, (735, 200), (850, 300)), 'body': F('kite_body', 1, 1, 0, 0, 255, rows=1), 'tail': K('kite_tail', 0, 2110, 190), 'claw': K('kite_tail', 1, 20, 150)}
FOES.update({'slip': F('slip', 1, .3, 0, 165, 705, rows=1), 'mask': F('mask', 1, .26, 0, 115, 140, rows=1), 'yao': F('yao', 1, .2, 0, 75, 230, rows=1)}) # things, not people
# ---- the cook's dream: stones that have a joint in them, the ones who work there, and the cook
P1 = lambda sh, i, *z, **q: F(sh, 4, .5, i, *z, **q)
DING = {
  'slab': F('ding_slab', 2, 1, 0, 140, 996, rows=1), 'pier': F('ding_slab', 2, 1, 1, 61, 996, rows=1), 'chime': F('ding_bits', 1, 1, 0, 683, 471, rows=3), 'beam': F('ding_bits', 1, 1, 1, 717, 86, rows=3), 'block': F('ding_bits', 1, 1, 2, 245, 244, rows=3), 'ox': F('ding_ox', 1, 1, 0, 876, 874, rows=1),
  'chop.sleep': P1('chop', 0, 125, 398, (165, 70), (120, 390)), 'chop.walk0': P1('chop', 1, 150, 402, (180, 75), (5, 85)), 'chop.walk1': P1('chop', 2, 148, 397, (175, 72), (5, 85)), 'chop.over': P1('chop', 3, 225, 424, (230, 112), (15, 130)), 'chop.crush': P1('chop', 4, 185, 338, (262, 60), (232, 342)), 'chop.side': P1('chop', 5, 215, 392, (280, 60), (10, 225)), 'chop.sweep': P1('chop', 6, 215, 372, (238, 65), (545, 145)), 'chop.hurt': P1('chop', 8, 215, 398, (65, 60), (300, 85)), 'cleaver': P1('chop', 7, 60, 90),
  'hook.sleep': P1('hook', 0, 100, 418, (195, 70), (195, 350)), 'hook.walk0': P1('hook', 1, 160, 312, (338, 65), (400, 55)), 'hook.walk1': P1('hook', 2, 165, 309, (312, 62), (365, 60)), 'hook.wind': P1('hook', 3, 165, 426, (165, 100), (262, 35)), 'hook.throw': P1('hook', 4, 200, 324, (295, 45), (440, 72)), 'hook.haul': P1('hook', 5, 165, 366, (65, 40), (275, 132)), 'hook.slash': P1('hook', 6, 155, 294, (282, 70), (395, 20)), 'hook.hurt': P1('hook', 7, 265, 366, (100, 22), (330, 110)),
  'ward.sleep': F('ward', 4, .64, 0, 95, 406, (95, 65), (180, 390)), 'ward.walk0': F('ward', 4, .64, 1, 160, 388, (165, 65), (100, 255)), 'ward.walk1': F('ward', 4, .64, 2, 160, 384, (160, 65), (85, 255)), 'ward.over': F('ward', 4, .64, 3, 225, 409, (200, 110), (30, 130)), 'ward.crush': F('ward', 4, .64, 4, 175, 332, (262, 65), (312, 325)), 'ward.side': F('ward', 4, .64, 5, 215, 368, (245, 65), (30, 170)), 'ward.sweep': F('ward', 4, .64, 6, 215, 368, (220, 62), (505, 140)), 'ward.hurt': F('ward', 4, .64, 7, 170, 268, (258, 65), (332, 245)),
}
cook = lambda sh, i, *z, **q: F(sh, 3, .5, i, *z, **q)
DING.update({
  'cook.stand': cook('ding_a', 0, 145, 476, (145, 45), (100, 390)), 'cook.wind': cook('ding_a', 1, 250, 488, (225, 105), (210, 15)), 'cook.cut': cook('ding_a', 2, 215, 404, (335, 85), (480, 335)), 'cook.side': cook('ding_a', 3, 215, 420, (310, 45), (8, 175)), 'cook.thrust': cook('ding_a', 4, 260, 332, (355, 45), (645, 100)), 'cook.dance': cook('ding_a', 5, 290, 462, (285, 40), (5, 110)),
  'cook.rise': cook('ding_b', 0, 185, 474, (180, 70), (392, 15)), 'cook.crush': cook('ding_b', 1, 225, 362, (280, 80), (330, 362)), 'cook.hurt': cook('ding_b', 2, 260, 426, (250, 30), (10, 200)), 'cook.kneel': cook('ding_b', 3, 200, 328, (330, 90), (300, 160)), 'cook.wipe': cook('ding_b', 4, 155, 488, (160, 55), (260, 90)), 'cook.home': cook('ding_b', 5, 150, 488, (165, 55), (250, 300)),
})
CASTS = {'hero': HERO, 'foes': FOES, 'boss': BOSS, 'kite': KITE, 'ding': DING}
STONE = {'slab': 64, 'pier': 64, 'chime': 64, 'beam': 60, 'block': 48, 'ox': 40, 'cleaver': 40} # things: nothing about them hangs, and they need fewer cells
def soft(q, ax, hip, o, n):
    """how loosely each pixel hangs: hair, sash, cape and hems, more so the farther they are from the body line"""
    p = q.astype(float); R_, G_, B_, A_ = p[..., 0], p[..., 1], p[..., 2], p[..., 3] / 255; lum = (R_ + G_ + B_) / 3; mx = p[..., :3].max(-1); mn = p[..., :3].min(-1)
    Y, X = np.mgrid[0:q.shape[0], 0:q.shape[1]]; red = (R_ > 1.45 * G_) & (R_ > 70); hair = (lum < 78) & (mx - mn < 40) & (Y < hip); cloth = (B_ > 1.4 * R_) & (Y > hip - 40); d = np.hypot((X - ax) * np.where(X < ax, 1, .55), (Y - hip) * .8)
    if n.startswith(('actor', 'self', 'fan')) and o['head']:
        hx, hy = o['head']; far = np.hypot(X - hx, Y - hy) > 58
        if n[0] == 'a': cloth = cloth | ((lum > 140) & (mx - mn < 60) & far) | ((Y < hy) & far)
        elif n[0] == 's': cloth = cloth | ((X < ax - 60) & far)
        else: cloth = cloth | ((X < ax - 50) & far & (Y > hy))
    if n in STONE: return np.zeros(A_.shape)
    if n.startswith('cook'): cloth = cloth | ((lum > 135) & (mx - mn < 60) & (X < ax - 40) & (Y < hip + 60)) # the ends of the blindfold and the sash
    w = (red | hair | cloth) * A_ * np.clip((d - 62) / 190, 0, 1); den = nd.uniform_filter(A_, 31) + 1e-3; return np.clip(nd.uniform_filter(w, 31) / den, 0, 1)
def build(name, frames):
    cache, items = {}, []
    for n, o in frames.items():
        k = o['sheet']
        if k not in cache:
            cache[k] = split(os.path.join(raw, k + '.png'), o['cols'], o['rows'])
        q = cache[k][o['i']][1]
        if o['wipe']: q = q.copy(); x0, y0, x1, y1 = o['wipe']; q[y0:y1, x0:x1, 3] = 0
        hip = o['base'] - 190 * .4 / o['s'] * 1.15; items.append((n, o, q, soft(q, o['ax'], hip, o, n)))
    pad = 14; W = 2200 if name == 'kite' else 2560 if name == 'boss' else 3000 if name == 'ding' else 2048; order = sorted(items, key=lambda t: -t[2].shape[0]); X = Y = pad; row = 0; pos = {}
    for n, o, q, w in order:
        h, wd = q.shape[:2]
        if X + wd + pad > W: X = pad; Y += row + pad; row = 0
        pos[n] = (X, Y); X += wd + pad; row = max(row, h)
    H_ = (Y + row + pad + 3) // 4 * 4; sheet = Image.new('RGBA', (W, H_)); out = {}
    for n, o, q, w in items:
        x0, y0 = pos[n]; # colour bleeds outward under the soft edge so no pale fringe shows
        a = q[..., 3]; hard = a > 200; idx = nd.distance_transform_edt(~hard, return_distances=False, return_indices=True); rgb = q[..., :3][idx[0], idx[1]]; mixv = (a > 200)[..., None]; q2 = np.dstack([np.where(mixv, q[..., :3], rgb), a]); sheet.paste(Image.fromarray(q2.astype(np.uint8)), (x0, y0))
        h, wd = a.shape; cl = STONE.get(n) or (46 if name == 'kite' else CELL); nx, ny = max(1, round(wd / cl)), max(1, round(h / cl)); occ = ''; ws = ''
        for j in range(ny):
            for i in range(nx):
                cell = a[j * h // ny:(j + 1) * h // ny, i * wd // nx:(i + 1) * wd // nx]; cv = (cell > 40).mean(); lamp = 0
                if o['head'] and name == 'foes': cx, cy = (i + .5) * wd / nx, (j + .5) * h / ny; lamp = np.hypot(cx - o['head'][0], cy - o['head'][1]) < 62
                occ += '0' if cv < .01 else ('2' if lamp else '1')
        for j in range(ny + 1):
            for i in range(nx + 1): ws += str(min(9, int(w[min(h - 1, j * h // ny), min(wd - 1, i * wd // nx)] * 11)))
        out[n] = {'r': [x0, y0, wd, h], 'o': [o['ax'], o['base']], 's': round(o['s'], 3), 'h': o['head'], 't': o['tip'], 'g': [nx, ny], 'c': occ, 'w': ws}
    p = os.path.join(root, 'assets/raw/char/_' + name + '.png'); sheet.save(p); os.system(f'cwebp -quiet -q 88 -alpha_q 95 -m 6 {p} -o {root}/assets/art/cast_{name}.webp'); print(name, sheet.size, len(out), os.path.getsize(f'{root}/assets/art/cast_{name}.webp') // 1024, 'KB', sum(v['c'].count('1') + v['c'].count('2') for v in out.values()) // len(out), 'cells a frame')
    return {'size': list(sheet.size), 'frames': out}
if __name__ == '__main__':
    p = os.path.join(root, 'src/cast.json'); J = json.load(open(p)) if os.path.exists(p) else {}
    for n in (sys.argv[1:] or CASTS): J[n] = build(n, CASTS[n])
    json.dump(J, open(p, 'w'), separators=(',', ':'), default=lambda v: v.item())
