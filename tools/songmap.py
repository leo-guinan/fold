#!/usr/bin/env python3
"""Song map: read an audio file and write the plain-data map fold's music module reads (src/music.ts SongMap).

    python3 tools/songmap.py song.wav --out song.map.json [--stems dir] [--sections dawn:2,signal:4,...] [--fps 30]

What it finds, from the audio alone (numpy + ffmpeg; no network, no models):
  - tempo, by autocorrelating a spectral-flux onset envelope (60–180 BPM, with a mild prior near 110)
  - beats, by fitting the constant-tempo grid's phase, then nudging each beat to the strongest onset within 35 ms
  - the downbeat, as the beat phase (of 4) with the most low-frequency attack (kicks land on 1)
  - sections: from --sections (names and bar counts, the board's vocabulary) when given; otherwise one
    section per run of bars with similar loudness (a suggestion, marked `guessed`)
  - signals: loudness per stem (from --stems) or per band (low / mid / high) plus `all`, 0..1 at `fps`
  - onsets per signal channel (peaks of its rise), for things that should happen *on* a hit

It never guesses words or vocals; those keys are left out unless supplied. Every map records how it was made."""
import argparse, json, os, subprocess, sys, time
import numpy as np

SR = 22050; HOP = 256; NFFT = 1024


def decode(path, sr=SR):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype='<f4').astype(np.float64)


