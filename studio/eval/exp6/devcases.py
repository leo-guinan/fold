#!/usr/bin/env python3
"""Development cases for causal-staging check v2 (Experiment 6, part 2): synthetic stagings with known truth, plus
the two Experiment 5 production cases (already evaluated in bench-0.2, so development data, not held-out).
Positive and negative cases for door opening, switch activation and unrelated nearby movement. Run both the frozen
exp4 check (v1) and v2 on each. The held-out set is built later from new scenes and never used to tune v2.

    python3 devcases.py            -> runs/devcases.json
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'exp4'))
from checks6 import cause
import checks as v1

N = 96


def K(*keys): return {'k': [list(k) for k in keys]}
def C(*v): return {'c': list(v)}


def spec(leo_pos, leo_rot, reach, extra):
    nodes = {
        'room': {'asset': 'set/workshop-room', 'ch': {'pos': C(0, 0, 0), 'rot': C(0, 0, 0), 'ch.door': C(0), 'ch.daylight': C(0)}},
        'radio': {'asset': 'prop/radio', 'ch': {'pos': C(0.4, 2.95, 0), 'rot': C(0, 0, 0), 'ch.glow': C(0.12)}},
        'bench': {'asset': 'prop/invention-bench', 'ch': {'pos': C(2.7, -1.1, 0), 'rot': C(0, 0, -8), 'ch.spin': C(0)}},
        'leonardo': {'asset': 'char/maquette-leonardo', 'ch': {'pos': leo_pos, 'rot': leo_rot, 'ch.reach': reach}},
    }
    for path, v in extra.items():
        n, c = path.split('.', 1); nodes[n]['ch'][c] = v
    return {'frames': N, 'nodes': nodes}


DOOR_OPEN = K((0, 0.3), (42, 0.3), (60, 0.45), (95, 0.45))
RADIO_ON = K((0, 0.12), (48, 0.12), (56, 1.0), (95, 1.0))
CASES = [
    ('door+reach', 'door opening, positive: he stands at the door facing it and reaches before it swings', 'agent',
     spec(C(4.3, 0.4, 0), C(0, 0, 90), K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'room.ch.door': DOOR_OPEN}), 'leonardo:room:door'),
    ('door-far', 'door opening, negative: the door cracks by itself while he is at the radio', 'none',
     spec(C(-0.2, 2.05, 0), C(0, 0, 146), C(0), {'room.ch.door': K((0, 0), (42, 0), (60, 0.12), (95, 0.12))}), 'leonardo:room:door'),
    ('door-away', 'door opening, negative: at the door, reaching, but facing away from it', 'none',
     spec(C(4.3, 0.4, 0), C(0, 0, 270), K((0, 0), (30, 0), (40, 0.9), (95, 0.9)), {'room.ch.door': DOOR_OPEN}), 'leonardo:room:door'),
    ('door-late', 'door opening, negative: he reaches only after the door has moved', 'none',
     spec(C(4.3, 0.4, 0), C(0, 0, 90), K((0, 0), (70, 0), (80, 0.9), (95, 0.9)), {'room.ch.door': DOOR_OPEN}), 'leonardo:room:door'),
    ('switch+reach', 'switch activation, positive: at the radio, facing it, reaching as it lights (level change 0.12 -> 1)', 'agent',
     spec(C(-0.2, 2.05, 0), C(0, 0, 146), K((0, 0), (40, 0), (47, 0.9), (95, 0.9)), {'radio.ch.glow': RADIO_ON}), 'leonardo:radio:glow'),
    ('switch-idle', 'switch activation, negative: standing at the radio facing it, no reach', 'none',
     spec(C(-0.2, 2.05, 0), C(0, 0, 146), C(0), {'radio.ch.glow': RADIO_ON}), 'leonardo:radio:glow'),
    ('nearby-unrelated', 'unrelated nearby movement, negative: reaching at the bench (radio 1.5 m behind him) as the radio lights', 'none',
     spec(C(1.5, 1.9, 0), C(0, 0, 8), K((0, 0), (40, 0), (47, 0.9), (95, 0.9)),
          {'bench.pos': C(1.6, 1.2, 0), 'bench.rot': C(0, 0, 0), 'radio.ch.glow': RADIO_ON}), 'leonardo:radio:glow'),
    ('nearby-related', 'unrelated nearby movement, positive control: the same reach at the bench, as the gears start', 'agent',
     spec(C(1.5, 1.9, 0), C(0, 0, 8), K((0, 0), (40, 0), (47, 0.9), (95, 0.9)),
          {'bench.pos': C(1.6, 1.2, 0), 'bench.rot': C(0, 0, 0), 'bench.ch.spin': K((0, 0), (48, 0), (56, 1), (95, 1))}), 'leonardo:bench:spin'),
    ('nearby-side', 'unrelated nearby movement, hard negative: reaching at the bench with the radio right beside him (hand passes within its box)', 'none',
     spec(C(1.5, 1.9, 0), C(0, 0, 8), K((0, 0), (40, 0), (47, 0.9), (95, 0.9)),
          {'bench.pos': C(1.6, 1.2, 0), 'bench.rot': C(0, 0, 0), 'radio.pos': C(2.4, 1.9, 0), 'radio.ch.glow': RADIO_ON}), 'leonardo:radio:glow'),
]


def run():
    out = []
    for cid, desc, truth, S, c in CASES:
        a, o, ch = c.split(':')
        r2 = cause(S, a, o, ch); v2 = 'agent' if any(x.get('verdict') == 'agent' for x in r2) else 'none'
        r1 = v1.cause_precedes(S, a, o, f'ch.{ch}'); v1v = 'none' if r1 else 'agent'   # v1 returns findings when NO cause is found
        if r1 and 'never switches on' in r1[0]: v1v = 'not covered'
        out.append({'id': cid, 'desc': desc, 'truth': truth, 'v1': v1v, 'v2': v2, 'v2_detail': r2, 'v1_detail': r1})
    # Experiment 5 production cases (bench-0.2 turnup, handdoor): staging truth from the board
    S = json.load(open(os.path.join(STUDIO, 'out', 'systematic-cinematic', 'spec.json')))
    for cid, c, t0, truth, note in [('exp5-turnup', 'leonardo:radio:glow', 53.0, 'agent', 'reach 0.9 at pre1:7, glow 0.12 -> 1'),
                                     ('exp5-handdoor', 'leonardo:room:door', 160.0, 'agent (board intent)', 'board: his reach opens the door; observer could not tell')]:
        a, o, ch = c.split(':'); r2 = [x for x in cause(S, a, o, ch) if abs(x['t'] - t0) < 3]
        out.append({'id': cid, 'desc': note, 'truth': truth, 'v1': 'not covered (level change)', 'v2': r2[0]['verdict'] if r2 else 'no transition', 'v2_detail': r2})
    return out


if __name__ == '__main__':
    R = run(); os.makedirs(os.path.join(HERE, 'runs'), exist_ok=True)
    json.dump(R, open(os.path.join(HERE, 'runs', 'devcases.json'), 'w'), indent=1)
    for r in R: print(f"{r['id']:17s} truth={r['truth']:22s} v1={r['v1']:26s} v2={r['v2']:16s} {json.dumps(r['v2_detail'][0]['at'] if r['v2_detail'] and 'at' in r['v2_detail'][0] else '')} {r['v2_detail'][0].get('why') if r['v2_detail'] else ''}")
