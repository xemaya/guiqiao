# take.py clip.mp4 out.take [from] [to] [height] [loop] [x,y of a thing to follow in the first frame used, parts of the picture] [solid:x,y,rx,ry an oval that has no gaps] [crf:25 lower = finer and larger] : a figure that moves in front of a flat pale ground -> its frames, cut out, in one file.
# loop = seconds: looks for two frames about that far apart that are most alike, blends the end into the beginning.
import sys, re, json, struct, base64, subprocess
from concurrent.futures import ProcessPoolExecutor
import numpy as np

np.seterr(all='ignore')
from PIL import Image
from scipy import ndimage as N


def frames(src):
    q = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', src]))['streams'][0]
    w, h = q['width'], q['height']
    a, b = map(int, q['r_frame_rate'].split('/'))
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3), a / b


def cut(o):
    """colour and cover of one frame; the ground is fitted with a gentle surface"""
    c, spot, solid = o
    c = c.astype(np.float32) / 255
    h, w, _ = c.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = x / w - .5, y / h - .5
    A = np.stack([np.ones_like(x), x, y, x * x, y * y, x * y], -1)
    k = max(4, h // 60)
    e = np.zeros((h, w), bool)
    e[:k] = e[:, :k] = e[:, -k:] = True
    b = np.broadcast_to(np.median(c[e], 0), c.shape)
    for _ in range(3):
        g = np.flatnonzero(np.abs(c - b).max(-1) < .05)[::37]
        b = (A @ np.linalg.lstsq(A.reshape(-1, 6)[g], c.reshape(-1, 3)[g], rcond=None)[0]).astype(np.float32)
    # the least cover with which this pixel can be a mix of some colour and the ground
    am = np.maximum(((b - c) / b).max(-1), ((c - b) / np.maximum(1 - b, .03)).max(-1)).clip(0, 1)
    away = N.gaussian_filter(np.abs(c - b).max(-1), .6)
    am *= np.clip((away - .05) / .1, 0, 1) * ~(c >= b - .02).all(-1)  # the bright ring that packing leaves around dark edges is still ground
    top = np.maximum(c[..., 0], c[..., 2])
    open_ = np.clip(N.gaussian_filter((top < .3).astype(np.float32), 5) * 5 - .6, 0, 1)  # only among hair, and in the glass of her lantern: white gauze may be greenish too
    if spot:
        open_ = np.maximum(open_, np.hypot((x + .5 - spot[0]) / .062, (y + .5 - spot[1]) / .07) < 1)
    green = c[..., 1] - top
    bg = (away < .06) | ((away < .13) & (green > .6 * (b[..., 1] - np.maximum(b[..., 0], b[..., 2]))) & (green > .07))
    lab, n = N.label(bg)  # ground that is shut in by pale cloth is cloth
    rim = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    ids = np.arange(1, n + 1)
    s = np.hypot((x + .5 - solid[0]) / solid[2], (y + .5 - solid[1]) / solid[3]) < 1 if solid else np.zeros((h, w), bool)
    keep = np.r_[False, (N.mean(s, lab, ids) < .5) & ((N.mean(open_, lab, ids) > .3) | (N.mean(green, lab, ids) > .07))]
    keep[rim[rim > 0]] = True
    shut = bg & ~keep[lab]
    bg &= ~shut
    edge = np.clip(1 - (N.distance_transform_edt(~bg) - 1 - open_) / (1.6 + 4.4 * open_), 0, 1)  # cloth is whole right behind its outline, hair thins out slowly
    mint = np.clip((c[..., 1] - top + .015) / .05, 0, 1) * np.clip((c @ np.float32([.3, .59, .11]) - .22) / .2, 0, 1)  # ground seen between hairs and through glass
    mint = mint * open_ * ~s
    edge = edge * ~s
    k = np.clip((am - .07) / .66, 0, 1)
    a = np.where(bg, 0, 1 - np.maximum(edge, mint) * (1 - k))
    q = np.maximum(a, .05)[..., None]
    f = np.where(a[..., None] > .985, c, ((c - (1 - q) * b) / q).clip(0, 1))
    f[..., 1] = np.minimum(f[..., 1], np.maximum(f[..., 0], f[..., 2]))
    l = (f @ np.float32([.3, .59, .11]))[..., None]
    thin = (np.clip((.985 - a) / .1, 0, 1) * np.clip((.5 - l[..., 0]) / .2, 0, 1) * (f[..., 0] <= f[..., 1] + .03))[..., None]
    f = f * (1 - .8 * thin) + l * np.float32([.8, .86, 1.12]) * .8 * thin  # thin black hair keeps no green
    d, (iy, ix) = N.distance_transform_edt(~N.binary_erosion(a > .95, iterations=3), return_indices=True)  # a pale dot on the outline takes the colour just inside it
    n = f[iy, ix]
    pale = np.clip(((f - n) @ np.float32([.3, .59, .11])) / .08, 0, 1) * (d < 6) * (d > 0)
    f = f + (n - f) * pale[..., None]
    return np.concatenate([f, a[..., None]], -1)


def small(o):
    """one frame at the height wanted: colour on the left, cover on the right. Under the clear part the colour runs on, so that no edge has the wrong one"""
    im, H = o
    p = im.copy()
    p[..., :3] *= p[..., 3:]
    h, w = p.shape[:2]
    W = round(w * H / h / 2) * 2
    P = np.stack([np.asarray(Image.fromarray(p[..., z]).resize((W, H), 3)) for z in range(4)], -1).clip(0, 1)
    a = P[..., 3:]
    c = np.where(a > .02, P[..., :3] / np.maximum(a, .004), 0).clip(0, 1)
    have = np.clip((a - .02) / .3, 0, 1)
    fill = np.broadcast_to((P[..., :3].sum((0, 1)) / max(a.sum(), 1)), c.shape)
    for r in (60, 20, 6, 2):  # from far to near
        k = N.gaussian_filter(a, (r, r, 0))
        fill = fill + (N.gaussian_filter(P[..., :3], (r, r, 0)) / np.maximum(k, 1e-5) - fill) * np.clip(k * 30, 0, 1)
    c = fill + (c - fill) * have
    return (np.concatenate([c, np.repeat(a, 3, -1)], 1).clip(0, 1) * 255 + .5).astype(np.uint8)


def pack(D, fps, crf):
    """the frames as H.264, taken apart: what a decoder must know first (avcC), and one piece for every frame"""
    n, h, w, _ = D.shape
    v = 'in_range=pc:out_range=tv:out_color_matrix=bt709'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-vf', f'scale={v}:flags=accurate_rnd+full_chroma_int,format=yuv420p',
                          '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryslow', '-tune', 'animation', '-crf', str(crf), '-bf', '0', '-g', '16', '-keyint_min', '16', '-sc_threshold', '0',
                          '-x264-params', 'aud=0:repeat-headers=1:colorprim=bt709:transfer=iec61966-2-1:colormatrix=bt709:range=tv:slices=1', '-f', 'h264', '-'], input=D.tobytes(), stdout=subprocess.PIPE, check=True).stdout
    z = [m.start() for m in re.finditer(b'\0\0\1', raw)]
    nal = [raw[a + 3:b].rstrip(b'\0') for a, b in zip(z, z[1:] + [len(raw)])]
    sps, pps = (next(u for u in nal if u[0] & 31 == t) for t in (7, 8))
    head = bytes([1, *sps[1:4], 255, 225]) + struct.pack('>H', len(sps)) + sps + b'\1' + struct.pack('>H', len(pps)) + pps + bytes([253, 248, 248, 0])
    parts = [u for u in nal if u[0] & 31 in (1, 5)]
    assert len(parts) == n, (len(parts), n)
    return head, [struct.pack('>I', len(u)) + u for u in parts], [i for i, u in enumerate(parts) if u[0] & 31 == 5], 'avc1.' + sps[1:4].hex()