def stft_mag(x):
    win = np.hanning(NFFT)
    n = 1 + max(0, (len(x) - NFFT) // HOP)
    idx = np.arange(NFFT)[None, :] + HOP * np.arange(n)[:, None]
    return np.abs(np.fft.rfft(x[idx] * win, axis=1))


def flux(S, lo=0, hi=None):
    L = np.log1p(100 * S[:, lo:hi])
    d = np.maximum(0, np.diff(L, axis=0, prepend=L[:1])).sum(axis=1)
    d -= np.convolve(d, np.ones(16) / 16, mode='same')  # remove slow trend
    return np.maximum(0, d)


def tempo_of(o, fr):
    o = o - o.mean(); ac = np.correlate(o, o, mode='full')[len(o) - 1:]
    lags = np.arange(len(ac)); bpm = 60 * fr / np.maximum(lags, 1)
    ok = (bpm >= 60) & (bpm <= 180)
    prior = np.exp(-0.5 * (np.log2(bpm / 110) / 0.9) ** 2)
    score = np.where(ok, ac * prior, -np.inf)
    k = int(np.argmax(score))
    # parabolic refinement of the peak lag
    if 1 <= k < len(ac) - 1:
        a, b, c = ac[k - 1], ac[k], ac[k + 1]; den = a - 2 * b + c
        k = k + (0.5 * (a - c) / den if den else 0)
    return 60 * fr / k


def fit_grid(o, fr, bpm):
    """Best phase for a constant grid, then refine period and phase by least squares on nudged beats."""
    period = 60 / bpm * fr; n = len(o); best = (-1, 0)
    for ph in np.linspace(0, period, 200, endpoint=False):
        idx = np.round(np.arange(ph, n, period)).astype(int); idx = idx[idx < n]
        s = o[idx].sum()
        if s > best[0]: best = (s, ph)
    ph = best[1]
    grid = np.arange(ph, n, period)
    w = int(round(0.035 * fr)); nudged = []
    for g in grid:
        i0, i1 = max(0, int(g) - w), min(n, int(g) + w + 1)
        j = i0 + int(np.argmax(o[i0:i1])) if i1 > i0 else int(g)
        nudged.append(j if o[j] > 0.15 * o.max() else g)
    nudged = np.array(nudged, dtype=float)
    A = np.vstack([np.arange(len(nudged)), np.ones(len(nudged))]).T
    (per2, ph2), *_ = np.linalg.lstsq(A, nudged, rcond=None)
    return ph2 / fr, per2 / fr, nudged / fr


def rms_track(x, sr, fps):
    hop = sr / fps; n = int(len(x) / hop) + 1; out = np.zeros(n)
    for i in range(n):
        a = int(i * hop); b = int(min(len(x), a + 2 * hop))
        if b > a: out[i] = np.sqrt(np.mean(x[a:b] ** 2))
    return out


def norm(v):
    ref = np.percentile(v, 95) or (v.max() or 1)
    return np.clip(v / ref, 0, 1)


def onsets_of(sig, fps, thresh=0.25):
    d = np.diff(sig, prepend=sig[:1]); out = []
    for i in range(1, len(d) - 1):
        if d[i] > thresh * (d.max() or 1) and d[i] >= d[i - 1] and d[i] >= d[i + 1]:
            if not out or i / fps - out[-1] > 0.08: out.append(round(i / fps, 4))
    return out


def refine_beats(beats, o_low, fr, shift, period, reach=0.11, smooth=9):
    """A real recording drifts (Experiment 5: SYSTEMATIC CINEMATIC is off a constant grid by up to ±60 ms per 30 s).
    For each grid beat, take the strongest low-band attack within ±reach s; keep offsets only where the attack is
    clear (above the median), then smooth them with a running median over `smooth` beats so single misses can't
    move a beat. Beats stay strictly increasing. Returns the new beats and a report."""
    B = np.array(beats); off = np.full(len(B), np.nan); n = len(o_low)
    strength = np.zeros(len(B))
    for k, b in enumerate(B):
        i0, i1 = int((b - shift - reach) * fr), int((b - shift + reach) * fr) + 1
        i0, i1 = max(i0, 0), min(i1, n)
        if i1 - i0 < 3: continue
        j = i0 + int(np.argmax(o_low[i0:i1])); off[k] = (j / fr + shift) - b; strength[k] = o_low[j]
    good = strength > np.median(strength[strength > 0]) if (strength > 0).any() else strength > 0
    raw = np.where(good, off, np.nan); sm = np.zeros(len(B)); h = smooth // 2
    for k in range(len(B)):
        w = raw[max(0, k - h):k + h + 1]; w = w[~np.isnan(w)]
        sm[k] = float(np.median(w)) if len(w) else (sm[k - 1] if k else 0.0)
    nb = B + sm
    for k in range(1, len(nb)): nb[k] = max(nb[k], nb[k - 1] + 0.5 * period)
    return [round(float(b), 4) for b in nb], {'method': f'low-band attack within ±{reach}s, running median over {smooth} beats',
            'max_shift_ms': round(float(np.abs(sm).max()) * 1000, 1), 'mean_abs_shift_ms': round(float(np.abs(sm).mean()) * 1000, 1)}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('audio'); ap.add_argument('--out', required=True)
    ap.add_argument('--stems'); ap.add_argument('--sections'); ap.add_argument('--fps', type=int, default=30)
    ap.add_argument('--bpb', type=int, default=4)
    ap.add_argument('--refine', action='store_true', help='follow a drifting tempo: move each grid beat to the low-band attack near it (smoothed)')
    a = ap.parse_args(); t0 = time.time()
    x = decode(a.audio); dur = len(x) / SR
    S = stft_mag(x); fr = SR / HOP
    o = flux(S); o_low = flux(S, 0, int(150 / (SR / NFFT)) + 1)
    bpm = tempo_of(o, fr)
    ph, period, nudged = fit_grid(o, fr, bpm)
    bpm = 60 / period
    # flux frame i compares windows starting at (i-1)·HOP and i·HOP: an attack shows up once it is inside the
    # newer window's louder half, i.e. about NFFT/2 after the frame's start. Report times at that point.
    shift = (NFFT / 2) / SR
    first = ph + shift
    # the grid is constant: carry it back to the first audible sound (quiet intros have few onsets)
    level = rms_track(x, SR, 100); loud = np.nonzero(level > 0.02 * level.max())[0]
    start_music = (loud[0] / 100) if len(loud) else 0; end_music = (loud[-1] / 100) if len(loud) else dur
    while first - period > start_music - 0.035: first -= period
    beats = [round(first + i * period, 4) for i in range(int((dur - first) / period) + 1)]
    beats = [b for b in beats if b <= end_music]
    refined = None
    if a.refine: beats, refined = refine_beats(beats, o_low, fr, shift, period)
    # downbeat: the beat phase (of bpb) where bars announce themselves. Two cues, each z-scored over phases:
    # low-band attack (kicks land on 1) and harmonic change (chords and bass notes change at the bar line).
    freqs = np.fft.rfftfreq(NFFT, 1 / SR); mid = (freqs >= 80) & (freqs < 2000)
    def spec_at(t0, t1):
        a, b = int(max(0, t0 - shift) * fr), int(max(0, t1 - shift) * fr)
        if b <= a or a >= len(S): return None
        v = S[a:b][:, mid].mean(axis=0); return v / (np.linalg.norm(v) or 1)
    def novelty(t):
        u, v = spec_at(t - 0.6 * period, t - 0.05), spec_at(t + 0.05, t + 0.6 * period)
        return 0.0 if u is None or v is None else float(1 - u @ v)
    def z(v): v = np.array(v); return (v - v.mean()) / (v.std() or 1)
    low, nov = [], []
    for p in range(a.bpb):
        idx = [int(round((b - shift) * fr)) for b in beats[p::a.bpb] if 0 <= int(round((b - shift) * fr)) < len(o_low)]
        low.append(float(np.mean(o_low[idx])) if idx else 0)
        nov.append(float(np.mean([novelty(b) for b in beats[p::a.bpb]])))
    score = z(low) + z(nov)
    d_idx = int(np.argmax(score))
    first_down = beats[d_idx]
    n_bars = (len(beats) - d_idx) // a.bpb

    # sections
    sections = []; guessed = False
    if a.sections:
        bar = 1
        for item in a.sections.split(','):
            name, nb = item.split(':'); nb = int(nb)
            st = first_down + (bar - 1) * a.bpb * period
            sections.append({'name': name, 'bar': bar, 'bars': nb, 'start': round(st, 4), 'end': round(st + nb * a.bpb * period, 4)}); bar += nb
    else:
        guessed = True; rms_bars = []
        for i in range(n_bars):
            s0, s1 = first_down + i * a.bpb * period, first_down + (i + 1) * a.bpb * period
            seg = x[int(s0 * SR):int(s1 * SR)]; rms_bars.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0)
        start = 0
        for i in range(1, n_bars + 1):
            if i == n_bars or abs(np.log((rms_bars[i] + 1e-6) / (rms_bars[i - 1] + 1e-6))) > 0.35:
                st = first_down + start * a.bpb * period
                sections.append({'name': f'S{len(sections) + 1}', 'bar': start + 1, 'bars': i - start, 'start': round(st, 4), 'end': round(st + (i - start) * a.bpb * period, 4)}); start = i

    # signals
    signals, onsets = {}, {}
    if a.stems and os.path.isdir(a.stems):
        for f in sorted(os.listdir(a.stems)):
            if f.endswith('.wav'):
                y = decode(os.path.join(a.stems, f)); k = f[:-4]
                signals[k] = norm(rms_track(y, SR, a.fps)); onsets[k] = onsets_of(signals[k], a.fps)
    else:
        freqs = np.fft.rfftfreq(NFFT, 1 / SR)
        for k, (lo, hi) in {'low': (0, 150), 'mid': (150, 2000), 'high': (2000, SR / 2)}.items():
            band = S[:, (freqs >= lo) & (freqs < hi)].sum(axis=1)
            tt = np.arange(len(band)) / fr; grid = np.arange(0, dur, 1 / a.fps)
            signals[k] = norm(np.interp(grid, tt, band)); onsets[k] = onsets_of(signals[k], a.fps)
    signals['all'] = norm(rms_track(x, SR, a.fps))
    fps = a.fps
    out = {
        'duration': round(dur, 4), 'fps': fps,
        'tempo': {'bpm': round(bpm, 3), 'beat': round(period, 6), 'beats_per_bar': a.bpb, 'first_downbeat': round(first_down, 4), 'downbeat_index': d_idx},
        'beats': beats, 'sections': sections,
        'signals': {k: [round(float(v), 3) for v in s] for k, s in signals.items()},
        'onsets': onsets,
        'made': {'tool': 'tools/songmap.py', 'from': os.path.basename(a.audio), 'stems': bool(a.stems), 'sections_guessed': guessed, 'refined': refined,
                 'seconds': round(time.time() - t0, 2)},
    }
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w') as f: json.dump(out, f, separators=(',', ':'))
    print(f"{os.path.basename(a.audio)}: {bpm:.2f} BPM, {len(beats)} beats, downbeat {first_down:.3f}s, {len(sections)} sections, {out['made']['seconds']}s")


if __name__ == '__main__':
    main()
