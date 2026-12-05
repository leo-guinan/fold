#!/usr/bin/env python3
"""Deterministic observer (Experiment 4): answers what the film *stages*, from spec, log, motion analysis and
pixels. It never claims what a viewer perceives; where a question is about perception it reports the staged fact
and abstains on perception. Cost: CPU milliseconds, no model.

    python3 det.py            # answers every benchmark case it can -> runs/DET.json
"""
import json, os, sys, time
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'exp3')); sys.path.insert(0, HERE)
from motion import analyse, track, unit, ang
import bench

FPS = 24
spec = lambda p: json.load(open(os.path.join(ROOT, 'out', p, 'spec.json')))
CANT = bench.CANT


def ch(S, kind, name, key, n=None):
    obj = S['lights' if kind == 'light' else 'nodes'].get(name)
    if not obj or key not in obj['ch']: return None
    return track(obj['ch'][key], S['frames'])


def causal(p, t0, t1):
    """Who or what is staged as the cause of the radio lighting in [t0, t1]."""
    S = spec(p); g = ch(S, 'node', 'radio', 'ch.glow')[:, 0]; f0, f1 = round(t0 * FPS), round(t1 * FPS)
    on = next((f for f in range(f0, f1) if g[f] > 0.05 and g[max(f - 1, 0)] <= 0.05), None)
    if on is None: return {'answer': CANT, 'why': 'no glow onset in window'}
    reach = ch(S, 'node', 'leonardo', 'ch.reach'); pos = ch(S, 'node', 'leonardo', 'pos'); rp = ch(S, 'node', 'radio', 'pos')
    near = np.linalg.norm(pos[on, :2] - rp[on, :2]) < 1.0
    reached = reach is not None and reach[max(on - 36, 0):on + 1, 0].max() > 0.5
    beam = ch(S, 'light', 'sunbeam', 'energy')
    beam_on = beam is not None and beam[on, 0] > 50
    if near and reached: a = 'the figure touches or operates it'
    elif beam_on: a = 'light falling on it from outside'
    else: a = 'nothing visible: it lights up by itself'
    return {'answer': a, 'why': f'glow onset {on / FPS:.2f}s; figure {"near" if near else "far"} ({np.linalg.norm(pos[on, :2] - rp[on, :2]):.2f} m), reach {"yes" if reached else "no"}, sunbeam {"on" if beam_on else "off"}'}


def beam(p, t0, t1):
    S = spec(p); b = ch(S, 'light', 'sunbeam', 'energy')
    on = b is not None and b[round(t0 * FPS):round(t1 * FPS), 0].max() > 50
    return {'answer': 'yes, light from outside (a window or the sun)' if on else "no separate patch: what's there is the radio's own glow or ordinary room light", 'why': f'sunbeam energy max {0 if b is None else b[round(t0 * FPS):round(t1 * FPS), 0].max():.0f}'}


def candle(p, t0, t1):
    S = spec(p); f = ch(S, 'node', 'writing-desk', 'ch.flame')[:, 0]; a, b = f[round(t0 * FPS)], f[round(t1 * FPS)]
    return {'answer': 'it goes out' if a > 0.5 and b < 0.1 else 'it is lit' if a < 0.1 and b > 0.5 else 'nothing changes', 'why': f'flame {a:.2f} -> {b:.2f}'}


def arms(p, t0, t1):
    S = spec(p); r = ch(S, 'node', 'leonardo', 'ch.reach')[round(t0 * FPS):round(t1 * FPS), 0]
    return {'answer': 'raising them (e.g. in celebration)' if r.max() >= 0.95 else 'resting, arms at his sides' if r.max() < 0.2 else CANT,
            'why': f'reach max {r.max():.2f} (staged; legibility not measured)'}


def shot_of(S, t):
    cuts = [0] + S['cuts'] + [S['frames'] / FPS]
    return next(i + 1 for i in range(len(cuts) - 1) if cuts[i] <= t < cuts[i + 1])


def dwell(p, t0, t1, labels):
    S = spec(p); M = analyse(S); s = M['shots'][shot_of(S, (t0 + t1) / 2) - 1]
    return {'answer': labels[0] if s['dwell_s'] >= 1.5 else labels[1], 'why': f"L0 dwell {s['dwell_s']} s ({s['kind']})"}