def follow(F, at):
    """where a small thing (her lantern) is in every frame: parts of the picture, y down"""
    s = F[:, ::4, ::4].astype(np.float32)
    n, h, w, _ = s.shape
    rx, ry, R = round(w * .055), round(h * .05), 7
    x, y = round(at[0] * w), round(at[1] * h)
    pad = lambda f: np.pad(f, ((ry + R, ry + R), (rx + R, rx + R), (0, 0)), 'edge')
    get = lambda f, x, y: f[y + R:y + R + 2 * ry + 1, x + R:x + R + 2 * rx + 1]
    first = last = get(pad(s[0]), x, y)
    out = [(x, y)]
    for f in s[1:]:
        f = pad(f)
        best = min(((((g := get(f, x + i, y + j)) - last) ** 2).mean() + .5 * ((g - first) ** 2).mean() + .6 * (i * i + j * j), i, j) for i in range(-R, R + 1) for j in range(-R, R + 1) if 0 <= x + i < w and 0 <= y + j < h)
        x, y = x + best[1], y + best[2]
        last = get(f, x, y)
        out.append((x, y))
    o = N.gaussian_filter1d(np.array(out, np.float32), 1, axis=0) / (w, h)
    return [[round(float(a), 4), round(float(b), 4)] for a, b in o]


