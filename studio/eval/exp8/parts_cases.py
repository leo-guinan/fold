#!/usr/bin/env python3
"""Part-level development and held-out cases (Experiment 8, part 9). Labels: intended (author), actual (an
independent part verifier: a different hand model, distance to the part's point from the manifest in WORLD space
computed here separately, plus a top-down/side plot), and the reference = actual. Held-out cases are written and
labelled before checks8 is run on them, and run once.

    python3 parts_cases.py verify | dev | heldout
"""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'exp7')); sys.path.insert(0, os.path.join(HERE, '..', 'exp6')); sys.path.insert(0, os.path.join(HERE, '..', 'exp3'))
from integrity import build
from devcases import K, C
from motion import track

GLOW = K((0, 0.1), (48, 0.1), (56, 1), (95, 1)); ONAIR = K((0, 0), (48, 0), (52, 1), (95, 1)); FLAME = K((0, 0), (44, 0), (50, 1), (95, 1))
BEAD7 = K((0, 0.3), (44, 0.3), (50, 0.35), (95, 0.35))      # tally 0.30 -> 0.35: bead index 6 (row 1, #1) slides
DOOR = K((0, 0), (44, 0), (66, 0.4), (95, 0.4))
R_FRONT, R_ROT = C(0.4, 2.35, 0), C(0, 0, 180)              # in front of the radio, facing it (+y)
REACH = K((0, 0), (30, 0), (40, 0.9), (95, 0.9))


def at(dx, dz=0):   # a figure in front of the radio shifted sideways by dx
    return C(0.4 + dx, 2.35, 0)


DEV = [
    ('p-dial+reach', 'operates part', 'reaches to the dial as the glow rises', (at(0.24), R_ROT, REACH, {'radio.ch.glow': GLOW}), 'leonardo:radio:glow'),
    ('p-switch+reach', 'operates part', 'reaches to the left knob as the radio goes on air', (at(0.16), R_ROT, K((0, 0), (30, 0), (40, 0.6), (95, 0.6)), {'radio.ch.on_air': ONAIR}), 'leonardo:radio:on_air'),
    ('p-cabinet-top', 'touches parent', 'reaches to the top-left of the cabinet, away from the dial, as it glows', (at(-0.35), R_ROT, REACH, {'radio.ch.glow': GLOW}), 'leonardo:radio:glow'),
    ('p-wick+reach', 'operates part', 'at the desk, reaches to the candle as it lights', (C(-2.13, 0.98, 0), C(0, 0, 175), K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'writing-desk.ch.flame': FLAME}), 'leonardo:writing-desk:flame'),
]
HELD = [
    ('h8-dial-far-side', 'touches parent', 'reaches to the right edge of the cabinet as the glow rises', (at(0.75), R_ROT, REACH, {'radio.ch.glow': GLOW}), 'leonardo:radio:glow'),
    ('h8-switch-wrong-knob', 'touches parent', 'reaches to the RIGHT knob (not the switch) as the radio goes on air', (at(0.40), R_ROT, K((0, 0), (30, 0), (40, 0.6), (95, 0.6)), {'radio.ch.on_air': ONAIR}), 'leonardo:radio:on_air'),
    ('h8-switch+reach', 'operates part', 'reaches to the left knob as it goes on air (figure slightly left)', (at(0.12), R_ROT, K((0, 0), (30, 0), (40, 0.6), (95, 0.6)), {'radio.ch.on_air': ONAIR}), 'leonardo:radio:on_air'),
    ('h8-wick-idle', 'no visible agent', 'at the desk, arms down, as the candle lights', (C(-2.1, 0.7, 0), C(0, 0, 175), C(0), {'writing-desk.ch.flame': FLAME}), 'leonardo:writing-desk:flame'),
    ('h8-desk-edge', 'touches parent', 'reaches to the right end of the desk, away from the candle, as it lights', (C(-0.9, 0.6, 0), C(0, 0, 180), K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'writing-desk.ch.flame': FLAME}), 'leonardo:writing-desk:flame'),
    ('h8-bead+reach', 'operates part', 'reaches to the bead that slides (row 1, second bead)', (None, None, K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'ledger.ch.tally': BEAD7}), 'leonardo:ledger:tally'),
    ('h8-bead-wrong-row', 'touches parent', 'reaches to the top row of the abacus while a bead in row 1 slides', (None, 'top', K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'ledger.ch.tally': BEAD7}), 'leonardo:ledger:tally'),
    ('h8-door-handle', 'operates part', 'at the door, reaching to the handle side as it opens', (C(4.35, 0.25, 0), C(0, 0, 90), REACH, {'room.ch.door': DOOR}), 'leonardo:room:door'),
    ('h8-door-hinge-reach', 'touches parent', 'reaches to the hinge side of the door as it opens', (C(4.35, 1.05, 0), C(0, 0, 90), REACH, {'room.ch.door': DOOR}), 'leonardo:room:door'),
]


def world_part(obj_pos, obj_rot_deg, local):
    a = math.radians(obj_rot_deg); x, y = local[0] * math.cos(a) - local[1] * math.sin(a), local[0] * math.sin(a) + local[1] * math.cos(a)
    return np.array([obj_pos[0] + x, obj_pos[1] + y, local[2]])


