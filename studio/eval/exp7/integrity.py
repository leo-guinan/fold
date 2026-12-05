#!/usr/bin/env python3
"""Benchmark integrity (Experiment 7, part 7). Reference labels for causal-staging cases are NOT taken from the check
under test. Each case carries three labels:
  intended   what the author meant to stage (written with the case)
  actual     what the geometry and state transitions actually stage, from an INDEPENDENT verifier (different hand
             model and target model from checks6/7: anchor points from the asset files, not surfaces) plus a top-down
             plot the director inspects; disagreements are resolved by the plot and recorded, never by the check
  perceptual what a viewer is expected to read (not scored here: the check measures staging, not legibility)
The checks are run only after the labels are frozen (labels.json hash goes into prereg.json).

    python3 integrity.py verify            # labels + plots for exp6 dev/held-out and exp7 dev/held-out; no check runs
    python3 integrity.py dev               # checks7 on Exp7 development cases (threshold work happens here)
    python3 integrity.py heldout           # checks7 on Exp7 held-out cases, once
    python3 integrity.py rescore-exp6      # post-hoc: Exp6 held-out against verified labels (reported separately)
"""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'exp3')); sys.path.insert(0, os.path.join(HERE, '..', 'exp6'))
from motion import track
from devcases import spec, K, C, CASES as DEV6
import heldout as H6
FPS = 24


def A(asset): return json.load(open(os.path.join(STUDIO, 'assets', asset + '.json')))


def rot2(v, deg):
    a = math.radians(deg); return np.array([v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a)])


TARGET = {('radio', 'glow'): ('prop/radio', 'dial'), ('ledger', 'tally'): ('prop/ledger-station', 'abacus'),
          ('bench', 'spin'): ('prop/invention-bench', 'gears'), ('writing-desk', 'flame'): ('prop/writing-desk', 'candle')}


def target_point(S, obj, ch, f, n):
    if obj == 'room' and ch == 'door':   # the door's handle side: hinge at (W/2+0.05, dy+dw/2), free edge dw away, 1.0 m up
        P = A('set/workshop-room')['params']; W = P.get('w', 10); dy, dw = 0.6, 1.1
        d = track(S['nodes']['room']['ch']['ch.door'], n)[f, 0]; a = -1.75 * d
        hinge = np.array([W / 2 + 0.05, dy + dw / 2]); edge = hinge + rot2([0, -(dw - 0.1)], math.degrees(a))
        return np.array([*edge, 1.0])
    asset, anchor = TARGET[(obj, ch)]; off = A(asset)['anchors'][anchor]
    pos = track(S['nodes'][obj]['ch']['pos'], n)[f]; th = track(S['nodes'][obj]['ch']['rot'], n)[f, 2]
    return np.array([*(pos[:2] + rot2(off, th)), off[2]])


def verify(S, agent, obj, ch):
    """independent: hand = body + facing * (0.05 + 0.3 * reach) from the maquette's 'hands' anchor; touching = hand
    within 0.6 m of the target anchor while facing it within 70 deg and reach >= 0.5, in the 1.5 s before a rise"""
    n = S['frames']; v = track(S['nodes'][obj]['ch'][f'ch.{ch}'], n)[:, 0]
    rises = [f for f in range(1, n) if v[f] > v[f - 1] + 1e-6 and (f == 1 or v[f - 1] <= v[f - 2] + 1e-6)]
    hz = A('char/maquette-leonardo')['anchors']['hands'][2]
    P = track(S['nodes'][agent]['ch']['pos'], n); TH = track(S['nodes'][agent]['ch']['rot'], n)[:, 2]; RE = track(S['nodes'][agent]['ch']['ch.reach'], n)[:, 0]
    out = []
    for f0 in rises:
        best = None
        for f in range(max(0, f0 - 36), f0 + 1):
            fw = rot2([0, -1], TH[f]); hand = np.array([*(P[f][:2] + fw * (0.05 + 0.3 * RE[f])), hz]); tp = target_point(S, obj, ch, f0, n)
            d = float(np.linalg.norm(hand - tp)); to = tp[:2] - P[f][:2]; ang = math.degrees(math.acos(np.clip(to @ fw / (np.linalg.norm(to) + 1e-9), -1, 1)))
            c = {'frame': f, 'reach': round(float(RE[f]), 2), 'hand_to_target_m': round(d, 2), 'facing_deg': round(ang, 1), 'touch': bool(RE[f] >= 0.5 and d <= 0.6 and ang <= 70)}
            if c['touch']: best = c; break
            if best is None or d < best['hand_to_target_m']: best = c
        out.append({'t': round(f0 / FPS, 2), 'rise': round(float(v[-1] - v[f0 - 1]), 3), **best})
    return out


