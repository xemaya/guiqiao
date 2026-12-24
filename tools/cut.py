#!/usr/bin/env python3
"""cut.py xu|ding|kun|paper|room [preview]   cut one story film: painted clips (assets/raw/film/clip), takes from the game itself (assets/raw/film/take), and what only a compositor can do.
   Every cut of the opening sits on a bar of its music: 113.9 beats a minute, a bar every 2.106 s, counted from the hit at 9.1 s."""
import sys, os, subprocess, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); F = R + '/assets/raw/film/'; W, H, FPS = 1600, 900, 30; PAPER = np.array([248, 243, 232], np.float32); INK = np.array([13, 12, 15], np.float32); RED = np.array([196, 28, 18], np.float32)
rng = np.random.default_rng(7); cache = {}
def clip(n):
    if n not in cache:
        p = F + f'clip/{n}.mp4'; raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-vf', f'scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},unsharp=5:5:.45', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout; cache.clear() if len(cache) > 2 else None; cache[n] = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
    return cache[n]
def take(n, i, z=1.0, cx=.5, cy=.5):
    im = Image.open(F + f'take/{n}_{i:03d}.jpg').convert('RGB'); w, h = im.width / z, im.height / z; x, y = min(max(im.width * cx - w / 2, 0), im.width - w), min(max(im.height * cy - h / 2, 0), im.height - h); return np.asarray(im.resize((W, H), Image.LANCZOS, box=(x, y, x + w, y + h)))
def zoom(a, z, cx=.5, cy=.5):
    if z <= 1.0005: return a
    w, h = W / z, H / z; x, y = (W - w) * cx, (H - h) * cy; return np.asarray(Image.fromarray(a.astype(np.uint8)).resize((W, H), Image.BICUBIC, box=(x, y, x + w, y + h)))
