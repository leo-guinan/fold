#!/usr/bin/env python3
"""Part-level causal staging (Experiment 8, part 9). Builds on checks7 (v2.1). A transition of obj.channel is
attributed to the agent's interaction with a NAMED PART when the part is declared in the asset manifest ('parts'):
  operates part     reach >= 0.5, the hand within PART_CONTACT of the part's point, facing it, in the 1.5 s before the
                    rise, and no other part of the same object (or other prop) nearer the hand
  touches parent    v2.1 says the hand is on the object, but not at the part that drives this channel
  no visible agent  otherwise
Which part drives a channel comes from the manifest (part.channel); for the abacus, the bead whose index the tally
crosses (part.index / 20). Parts are given in the asset's local frame (turned and placed with the prop).

    python3 checks8.py   (library)
"""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'exp7')); sys.path.insert(0, os.path.join(HERE, '..', 'exp3'))
import checks7 as c7
from motion import track
PART_CONTACT = 0.2; FPS = 24


def manifest(asset): return json.load(open(os.path.join(STUDIO, 'assets', asset + '.json')))


def part_points(S, obj, f, n, at_value=None):
    nd = S['nodes'][obj]; parts = manifest(nd['asset']).get('parts', {}); out = {}
    if obj == 'room':
        d = track(nd['ch']['ch.door'], n)[f, 0]; a = -1.75 * d
        edge = np.array([5.05, 1.15]) + np.array([1.0 * math.sin(a), -1.0 * math.cos(a)])
        return {'door_handle': (np.array([*edge, 1.0]), 'door', None)}
    pos = track(nd['ch']['pos'], n)[f]; th = track(nd['ch']['rot'], n)[f, 2]
    for k, p in parts.items():
        xy = pos[:2] + c7.rotz(p['pos'][:2], th); out[k] = (np.array([*xy, pos[2] + p['pos'][2]]), p['channel'], p.get('index'))
    return out


def driving_part(S, obj, channel, s, e, n):
    P = part_points(S, obj, s, n); cand = {k: v for k, v in P.items() if v[1] == channel}
    if channel == 'tally':
        v = track(S['nodes'][obj]['ch']['ch.tally'], n)[:, 0]; lo, hi = v[s], v[e]
        cand = {k: x for k, x in cand.items() if lo * 20 <= x[2] < hi * 20 + 1e-6}
    return cand


def cause_part(S, agent, obj, channel):
    n = S['frames']; nodes = S['nodes']
    base = c7.cause(S, agent, obj, channel)
    P = track(nodes[agent]['ch']['pos'], n); TH = track(nodes[agent]['ch']['rot'], n)[:, 2]
    RE = track(nodes[agent]['ch']['ch.reach'], n)[:, 0] if 'ch.reach' in nodes[agent]['ch'] else np.zeros(n)
    v = track(nodes[obj]['ch'][f'ch.{channel}'], n)[:, 0]; out = []
    for (s, e, a, b), r in zip(c7.transitions(v), base):
        parts = driving_part(S, obj, channel, s, e, n); best = None
        for f in range(max(0, s - 36), min(n, s + 7)):
            h, fw = c7.hand(P[f], TH[f], RE[f])
            for k, (pt, _, _) in parts.items():
                d = float(np.linalg.norm(h - pt)); to = pt[:2] - P[f][:2]; ang = math.degrees(math.acos(np.clip(to @ fw / (np.linalg.norm(to) + 1e-9), -1, 1)))
                allp = part_points(S, obj, s, n); nearer = [q for q, (pp, _, _) in allp.items() if q != k and np.linalg.norm(h - pp) < d - 0.03]
                ok = RE[f] >= 0.5 and d <= PART_CONTACT and ang <= 60 and not nearer
                c = {'frame': f, 'part': k, 'hand_to_part_m': round(d, 3), 'facing_deg': round(ang, 1), 'reach': round(float(RE[f]), 2), 'nearer_part': nearer[:1]}
                if ok: best = c | {'ok': True}; break
                if best is None or d < best['hand_to_part_m']: best = c | {'ok': False}
            if best and best['ok']: break
        verdict = 'operates part' if best and best['ok'] else ('touches parent' if r.get('verdict') == 'agent' else 'no visible agent')
        out.append({'t': round(s / FPS, 2), 'from': round(a, 3), 'to': round(b, 3), 'driving_parts': list(parts), 'verdict': verdict, 'at': best, 'parent_v21': r.get('verdict')})
    return out