def plot(S, agent, obj, ch, path, title):
    from PIL import Image, ImageDraw
    n = S['frames']; sc = 60; im = Image.new('RGB', (12 * sc, 9 * sc), (250, 248, 240)); d = ImageDraw.Draw(im)
    X = lambda p: (int((p[0] + 6) * sc), int((4.5 - p[1]) * sc))
    d.rectangle([X([-5, 3.5]), X([5, -3.5])], outline=(120, 100, 80))
    for k, nd in S['nodes'].items():
        if 'size' in A(nd['asset']) and nd['asset'].startswith('prop/'):
            p = track(nd['ch']['pos'], n)[0]; th = track(nd['ch']['rot'], n)[0, 2]; w, dp = A(nd['asset'])['size'][:2]
            cs = [p[:2] + rot2(c, th) for c in ([-w / 2, -dp / 2], [w / 2, -dp / 2], [w / 2, dp / 2], [-w / 2, dp / 2])]
            d.polygon([X(c) for c in cs], outline=(90, 90, 90)); d.text(X(p[:2]), k, fill=(90, 90, 90))
    rs = verify(S, agent, obj, ch); f = rs[0]['frame'] if rs else 0; f0 = int(rs[0]['t'] * FPS) if rs else 0
    tp = target_point(S, obj, ch, f0, n); P = track(S['nodes'][agent]['ch']['pos'], n)[f]; th = track(S['nodes'][agent]['ch']['rot'], n)[f, 2]
    fw = rot2([0, -1], th); re = track(S['nodes'][agent]['ch']['ch.reach'], n)[f, 0]; hand = P[:2] + fw * (0.05 + 0.3 * re)
    d.ellipse([X(P[:2])[0] - 8, X(P[:2])[1] - 8, X(P[:2])[0] + 8, X(P[:2])[1] + 8], outline=(200, 30, 30), width=3)
    d.line([X(P[:2]), X(P[:2] + fw * 0.8)], fill=(200, 30, 30), width=3); d.ellipse([X(hand)[0] - 4, X(hand)[1] - 4, X(hand)[0] + 4, X(hand)[1] + 4], fill=(200, 30, 30))
    d.ellipse([X(tp)[0] - 6, X(tp)[1] - 6, X(tp)[0] + 6, X(tp)[1] + 6], fill=(20, 140, 200))
    if obj == 'room': hinge = np.array([5.05, 1.15]); d.line([X(hinge), X(tp)], fill=(20, 140, 200), width=4)
    d.text((10, 10), f'{title}   agent red (arrow = facing, dot = hand at frame {f}), target blue', fill=(0, 0, 0)); im.save(path)
    return rs


def ex(extra): return {k: v for k, v in extra.items() if not k.startswith(('ledger.', 'writing-desk.'))}


def build(pos, rot, reach, extra):
    S = spec(pos, rot, reach, ex(extra))
    S['nodes']['ledger'] = {'asset': 'prop/ledger-station', 'ch': {'pos': C(3.1, 2.1, 0), 'rot': C(0, 0, -20), 'ch.tally': extra.get('ledger.ch.tally', C(0.1))}}
    S['nodes']['writing-desk'] = {'asset': 'prop/writing-desk', 'ch': {'pos': C(-1.5, 1.2, 0), 'rot': C(0, 0, 6), 'ch.flame': extra.get('writing-desk.ch.flame', C(1))}}
    return S