mix = lambda a, b, k: (a.astype(np.float32) * (1 - k) + np.asarray(b, np.float32) * k)
ease = lambda u: 1 - (1 - min(max(u, 0), 1)) ** 3
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(max((x - a) / (b - a), 0), 1))
def noise(w, h, s, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1.; tot = 0
    for o in range(5): q = r.random((max(2, int(h / s * 2 ** o) + 2), max(2, int(w / s * 2 ** o) + 2))).astype(np.float32); out += amp * np.asarray(Image.fromarray(q).resize((w, h), Image.BICUBIC)); tot += amp; amp *= .5
    return out / tot
def play(n, u, i0=0, i1=None, lead=0): # u 0..1 over the part i0..i1 of a clip
    c = clip(n); i1 = len(c) - 1 if i1 is None else i1; return c[int(round(i0 + (i1 - i0) * min(max(u, 0), 1)))]
font = lambda s: ImageFont.truetype(R + '/assets/font/mashan.ttf', s)
def glyphs(txt, size, gap=0, vertical=False):
    f = font(size); n = len(txt); g = size + gap; im = Image.new('L', (size + 80, g * n + 80) if vertical else (g * n + 80, size + 80)); d = ImageDraw.Draw(im)
    for i, c in enumerate(txt): d.text((40 + size / 2, 40 + g * (i + .5)) if vertical else (40 + g * (i + .5), 40 + size / 2), c, 255, font=f, anchor='mm')
    return np.asarray(im, np.float32) / 255
def stamp(img, m, x, y, col, k=1.):
    h, w = m.shape; x, y = int(x), int(y); y0, x0 = max(0, -y), max(0, -x); y1, x1 = min(h, H - y), min(w, W - x)
    if y1 <= y0 or x1 <= x0: return img
    s = img[y + y0:y + y1, x + x0:x + x1]; a = (m[y0:y1, x0:x1] * k)[..., None]; img[y + y0:y + y1, x + x0:x + x1] = s * (1 - a) + col * a; return img
def soak(m, k, seed): # ink taking hold of paper
    n = noise(m.shape[1], m.shape[0], 90, seed); e = np.clip((k * 1.5 - n) * 6, 0, 1); return m * e
# ---- 序
def B(n): return 9.1 + 2.1063 * n # bars
def xu(t):
    if t < 8.5: # a drop that has not fallen
        a = zoom(drop(t), 1.16 - .1 * ease(t / 8.5), .645, .42).astype(np.float32); a = mix(a, PAPER, 1 - smooth(.5, 2.4, t)); return a
    if t < B(2): a = play('o1', (t - 8.5) / 4.13); return zoom(a, 1.06 + .05 * smooth(11, 13.3, t), .645, .5)
    if t < B(4): return play('o2', (t - B(2)) / 4.21)
    if t < B(6): return play('o3', (t - B(4)) / 4.21)
    if t < B(8): a = play('o4', (t - B(6)) / 4.21); return mix(a, [255, 252, 244], 1 - smooth(0, .5, t - B(6)))
    if t < B(10): return play('o5', (t - B(8)) / 4.21)
    if t < B(11): return play('o6', (t - B(10)) / 2.1063, 8, 118)
    if t < B(12): return play('o7', (t - B(11)) / 2.1063, 0, 90)
    if t < B(14): return play('o8', (t - B(12)) / 4.21)
    if t < B(15): i = int((t - B(14)) * FPS); return take('e1', min(2 + i, 79), 1.24 + .0012 * i, .56, .3)
    if t < B(16): return play('o9', (t - B(15)) / 2.1063, 14, 108)
    if t < B(17): i = int((t - B(16)) * FPS); return take('e4', 22 + i, 1.3, .5, .45)
    if t < B(18): return play('o10', (t - B(17)) / 2.1063, 22, 120)
    if t < B(19):
        q = (t - B(18)) / .5266; k = int(q); i = int((q - k) * 16); n, s, z, cx, cy = [('e2', 6, 1.35, .45, .4), ('e6', 74, 1.35, .42, .5), ('e5', 158, 1.2, .5, .4), ('e2', 26, 1.35, .4, .4)][min(k, 3)]; return take(n, s + i, z + .003 * i, cx, cy)
    if t < B(20):
        i = int((t - B(19)) * FPS); return take('e2', 44 + i, 1.3, .5, .4) if i < 21 else take('e3', min(3 + i - 21, 43), 1.12, .5, .35)
    if t < B(21): return play('o11', (t - B(20)) / 2.1063, 0, LAND)
    return fin(t - B(21))
def drop(t): # it swells and swings a little, and the wings inside it stir
    a = clip('o1')[0]; q = fin_.get('drop')
    if q is None:
        g = a.astype(np.float32); c = (g[..., 1] - g[..., 0]) > 70; c[int(H * .62):] = 0; ys, xs = np.where(c); q = fin_['drop'] = (xs.mean(), ys.mean(), (xs.max() - xs.min()) * .62)
    x0, y0, R0 = q; k = .26 * max(0, math.sin(t * 5.2)) ** 2 * (1 if (t % 2.7) < 1.25 else 0) * smooth(1.2, 2.2, t); X0 = int(x0 - 330); X = np.arange(X0, X0 + 660, dtype=np.float32); d = X - x0; f = np.clip(1 - (d / R0) ** 2, 0, 1); y = np.arange(H, dtype=np.float32); yw = H * .605; h = np.where(y < yw, np.minimum(y / yw, 1) ** 2, np.maximum(0, 1 - (y - yw) / (H * .3)))
    s = (x0 + d * (1 + k * f))[None] - 5 * math.sin(t * 1.5) * smooth(1, 3, t) * h[:, None] * np.clip(2.6 - np.abs(d) / 120, 0, 1)[None]; i = s.astype(np.int32); w = (s - i)[..., None]; Y = np.arange(H)[:, None]; out = a.copy(); out[:, X0:X0 + 660] = a[Y, i] * (1 - w) + a[Y, i + 1] * w; return out
LAND = 47 # the frame of o11 where the guard meets the mouth
fin_ = {}
def fin(t): # the picture itself is cut; then the page, and the name
    if not fin_:
        c = clip('o11'); a = c[LAND - 3].astype(np.float32); l = np.asarray(Image.fromarray((a @ np.array([.3, .59, .11])).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 255; g = np.clip((l - .33) * 7 + .5, 0, 1)[..., None]; bw = INK * (1 - g) + PAPER * g
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); d = (yy - H * .52) * math.cos(.3) + (xx - W * .5) * math.sin(.3) + (noise(W, H, 60, 3) - .5) * 10; fin_.update(bw=bw, d=d, xx=xx, al=(xx - W * .5) * math.cos(.3) - (yy - H * .52) * math.sin(.3), t1=glyphs('间蝶', 430, 40), t2=glyphs('归鞘', 96, 60), n=noise(W, H, 200, 9))
    Q = fin_; bw, d = Q['bw'], Q['d']
    if t < .62: # held breath: a red line crosses it
        a = bw.copy(); r = ease(t / .1); w = 9 * (1 - .45 * smooth(.1, .62, t)) * np.clip(1 - np.abs(Q['al'] / (W * .62)) ** 3, 0, 1); m = np.clip(w - np.abs(d) + .5, 0, 1) * (Q['al'] < (r * 2.4 - 1.2) * W * .62); a = a * (1 - m[..., None]) + RED * m[..., None]; return mix(a, [255, 255, 255], .85 * (1 - smooth(0, .1, t)))
    if t < 2.1063: # and slides apart
        u = (t - .62) / 1.3; s = 40 * ease(u * 3) + 1100 * max(0, u - .12) ** 2; out = np.tile(PAPER, (H, W, 1)); ca, sa = math.cos(.3), math.sin(.3)
        for side in (1, -1): dx, dy = int(side * s * ca), int(-side * s * sa + side * s * .5); m = (d * side > 0).astype(np.float32); al = m * (1 - smooth(.45, 1, u)); im = np.tile(PAPER, (H, W, 1)); A = np.zeros((H, W), np.float32); y0, y1, x0, x1 = max(0, dy), min(H, H + dy), max(0, dx), min(W, W + dx); (y1 > y0 and x1 > x0) and (im.__setitem__((slice(y0, y1), slice(x0, x1)), bw[y0 - dy:y1 - dy, x0 - dx:x1 - dx]), A.__setitem__((slice(y0, y1), slice(x0, x1)), al[y0 - dy:y1 - dy, x0 - dx:x1 - dx])); out = out * (1 - A[..., None]) + im * A[..., None]
        return out
    t -= 2.1063; out = np.tile(PAPER, (H, W, 1)); z = 1 + .22 * (1 - ease(t / .16)); m = soak(Q['t1'], .55 + .6 * ease(t / .5), 5)
    if z > 1.003: q = Image.fromarray((m * 255).astype(np.uint8)); q = q.resize((int(q.width * z), int(q.height * z)), Image.BICUBIC); m = np.asarray(q, np.float32) / 255
    out = stamp(out, m, (W - m.shape[1]) / 2, 385 - m.shape[0] / 2, INK, 1); k = smooth(1.05, 1.6, t); out = stamp(out, soak(Q['t2'], k * 1.2, 8), (W - Q['t2'].shape[1]) / 2, 655, RED, k); sh = 10 * max(0, 1 - t / .3)
    if sh > .5: out = np.roll(out, (int(rng.normal(0, sh)), int(rng.normal(0, sh))), (0, 1))
    return mix(out, PAPER, smooth(3.2, 4.1, t))
# ---- 旧简: writing comes up through the wet wood, one character to a breath, one line to a slip
SLIPS = [('我也曾把一生', 1242, 1256, 51), ('当成天下的一日', 1142, 1148, 45)] # words, x at the top and at the foot of the slip, pitch
def writing(a, k): # k: characters shown so far
    if 'slips' not in fin_:
        L = []; n = 0
        for w, x0, x1, p in SLIPS:
            for i, c in enumerate(w): y = 284 + p * (i + .5); g = Image.fromarray((glyphs(c, p + 1) * 255).astype(np.uint8)).rotate(-math.degrees(math.atan2(x1 - x0, 380)) + rng.normal(0, 2.2), Image.BICUBIC); L.append((np.asarray(g, np.float32) / 255, x0 + (x1 - x0) * (y - 230) / 380, y, n)); n += 1
        fin_['slips'] = L; fin_['grain'] = .7 + .5 * noise(W, H, 14, 4)
    out = a.astype(np.float32).copy()
    for g, x, y, n in fin_['slips']:
        q = min(max((k - n) / 1.8, 0), 1)
        if q <= 0: continue
        h, w = g.shape; X, Y = int(x - w / 2), int(y - h / 2); m = np.clip(soak(g, q, 20 + n) * fin_['grain'][Y:Y + h, X:X + w], 0, 1)[..., None] * .93; s = out[Y:Y + h, X:X + w]; out[Y:Y + h, X:X + w] = s * (1 - m) + (s * .1 + np.array([14, 7, 5])) * m
    return out
def lantern(a, t): # the flame breathes; the wood nearest to it feels it most
    if 'lamp' not in fin_: yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); fin_['lamp'] = np.exp(-np.hypot(xx - 90, yy - 150) / 620)[..., None]
    k = .1 * math.sin(t * 2.3) * math.sin(t * 5.1 + 1) + .05 * math.sin(t * 11.7); return np.clip(a.astype(np.float32) * (1 + fin_['lamp'] * np.array([1.25, 1, .6], np.float32) * k), 0, 255)
FLAKES = np.random.default_rng(12).random((70, 6))
def snow(a, t):
    a = np.clip(a, 0, 255).astype(np.uint8); s = 2; im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for x, y, r, v, p, q in FLAKES:
        r = 1.2 + 2.6 * r * r; v = 70 + 95 * v; Y = (y * (H + 60) + v * t) % (H + 60) - 30; X = (x * W + 26 * math.sin(t * (.7 + q) + p * 6.3) + 18 * t) % W; d.ellipse([X - r, Y - r, X + r, Y + r], fill=int(120 + 110 * p))
    m = np.asarray(im.filter(ImageFilter.GaussianBlur(1.1)), np.float32)[..., None] / 255; return a * (1 - m) + np.array([238, 242, 250], np.float32) * m
def d(t): # after the actor: the empty stage, the cook, his knife, the line in the stone
    if t < 4: return mix(play('p1', t / 4.6), [5, 7, 11], 1 - smooth(0, .7, t))
    if t < 7.7: return mix(play('p2', (t - 4) / 4.4), play('p1', .87), 1 - smooth(4, 4.35, t))
    if t < 11.4: return zoom(play('p4', (t - 7.7) / 3.7, 38), 1 + .05 * smooth(7.7, 11.4, t))
    return mix(play('p3', (t - 11.4) / 4.6), PAPER, smooth(15, 16.1, t))
def a(t):
    if t < 4.4: return mix(play('a1', t / 4.4), [5, 7, 11], 1 - smooth(0, .7, t))
    if t < 16.7:
        f = writing(lantern(clip('a2')[0], t), (t - 5.4) / .36); q = smooth(4.4, 10.5, t); z = 1.05 + .85 * q + .016 * max(0, t - 9); f = snow(zoom(f, z, .5 + .37 * q, .47), t); return mix(f, play('a1', 1), 1 - smooth(4.4, 4.9, t))
    f = play('a3', (t - 16.7) / 5.17); return mix(mix(f, a(16.69) if t < 17.1 else f, 1 - smooth(16.7, 17.1, t)), PAPER, smooth(21.6, 22.9, t))
def b(t):
    if t < 4.2: return mix(play('b1', t / 4.2), PAPER, 1 - smooth(0, .6, t))
    if t < 15: # the clip up to the spreading rings, then the painting itself: closer and closer to the one under the water
        k = smooth(6.5, 8.3, t); q = smooth(6.2, 14.6, t)
        if 'b2' not in fin_: fin_['b2'] = np.asarray(ImageOps.fit(Image.open(F + 'b2.png').convert('RGB'), (W, H), Image.LANCZOS))
        s = fin_['b2'] if k > 0 else None; f = play('b2', (t - 4.2) / 5.17) if k < 1 else s; f = mix(f, s, k) if 0 < k < 1 else f
        return zoom(ripple(f, t, smooth(6.8, 9, t)), 1 + .98 * q, .47, 1)
    return mix(play('b3', (t - 15) / 4.13), PAPER, smooth(19, 20.6, t))
def ripple(a, t, k):
    if k <= 0: return a
    y = np.arange(H); d = (3.2 * k * np.sin(y * .05 - t * 2.4) + 1.6 * k * np.sin(y * .13 + t * 3.1)) * np.clip((y - H * .5) / 120, 0, 1); X = np.clip(np.arange(W)[None] + d[:, None], 0, W - 1).astype(np.int32); return a[y[:, None], X]
def c(t):
    if t < 6.9: return mix(play('c1', t / 6.1), [5, 7, 11], 1 - smooth(0, .8, t) + smooth(5.6, 6.8, t))
    if t < 13.6: return np.tile(np.array([5, 7, 11], np.float32), (H, W, 1))
    return mix(mix(play('d1', (t - 13.6) / 5.17), [5, 7, 11], 1 - smooth(13.6, 15, t)), PAPER, smooth(18, 18.8, t))
# each film is called after the dream it leads into
FILMS = {'xu': (xu, B(22) + 4.2), 'ding': (d, 16.2), 'kun': (a, 23.), 'paper': (b, 20.9), 'room': (c, 18.9)}
def main():
    name = sys.argv[1]; prev = len(sys.argv) > 2; fn, T = FILMS[name]; T = float(os.environ.get('UNTIL', T)); os.makedirs(R + '/assets/film', exist_ok=True)
    if prev: # one frame each half second, on a sheet
        a, b = (float(v) for v in sys.argv[2].split('-')) if '-' in sys.argv[2] else (0, T); st = float(sys.argv[3]) if len(sys.argv) > 3 else .5; ts = np.arange(a, b, st); c = 6; w, h = 320, 180; S = Image.new('RGB', (w * c, h * math.ceil(len(ts) / c))); D = ImageDraw.Draw(S)
        for i, t in enumerate(ts): im = Image.fromarray(np.clip(fn(t), 0, 255).astype(np.uint8)).resize((w, h)); x, y = i % c * w, i // c * h; S.paste(im, (x, y)); D.text((x + 4, y + 4), f'{t:.2f}', (255, 40, 40))
        S.save(sys.argv[4] if len(sys.argv) > 4 else '/tmp/cut.jpg', quality=88); return
    # parts side by side, then joined without encoding again
    N = 5; n = int(T * FPS); out = R + f'/assets/film/{name}.mp4'; e = [round(n * k / N) for k in range(N + 1)]; tmp = [f'{F}part_{name}_{k}.mp4' for k in range(N)]
    P = [subprocess.Popen([sys.executable, __file__, name, '--part', str(e[k]), str(e[k + 1]), tmp[k]]) for k in range(N)]; [p.wait() for p in P]; open(F + 'parts.txt', 'w').write(''.join(f"file '{os.path.abspath(q)}'\n" for q in tmp)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', F + 'parts.txt', '-c', 'copy', '-movflags', '+faststart', out], check=True); [os.remove(q) for q in tmp]; print(name, round(T, 2), 's', os.path.getsize(out) // 1024, 'KB')
def part(name, a, b, out):
    fn = FILMS[name][0]; p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-threads', '2', '-preset', os.environ.get('PRESET', 'medium'), '-crf', '21', '-maxrate', '3500k', '-bufsize', '6M', '-pix_fmt', 'yuv420p', '-g', '60', out], stdin=subprocess.PIPE)
    for i in range(a, b): p.stdin.write(np.clip(fn(i / FPS), 0, 255).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait()
if __name__ == '__main__': part(sys.argv[1], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]) if '--part' in sys.argv else main()