def judder(p, frames):
    S = spec(p); P = track(S['camera']['pos'], S['frames']); T = track(S['camera']['target'], S['frames']); L = track(S['camera']['lens'], S['frames'])[:, 0]
    d = unit(T - P); sp = ang(d[frames[1]:frames[-1] + 1], d[frames[0]:frames[-1]]) * FPS; hf = np.degrees(2 * np.arctan(18 / L[frames[0]]))
    mv = np.linalg.norm(np.diff(P[frames[0]:frames[-1] + 1], axis=0), axis=1)
    if sp.max() < 0.05 and mv.max() < 1e-4: a = 'the camera does not move'
    else: a = 'large jumps that would look jerky' if sp.max() > hf / 3 else 'small and even'
    return {'answer': a, 'why': f'max pan {sp.max():.1f} deg/s vs hfov/3 = {hf / 3:.1f}'}


def aliasing(p, frames):
    S = spec(p); v = ch(S, 'node', 'ornithopter', 'ch.flap')[:, 0]; pose = np.sin(2 * np.pi * v[frames])
    return {'answer': 'yes, the wings change position' if np.std(pose) > 0.2 else 'no, the wings look the same in every frame',
            'why': f'sampled wing-pose spread {np.std(pose):.3f} (true motion present: {np.std(np.sin(2 * np.pi * v[frames[0]:frames[-1]])):.2f})',
            'staged_motion': bool(np.std(np.sin(2 * np.pi * v[frames[0]:frames[-1]])) > 0.2)}


def music(cond):
    T = json.load(open(os.path.join(HERE, '..', 'runs', 'technical-OR-glimpse-OR-tb-glimpse-OR-tk-glimpse-FL-cA-FL-cC.json')))
    m = next(r for r in T['conditions'] if r['condition'] == cond)['checks'][4]
    return {'answer': 'yes, on time' if m['pass'] else 'no, it is late or does not respond', 'why': f"measured {m['measured']['sound_advanced_ms']} ms, {m['measured']['bt1359']}"}


def null(cid):
    a = np.asarray(Image.open(f'{bench.OUT}/{cid}_X.png')); b = np.asarray(Image.open(f'{bench.OUT}/{cid}_Y.png'))
    same = a.shape == b.shape and np.abs(a.astype(int) - b.astype(int)).max() == 0
    return {'answer': 'they are identical' if same else 'they differ', 'why': 'pixel equality'}


def run():
    C = {c['id']: c for c in bench.CASES}; R = {}; t = time.time()
    R['ca-B'] = causal('first-light-dc', 7.6, 9.4); R['ca-C'] = causal('first-light-cc', 7.6, 9.4)
    R['ca-A'] = causal('first-light-ca', 7.6, 9.4); R['ca-0'] = causal('first-light', 5.0, 6.6)
    for k, p in (('ls-C', 'first-light-cc'), ('ls-A', 'first-light-ca'), ('ls-B', 'first-light-dc')): R[k] = beam(p, 7.0, 8.55)
    R['act-arms0'] = arms('first-light', 15.4, 17.9); R['act-armsB'] = arms('first-light-dc', 18.0, 20.9); R['act-candle'] = candle('first-light-dc', 3.4, 5.3)
    R['dw-dc5'] = dwell('first-light-dc', 10.5, 12.95, ['the abacus/counting board, shown long enough to read', 'the abacus/counting board, but too briefly to read'])
    R['dw-hold'] = dwell('first-light-dc', 8.0, 10.4, ['the radio, shown long enough to read', 'the radio, but too briefly to read'])
    R['jd-dc5'] = judder('first-light-dc', list(range(270, 282))); R['jd-tk1'] = judder('the-ornithopter-tk', list(range(40, 52)))
    R['al-05'] = aliasing('the-ornithopter', [round((18.5 + 0.5 * i) * FPS) for i in range(8)]); R['al-11'] = aliasing('the-ornithopter', [444 + 11 * i for i in range(8)])
    R['mu-0'] = music('FL-lowpoly'); R['mu-tk'] = music('OR-tk-glimpse')
    R['nu-dc'] = null('nu-dc'); R['nu-or'] = null('nu-or')
    for k in ('nr-why', 'pr-dc', 'pr-or'): R[k] = {'answer': None, 'why': 'not a staging question: needs an observer'}
    out = {'observer': 'DET', 'seconds': round(time.time() - t, 2), 'tokens': 0, 'answers': R}
    os.makedirs(os.path.join(HERE, 'runs'), exist_ok=True); json.dump(out, open(os.path.join(HERE, 'runs', 'DET.json'), 'w'), indent=1)
    for k, v in R.items(): print(f"{k:11s} {str(v['answer'])[:45]:45s} | {v['why']}")
    print('seconds', out['seconds'])


if __name__ == '__main__':
    run()
