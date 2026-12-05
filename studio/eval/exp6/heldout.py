#!/usr/bin/env python3
"""Held-out causal-staging cases (Experiment 6, part 2/9): new stagings written after checks6.py was frozen
(prereg.json records its hash), keyed before checks6 is run on them. New geometry: approaches, objects and distractors
not in devcases.py. The same author wrote check and cases, so 'held-out' guards against tuning, not against
shared blind spots.

    python3 heldout.py   -> runs/heldout.json
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from devcases import spec, K, C
from checks6 import cause

LEDGER = {'ledger.pos': C(3.1, 2.1, 0), 'ledger.rot': C(0, 0, -20)}
def withledger(extra): return {**extra}

CASES = [
    # ledger (abacus): a prop not used in development
    ('abacus+reach', 'agent', 'he stands in front of the abacus, faces it and reaches as a bead moves',
     dict(pos=C(3.0, 1.2, 0), rot=C(0, 0, 160), reach=K((0, 0), (30, 0), (38, 0.8), (95, 0.8)), extra={'ledger.ch.tally': K((0, 0.1), (40, 0.1), (46, 0.15), (95, 0.15))}), 'leonardo:ledger:tally'),
    ('abacus-music', 'none', 'a bead moves on the beat while he works at the bench across the room',
     dict(pos=C(2.0, -0.3, 0), rot=C(0, 0, 41), reach=K((0, 0), (30, 0), (38, 0.55), (95, 0.15)), extra={'ledger.ch.tally': K((0, 0.1), (40, 0.1), (46, 0.15), (95, 0.15))}), 'leonardo:ledger:tally'),
    # door from a new approach (from the room's centre side, angled)
    ('door-angled+reach', 'agent', 'he approaches the door at an angle from inside the room and pulls it open',
     dict(pos=C(4.1, 0.0, 0), rot=C(0, 0, 70), reach=K((0, 0), (30, 0), (40, 1.0), (95, 1.0)), extra={'room.ch.door': K((0, 0), (44, 0), (66, 0.5), (95, 0.5))}), 'leonardo:room:door'),
    ('door-hinge-side', 'none', 'he stands by the hinge side of the door with his arms down as it swings open',
     dict(pos=C(4.3, 1.5, 0), rot=C(0, 0, 90), reach=C(0), extra={'room.ch.door': K((0, 0), (44, 0), (66, 0.5), (95, 0.5))}), 'leonardo:room:door'),
    ('door-reach-wall', 'none', 'he reaches toward the wall beside the door (not the door) as it opens',
     dict(pos=C(4.0, -1.6, 0), rot=C(0, 0, 90), reach=K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), extra={'room.ch.door': K((0, 0), (44, 0), (66, 0.5), (95, 0.5))}), 'leonardo:room:door'),
    # radio from the side, and a distractor reach at the desk-height cabinet
    ('radio-side+reach', 'agent', 'he reaches to the radio from its side (not the front) as it lights',
     dict(pos=C(1.35, 2.7, 0), rot=C(0, 0, 270), reach=K((0, 0), (40, 0), (48, 0.9), (95, 0.9)), extra={'radio.ch.glow': K((0, 0), (50, 0), (56, 0.8), (95, 0.8))}), 'leonardo:radio:glow'),
    ('radio-behind', 'none', 'he stands behind the radio, facing the wall, reaching up, as it lights',
     dict(pos=C(0.4, 3.4, 0), rot=C(0, 0, 180), reach=K((0, 0), (40, 0), (48, 0.9), (95, 0.9)), extra={'radio.ch.glow': K((0, 0), (50, 0), (56, 0.8), (95, 0.8))}), 'leonardo:radio:glow'),
    # gears: positive from the far side of the bench; negative: walking past
    ('gears-far-side+reach', 'agent', 'he reaches across the bench from its far side as the gears start',
     dict(pos=C(2.8, -0.35, 0), rot=C(0, 0, 175), reach=K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), extra={'bench.ch.spin': K((0, 0), (44, 0), (60, 1.2), (95, 1.2))}), 'leonardo:bench:spin'),
    ('gears-walk-past', 'none', 'he walks past the bench without reaching as the gears start',
     dict(pos=K((0, 1.0, -0.2, 0), (95, 4.0, -0.2, 0)), rot=C(0, 0, 90), reach=C(0), extra={'bench.ch.spin': K((0, 0), (44, 0), (60, 1.2), (95, 1.2))}), 'leonardo:bench:spin'),
]


def run():
    out = []
    for cid, truth, desc, a, c in CASES:
        S = spec(a['pos'], a['rot'], a['reach'], {k: v for k, v in a['extra'].items() if not k.startswith('ledger.')})
        if 'ledger' in c: S['nodes']['ledger'] = {'asset': 'prop/ledger-station', 'ch': {'pos': C(3.1, 2.1, 0), 'rot': C(0, 0, -20), 'ch.tally': a['extra'].get('ledger.ch.tally', C(0))}}
        ag, o, ch = c.split(':'); r = cause(S, ag, o, ch); v = 'agent' if any(x.get('verdict') == 'agent' for x in r) else 'none'
        out.append({'id': cid, 'truth': truth, 'v2': v, 'correct': v == truth, 'desc': desc, 'detail': r})
    return out


if __name__ == '__main__':
    R = run(); json.dump(R, open(os.path.join(HERE, 'runs', 'heldout.json'), 'w'), indent=1)
    for r in R: print(f"{r['id']:22s} truth={r['truth']:6s} v2={r['v2']:6s} {'OK' if r['correct'] else 'WRONG'} {r['detail'][0].get('at') if r['detail'] else ''} {r['detail'][0].get('why') if r['detail'] else ''}")
    print('held-out', sum(r['correct'] for r in R), '/', len(R))