STEP_UP = K((0, 0.10), (40, 0.10), (46, 0.15), (95, 0.15))       # one bead: +0.05
# Exp7 development cases (for the transition-threshold change only)
DEV7 = [
    ('d7-bead+reach', 'agent', 'at the abacus, facing it, reaching as one bead moves (+0.05)', (C(3.3, 1.2, 0), C(0, 0, 160), K((0, 0), (30, 0), (38, 0.8), (95, 0.8)), {'ledger.ch.tally': STEP_UP}), 'leonardo:ledger:tally'),
    ('d7-bead-alone', 'none', 'one bead moves while he stands at the desk', (C(-1.5, 0.4, 0), C(0, 0, 180), C(0), {'ledger.ch.tally': STEP_UP}), 'leonardo:ledger:tally'),
    ('d7-nudge+reach', 'agent', 'at the radio, reaching, the glow rises a little (+0.03)', (C(-0.2, 2.05, 0), C(0, 0, 146), K((0, 0), (40, 0), (47, 0.9), (95, 0.9)), {'radio.ch.glow': K((0, 0.5), (48, 0.5), (54, 0.53), (95, 0.53))}), 'leonardo:radio:glow'),
    ('d7-flicker', 'none', 'the radio glow wobbles by 0.01 (noise) while he reaches at it', (C(-0.2, 2.05, 0), C(0, 0, 146), K((0, 0), (40, 0), (47, 0.9), (95, 0.9)), {'radio.ch.glow': K((0, 0.5), (48, 0.5), (52, 0.51), (56, 0.5), (95, 0.5))}), 'leonardo:radio:glow'),
]
# Exp7 held-out cases: new objects/approaches; labels verified before any check runs
HELD7 = [
    ('h7-candle+reach', 'agent', 'he lights the desk candle: at the desk, facing the candle side, reaching', (C(-2.0, 0.6, 0), C(0, 0, 160), K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'writing-desk.ch.flame': K((0, 0), (44, 0), (50, 1), (95, 1))}), 'leonardo:writing-desk:flame'),
    ('h7-candle-self', 'none', 'the candle lights while he stands across the room', (C(2.0, -0.3, 0), C(0, 0, 41), C(0), {'writing-desk.ch.flame': K((0, 0), (44, 0), (50, 1), (95, 1))}), 'leonardo:writing-desk:flame'),
    ('h7-candle-turned', 'none', 'at the desk, reaching, but turned to the shelves as the candle lights', (C(-2.0, 0.6, 0), C(0, 0, 270), K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'writing-desk.ch.flame': K((0, 0), (44, 0), (50, 1), (95, 1))}), 'leonardo:writing-desk:flame'),
    ('h7-bead+reach', 'agent', 'two beads at the abacus, he reaches from its left', (C(3.2, 1.3, 0), C(0, 0, 150), K((0, 0), (30, 0), (38, 0.9), (95, 0.9)), {'ledger.ch.tally': K((0, 0.2), (40, 0.2), (46, 0.3), (95, 0.3))}), 'leonardo:ledger:tally'),
    ('h7-bead-bench', 'none', 'a bead moves while he works at the bench (reaching at the gears)', (C(2.4, -0.2, 0), C(0, 0, 175), K((0, 0), (30, 0), (38, 0.6), (95, 0.6)), {'ledger.ch.tally': STEP_UP}), 'leonardo:ledger:tally'),
    ('h7-door-handle+reach', 'agent', 'he stands at the door, square to it, hand at the handle as it opens', (C(4.35, 0.25, 0), C(0, 0, 90), K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'room.ch.door': K((0, 0), (44, 0), (66, 0.4), (95, 0.4))}), 'leonardo:room:door'),
    ('h7-door-late', 'none', 'at the door, but he reaches after it has opened', (C(4.35, 0.25, 0), C(0, 0, 90), K((0, 0), (75, 0), (85, 0.9), (95, 0.9)), {'room.ch.door': K((0, 0), (44, 0), (66, 0.4), (95, 0.4))}), 'leonardo:room:door'),
    ('h7-radio-front+reach', 'agent', 'front of the radio, facing the dial, reaching as it lights', (C(0.64, 2.05, 0), C(0, 0, 180), K((0, 0), (40, 0), (47, 0.9), (95, 0.9)), {'radio.ch.glow': K((0, 0.1), (48, 0.1), (56, 1), (95, 1))}), 'leonardo:radio:glow'),
    ('h7-radio-idle-close', 'none', 'front of the radio, facing it, arms down, as it lights', (C(0.64, 2.05, 0), C(0, 0, 180), C(0), {'radio.ch.glow': K((0, 0.1), (48, 0.1), (56, 1), (95, 1))}), 'leonardo:radio:glow'),
    ('h7-gears+reach', 'agent', 'at the bench front, facing the gears, reaching as they start', (C(2.4, -0.25, 0), C(0, 0, 0), K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'bench.ch.spin': K((0, 0), (44, 0), (60, 1.2), (95, 1.2))}), 'leonardo:bench:spin'),
]