if __name__ == '__main__':
    src, out, *r = sys.argv[1:]
    raw = r.pop()[4:] if r[-1].startswith('raw:') else None  # raw:file = the frames before packing too, to compare with
    crf = float(r.pop()[4:]) if r[-1].startswith('crf:') else 25
    solid = [float(v) for v in r.pop()[6:].split(',')] if r and r[-1].startswith('solid:') else None
    lamp = [float(v) for v in r.pop().split(',')] if r and ',' in r[-1] else None
    r = [float(v) for v in r] + [0, 99, 0, 0][len(r):]
    F, fps = frames(src)
    F = F[round(r[0] * fps):round(r[1] * fps)]
    H = int(r[2]) or F.shape[1]
    B = 0
    if r[3]:
        s = F[:, ::8, ::8].astype(np.float32).mean(-1)
        want, B = round(r[3] * fps), 6
        best = min((((s[a:a + B] - s[z:z + B]) ** 2).mean(), a, z) for a in range(0, len(s) - want - B) for z in range(a + round(want * .85), min(len(s) - B, a + round(want * 1.2)) + 1))
        print('loop', best[1], best[2], 'unlike', round(float(best[0]), 1))
        F = F[best[1]:best[2] + B]
    spots = follow(F, lamp)[B:] if lamp else None
    with ProcessPoolExecutor(6) as pool:
        C = list(pool.map(cut, zip(F, follow(F, lamp) if lamp else [None] * len(F), [solid] * len(F))))
        if B:
            for i in range(B):  # the first frames grow out of those that would have followed the last
                k = (i + 1) / (B + 1)
                p, q = C[i], C[len(C) - B + i]
                a = p[..., 3:] * k + q[..., 3:] * (1 - k)
                C[i] = np.concatenate([(p[..., :3] * p[..., 3:] * k + q[..., :3] * q[..., 3:] * (1 - k)) / np.maximum(a, .004), a], -1)
            C = C[:-B]
        D = np.stack(list(pool.map(small, [(c, H) for c in C])))
    first, parts, keys, codec = pack(D, fps, crf)
    head = json.dumps(dict(fps=fps, w=D.shape[2] // 2, h=D.shape[1], codec=codec, first=base64.b64encode(first).decode(), keys=keys, size=[len(d) for d in parts], **({'lamp': spots} if lamp else {}))).encode()
    open(out, 'wb').write(struct.pack('<I', len(head)) + head + b''.join(parts))
    print(out, len(parts), 'frames', fps, 'fps', D.shape[2] // 2, 'x', D.shape[1], round(sum(map(len, parts)) / 1e6, 2), 'MB')
    if raw:
        np.save(raw, D)