def place_for_part(local, standoff=0.48):
    """put the figure in front of a ledger part (ledger at (3.1, 2.1), rot -20; front faces -y turned by -20)"""
    p = world_part([3.1, 2.1], -20, local); fwd = np.array([math.sin(math.radians(-20)), -math.cos(math.radians(-20))])
    pos = p[:2] + fwd * standoff; th = math.degrees(math.atan2(-(p[0] - pos[0]), -(p[1] - pos[1]))) * -1
    return C(float(pos[0]), float(pos[1]), 0), C(0, 0, (math.degrees(math.atan2(p[0] - pos[0], -(p[1] - pos[1])))))


def cases(which):
    out = []
    for cid, intended, desc, (pos, rot, reach, extra), cause in (DEV if which == 'dev' else HELD):
        if 'ledger' in cause:
            local = [0.60, 0.08, 1.12] if rot is None else [0.64, 0.08, 1.26]   # bead1_1, or the top row
            pos, rot = place_for_part(local)
        out.append((cid, intended, desc, build(pos, rot, reach, extra), cause))
    return out


def verify(S, agent, obj, channel, cid):
    """independent: hand = body + facing * (0.05 + 0.32 * reach) at 1.0 m; parts recomputed in world space here;
    operates = hand within 0.25 m of the driving part, reach >= 0.5, in the 1.5 s before the rise; touches parent =
    hand within 0.3 m of the object's footprint otherwise"""
    n = S['frames']; v = track(S['nodes'][obj]['ch'][f'ch.{channel}'], n)[:, 0]
    rise = next(f for f in range(1, n) if v[f] > v[f - 1] + 1e-6)
    m = json.load(open(os.path.join(STUDIO, 'assets', S['nodes'][obj]['asset'] + '.json')))
    if obj == 'room':
        d = track(S['nodes']['room']['ch']['ch.door'], n)[rise, 0]; a = -1.75 * d
        target = np.array([5.05 + 1.0 * math.sin(a), 1.15 - 1.0 * math.cos(a), 1.0]); panel = [np.array([5.05, 1.15]), target[:2]]
    else:
        op = track(S['nodes'][obj]['ch']['pos'], n)[rise]; orot = track(S['nodes'][obj]['ch']['rot'], n)[rise, 2]
        parts = {k: p for k, p in m['parts'].items() if p['channel'] == channel}
        if channel == 'tally':
            lo, hi = v[rise - 1], v[-1]; parts = {k: p for k, p in parts.items() if lo * 20 <= p['index'] < hi * 20 + 1e-6}
        target = world_part(op, orot, next(iter(parts.values()))['pos'])
    P = track(S['nodes'][agent]['ch']['pos'], n); TH = track(S['nodes'][agent]['ch']['rot'], n)[:, 2]; RE = track(S['nodes'][agent]['ch']['ch.reach'], n)[:, 0]
    best = 9
    for f in range(max(0, rise - 36), rise + 1):
        th = math.radians(TH[f]); fw = np.array([math.sin(th), -math.cos(th)]); h = np.array([*(P[f][:2] + fw * (0.05 + 0.32 * RE[f])), 1.0])
        if RE[f] >= 0.5: best = min(best, float(np.linalg.norm(h - target)))
    if best <= 0.25: return 'operates part', round(best, 3)
    return ('touches parent' if best < 0.9 else 'no visible agent'), round(best, 3)


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'verify':
        L = {}
        for which in ('dev', 'held'):
            for cid, intended, desc, S, cause in cases(which):
                a, o, ch = cause.split(':'); vv, d = verify(S, a, o, ch, cid)
                L[cid] = {'set': which, 'intended': intended, 'verifier': vv, 'hand_to_part_m': d, 'agree': vv == intended, 'desc': desc}
        json.dump(L, open(os.path.join(HERE, 'parts-labels.json'), 'w'), indent=1)
        for k, v in L.items(): print(f"{v['set']:5s} {k:22s} intended={v['intended']:16s} verifier={v['verifier']:16s} {v['hand_to_part_m']} {'' if v['agree'] else 'DISAGREE'}")
    else:
        sys.path.insert(0, HERE); from checks8 import cause_part
        L = json.load(open(os.path.join(HERE, 'parts-labels.json'))); R = []
        for cid, intended, desc, S, cause in cases('dev' if mode == 'dev' else 'held'):
            a, o, ch = cause.split(':'); r = cause_part(S, a, o, ch); v = r[0]['verdict'] if r else 'no transition'
            ref = L[cid]['reference']; R.append({'id': cid, 'reference': ref, 'checks8': v, 'correct': v == ref, 'detail': r})
        json.dump(R, open(os.path.join(HERE, 'runs', f'parts-{mode}.json'), 'w'), indent=1)
        for r in R: print(f"{r['id']:22s} ref={r['reference']:16s} checks8={r['checks8']:16s} {'OK' if r['correct'] else 'WRONG'}  {r['detail'][0]['at'] if r['detail'] else ''}")
        print(mode, sum(r['correct'] for r in R), '/', len(R))