def exp6_held_spec(c):
    S = H6.spec(c[3]['pos'], c[3]['rot'], c[3]['reach'], {k: v for k, v in c[3]['extra'].items() if not k.startswith('ledger.')})
    if 'ledger' in c[4]: S['nodes']['ledger'] = {'asset': 'prop/ledger-station', 'ch': {'pos': C(3.1, 2.1, 0), 'rot': C(0, 0, -20), 'ch.tally': c[3]['extra'].get('ledger.ch.tally', C(0))}}
    return S


def cases():
    out = {}
    out['exp6-dev'] = [(c[0], c[2], c[1], c[3], c[4]) for c in DEV6]
    out['exp6-held'] = [(c[0], c[1], c[2], exp6_held_spec(c), c[4]) for c in H6.CASES]
    out['exp7-dev'] = [(c[0], c[1], c[2], build(*c[3]), c[4]) for c in DEV7]
    out['exp7-held'] = [(c[0], c[1], c[2], build(*c[3]), c[4]) for c in HELD7]
    return out


if __name__ == '__main__':
    mode = sys.argv[1]; CS = cases()
    if mode == 'verify':
        L = {}
        for setname, cs in CS.items():
            for cid, intended, desc, S, cause in cs:
                a, o, ch = cause.split(':'); p = f'/tmp/x7/plot-{cid}.png'; r = plot(S, a, o, ch, p, f'{cid}: {desc}')
                actual = 'agent' if any(x['touch'] for x in r) else 'none'
                L[cid] = {'set': setname, 'intended': intended, 'verifier': actual, 'agree': actual == intended, 'desc': desc, 'verifier_detail': r, 'plot': p}
        json.dump(L, open(os.path.join(HERE, 'labels.json'), 'w'), indent=1)
        for k, v in L.items(): print(f"{v['set']:10s} {k:24s} intended={v['intended']:6s} verifier={v['verifier']:6s} {'' if v['agree'] else 'DISAGREE'} {v['verifier_detail'][0] if v['verifier_detail'] else 'no rise'}")
    else:
        sys.path.insert(0, HERE); from checks7 import cause as c7
        L = json.load(open(os.path.join(HERE, 'labels.json')))
        sel = {'dev': ['exp7-dev', 'exp6-dev'], 'heldout': ['exp7-held'], 'rescore-exp6': ['exp6-held']}[mode]
        R = []
        for setname in sel:
            for cid, intended, desc, S, cause in CS[setname]:
                a, o, ch = cause.split(':'); r = c7(S, a, o, ch); v = 'agent' if any(x.get('verdict') == 'agent' for x in r) else 'none'
                ref = L[cid]['reference']
                R.append({'id': cid, 'set': setname, 'reference': ref, 'intended': intended, 'v2.1': v, 'correct': v == ref, 'detail': r})
        json.dump(R, open(os.path.join(HERE, 'runs', f'causal-{mode}.json'), 'w'), indent=1)
        for r in R: print(f"{r['set']:10s} {r['id']:24s} ref={r['reference']:6s} v2.1={r['v2.1']:6s} {'OK' if r['correct'] else 'WRONG'}")
        print(mode, sum(r['correct'] for r in R), '/', len(R))
