#!/usr/bin/env python3
"""Exp9 part-level held-out: 4 ORDINARY cases (decisive distance well outside the boundary band) and 2 designated
BOUNDARY cases, plus the Exp8 bead case re-labelled under the rig-resolution rule. Labels from an independent
verifier (exp8 parts_cases.verify, its own hand model) using thresholds.json, frozen before checks9 runs.
    python3 cases9.py verify | heldout"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'exp8')); sys.path.insert(0, HERE)
import parts_cases as pc
from parts_cases import at, R_ROT, K, C, GLOW, ONAIR, FLAME, DOOR, build
T = json.load(open(os.path.join(HERE, 'thresholds.json')))
REACH = K((0, 0), (30, 0), (40, 0.9), (95, 0.9))
CASES = [  # id, kind, intended, staging, cause
    ('o9-dial', 'ordinary', 'operates part', (at(0.22), R_ROT, REACH, {'radio.ch.glow': GLOW}), 'leonardo:radio:glow'),
    ('o9-cabinet-far', 'ordinary', 'touches parent', (at(-0.42), R_ROT, REACH, {'radio.ch.glow': GLOW}), 'leonardo:radio:glow'),
    ('o9-wick', 'ordinary', 'operates part', (C(-2.13, 0.98, 0), C(0, 0, 175), REACH, {'writing-desk.ch.flame': FLAME}), 'leonardo:writing-desk:flame'),
    ('o9-door-far', 'ordinary', 'no visible agent', (C(3.6, 0.25, 0), C(0, 0, 90), REACH, {'room.ch.door': DOOR}), 'leonardo:room:door'),
    ('b9-door-035', 'boundary', 'touches parent', (C(4.33, 0.6, 0), C(0, 0, 90), REACH, {'room.ch.door': DOOR}), 'leonardo:room:door'),
    ('b9-switch-edge', 'boundary', 'operates part', (at(0.16 - 0.17), R_ROT, K((0, 0), (30, 0), (40, 0.6), (95, 0.6)), {'radio.ch.on_air': ONAIR}), 'leonardo:radio:on_air'),
]
if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'verify':
        L = {}
        for cid, kind, intended, st, cause in CASES:
            S = build(*st); a, o, ch = cause.split(':'); v, d = pc.verify(S, a, o, ch, cid)
            L[cid] = {'kind': kind, 'intended': intended, 'verifier': v, 'decisive_m': d, 'in_band': T['boundary_band_m'][0] <= d <= T['boundary_band_m'][1]}
        json.dump(L, open(os.path.join(HERE, 'labels9.json'), 'w'), indent=1)
        for k, v in L.items(): print(k, v)
    else:
        from checks9 import cause as c9
        L = json.load(open(os.path.join(HERE, 'labels9.json'))); R = []
        for cid, kind, intended, st, cause in CASES:
            S = build(*st); a, o, ch = cause.split(':'); r = c9(S, a, o, ch); v = r[0]['verdict'] if r else 'none'
            R.append({'id': cid, 'kind': kind, 'reference': L[cid]['reference'], 'checks9': v, 'correct': v == L[cid]['reference'], 'detail': r})
        # Exp8's bead case under the rig-resolution rule (re-labelled post hoc: reported separately, Exp8's 5/8 stands)
        for cid, intended, desc, S, cause in pc.cases('held'):
            if cid == 'h8-bead+reach':
                a, o, ch = cause.split(':'); r = c9(S, a, o, ch); R.append({'id': cid, 'kind': 'exp8 post-hoc', 'reference': 'ambiguous part', 'checks9': r[0]['verdict'], 'correct': r[0]['verdict'] == 'ambiguous part', 'detail': r})
        json.dump(R, open(os.path.join(HERE, 'runs', 'parts9.json'), 'w'), indent=1)
        for r in R: print(f"{r['kind']:14s} {r['id']:16s} ref={r['reference']:16s} checks9={r['checks9']:16s} {'OK' if r['correct'] else 'WRONG'}")
