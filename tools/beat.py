#!/usr/bin/env python3
"""Listens to every recording in assets/music and says which key it is in, how fast it goes and where its first beat falls:
the numbers a cue needs (key, bpm, beat) so that the effects are played in tune and in time with it. Needs numpy and ffmpeg.
   python3 tools/beat.py four=144 cook=150     name=the speed its score asks for (tools/music.py); without it the guess may be half or three quarters of the truth"""
import os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np

DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/music')
NOTES = 'C C# D Eb E F F# G Ab A Bb B'.split()
MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
SR = 22050


def key(a):
    w, h = 8192, 2048
    win = np.hanning(w)
    mag = np.array([np.abs(np.fft.rfft(a[i:i + w] * win)) for i in range(0, len(a) - w, h)])
    f = np.fft.rfftfreq(w, 1 / SR)
    ok = (f > 80) & (f < 2000)
    mag, m = mag[:, ok], 69 + 12 * np.log2(f[ok] / 440)
    peak = (mag[:, 1:-1] > mag[:, :-2]) & (mag[:, 1:-1] > mag[:, 2:])
    chroma = np.bincount(np.round(m[1:-1]).astype(int) % 12, weights=np.where(peak, mag[:, 1:-1], 0).sum(0), minlength=12)
    fits = [(np.corrcoef(chroma, np.roll(q, k))[0, 1], NOTES[k] + s) for k in range(12) for q, s in ((MAJOR, ''), (MINOR, 'm'))]
    return ', '.join(f'{n} {v:.2f}' for v, n in sorted(fits, reverse=True)[:3])


def beat(a, asked):
    w, h = 1024, 128
    win = np.hanning(w)
    e = np.array([np.log1p(50 * np.abs(np.fft.rfft(a[i:i + w] * win))) for i in range(0, len(a) - w, h)])
    on = np.maximum(e[2:] - e[:-2], 0).sum(1)
    on = np.maximum(on - np.convolve(on, np.ones(200) / 200, 'same'), 0)
    t = (np.arange(len(on)) + 1) * h / SR + w / 2 / SR
    pull = lambda b: (on * np.exp(2j * np.pi * t * b / 60)).sum() / on.sum()
    speeds = np.arange(asked * 0.99, asked * 1.01, 0.05) if asked else np.arange(60, 180, 0.05)
    rough = max(speeds, key=lambda b: abs(pull(b)))
    bpm = max(np.arange(rough - 0.1, rough + 0.1, 0.01), key=lambda b: abs(pull(b)))
    z = pull(bpm)
    return f'bpm {bpm:.2f}, beat {np.angle(z) / (2 * np.pi) * 60 / bpm % (60 / bpm):.3f} (how sure: {abs(z):.2f})'


def listen(job):
    n, _, asked = job.partition('=')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{DIR}/{n}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    a = np.frombuffer(raw, np.float32)
    return f'{n:8}{beat(a, float(asked or 0))} | key: {key(a)}'


if __name__ == '__main__':
    names = sys.argv[1:] or sorted(f[:-4] for f in os.listdir(DIR) if f.endswith('.mp3'))
    with ProcessPoolExecutor(8) as p:
        print('\n'.join(p.map(listen, names)))
