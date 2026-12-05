#!/usr/bin/env python3
"""Measure a song map's beats against the recording's low-band attacks, per 30 s window (median offset, IQR).
    python3 beatcheck.py song.mp3 song.map.json"""
import json, subprocess, sys
import numpy as np
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', '11025', '-f', 'f32le', '-'], capture_output=True).stdout
x = np.frombuffer(raw, np.float32); sr = 11025; win, H = 1024, 55
X = np.lib.stride_tricks.sliding_window_view(x, win)[::H]
S = np.abs(np.fft.rfft(X * np.hanning(win), axis=1)); low = S[:, :int(150 / (sr / win))].sum(1)
flux = np.maximum(np.diff(np.log1p(low), prepend=0), 0); t = np.arange(len(flux)) * H / sr + win / 2 / sr
B = np.array(json.load(open(sys.argv[2]))['beats']); off = []
for b in B:
    m = (t > b - 0.12) & (t < b + 0.12)
    if m.sum(): i = np.argmax(flux[m]); off.append((b, t[m][i] - b, flux[m][i]))
off = np.array(off); s = off[off[:, 2] > np.percentile(off[:, 2], 40)]; out = []
for a in range(0, 220, 30):
    w = s[(s[:, 0] >= a) & (s[:, 0] < a + 30)]
    if len(w): out.append((a, len(w), np.median(w[:, 1]) * 1000, np.percentile(w[:, 1], 25) * 1000, np.percentile(w[:, 1], 75) * 1000))
for a, n, m, q1, q3 in out: print(f'{a:3d}-{a + 30:3d}s n={n:3d} median {m:6.1f} ms  IQR {q1:6.1f}..{q3:6.1f}')
print('worst window |median|:', round(max(abs(o[2]) for o in out), 1), 'ms')
