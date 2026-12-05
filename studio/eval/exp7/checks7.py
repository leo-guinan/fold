#!/usr/bin/env python3
"""Causal-staging check v2.1 (Experiment 7; v2 from Experiment 6). Replaces exp4 cause_precedes (origin distance, onsets only).

For every state transition of obj.channel (an increase of > 0.05 within a rising run, not only 0 -> on) it asks
whether the agent visibly caused it:
  timing       the agent's reach >= 0.5 at some frame in [start - 1.5 s, start + 0.25 s]
  contact      at that frame the agent's HAND is within 0.35 m of the object's relevant SURFACE
               (props: the asset's bounding box, turned with the prop; the door: its panel, hinged, at its current angle)
  orientation  the agent faces the contact point (within 60 deg of its forward direction (sin th, -cos th))
  attribution  no other prop's surface is nearer the hand (a reach is about the thing it touches)
All three -> 'agent'; otherwise 'no visible agent', with the reasons. Thresholds are set from geometry before the
held-out cases (hand anchor ~0.15 m uncertain + 0.2 m for a grasp; 60 deg = a reach to the side still reads as a
reach), and are not changed after them.

    python3 checks6.py <production-id> agent:object:channel [...]
"""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'exp3'))
from motion import track
FPS = 24; STEP = 0.02; CONTACT = 0.35; FACING = 60.0; REACH = 0.5; BEFORE = 1.5; AFTER = 0.25   # v2.1: STEP (was '> 0.05'), set on Exp7 development cases
HINGE = np.array([5.05, 1.15]); DOOR_W, DOOR_H, DOOR_SWING = 1.1, 2.2, 1.75


def rotz(v, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a); return np.array([v[0] * c - v[1] * s, v[0] * s + v[1] * c])


def size_of(asset):
    return json.load(open(os.path.join(STUDIO, 'assets', asset + '.json')))['size']


def hand(pos, th, reach):
    f = rotz([0, -1, 0], th); return np.array([*(pos[:2] + f * (0.12 + 0.33 * reach)), 1.0]), f


def seg_dist(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - (a + t * ab)), a + t * ab


def surface(S, obj, channel, f, n, h):
    """distance from hand point h (x,y,z) to the object's relevant surface at frame f, and the nearest point"""
    nd = S['nodes'][obj]
    if obj == 'room' and channel == 'door':
        d = track(nd['ch']['ch.door'], n)[f, 0]; a = -DOOR_SWING * d
        edge = HINGE + np.array([-0.03 * math.cos(a) + DOOR_W * math.sin(a), -0.03 * math.sin(a) - DOOR_W * math.cos(a)])
        dxy, q = seg_dist(h[:2], HINGE, edge); dz = max(0, h[2] - DOOR_H, -h[2]); return math.hypot(dxy, dz), q
    pos = track(nd['ch']['pos'], n)[f]; th = track(nd['ch']['rot'], n)[f, 2]; w, dp, hh = size_of(nd['asset'])
    loc = rotz(h[:2] - pos[:2], -th); q = np.clip(loc, [-w / 2, -dp / 2], [w / 2, dp / 2])
    dz = max(0, h[2] - pos[2] - hh, pos[2] - h[2]); return math.hypot(*(loc - q), dz), pos[:2] + rotz(q, th)


def transitions(v):
    out, f = [], 1
    while f < len(v):
        if v[f] > v[f - 1] + 1e-6:
            s = f - 1
            while f < len(v) and v[f] > v[f - 1] + 1e-6: f += 1
            if v[f - 1] - v[s] >= STEP: out.append((s, f - 1, float(v[s]), float(v[f - 1])))
        else: f += 1
    return out


def cause(S, agent, obj, channel):
    n = S['frames']; nodes = S['nodes']
    if agent not in nodes or obj not in nodes: return [{'error': f'{agent} or {obj} not in this film'}]
    v = track(nodes[obj]['ch'][f'ch.{channel}'], n)[:, 0]
    P = track(nodes[agent]['ch']['pos'], n); TH = track(nodes[agent]['ch']['rot'], n)[:, 2]
    RE = track(nodes[agent]['ch']['ch.reach'], n)[:, 0] if 'ch.reach' in nodes[agent]['ch'] else np.zeros(n)
    res = []
    for s, e, a, b in transitions(v):
        best = None
        for f in range(max(0, s - round(BEFORE * FPS)), min(n, s + round(AFTER * FPS) + 1)):
            h, fw = hand(P[f], TH[f], RE[f]); d, q = surface(S, obj, channel, s, n, h)
            to = q - P[f][:2]; ang = math.degrees(math.acos(np.clip((to @ fw) / (np.linalg.norm(to) + 1e-9), -1, 1)))
            cand = {'frame': f, 'reach': round(float(RE[f]), 2), 'contact_m': round(d, 2), 'facing_deg': round(ang, 1)}
            ok = RE[f] >= REACH and d <= CONTACT and ang <= FACING
            if ok:   # competing surfaces: a reach is attributed to the nearest prop it touches, not to every prop in range
                rival = [(k, surface(S, k, None, s, n, h)[0]) for k, nd in nodes.items() if k not in (agent, obj) and nd.get('asset', '').startswith('prop/')]
                rival = [(k, r) for k, r in rival if r < d - 0.05]
                if rival: cand['nearer'] = min(rival, key=lambda x: x[1])[0]; ok = False
            if ok: best = cand | {'ok': True}; break
            if best is None or (RE[f], -d) > (best['reach'], -best['contact_m']): best = cand | {'ok': False}
        why = [] if best['ok'] else ([f"hand is on the {best['nearer']}, not the {obj}"] if best.get('nearer') else []) + [x for x, c in (('no reach', best['reach'] < REACH), (f"hand {best['contact_m']} m from the surface", best['contact_m'] > CONTACT), (f"facing {best['facing_deg']} deg away", best['facing_deg'] > FACING)) if c]
        res.append({'t': round(s / FPS, 2), 'from': round(a, 2), 'to': round(b, 2), 'verdict': 'agent' if best['ok'] else 'no visible agent', 'why': why, 'at': best})
    return res


if __name__ == '__main__':
    pid = sys.argv[1]; S = json.load(open(os.path.join(STUDIO, 'out', pid, 'spec.json')))
    for c in sys.argv[2:]:
        for r in cause(S, *c.split(':')): print(c, json.dumps(r))


def frame_continuity(frames, big=0.08, small_ratio=0.35):
    """Single frames out of place (Experiment 6, part 2): frame f differs from BOTH neighbours (mean abs difference
    > big, on 0..1 pixels) while the neighbours resemble each other (< small_ratio of that). A cut is one change and is
    not flagged; a late cut is a cut and is not flagged; a one-frame flash (A A X A A) is. Pixels only, no spec."""
    import numpy as np
    F = [np.asarray(x, np.float32) / 255.0 for x in frames]; out = []
    for i in range(1, len(F) - 1):
        a, b, ab = np.abs(F[i] - F[i - 1]).mean(), np.abs(F[i] - F[i + 1]).mean(), np.abs(F[i - 1] - F[i + 1]).mean()
        if a > big and b > big and ab < small_ratio * min(a, b): out.append({'frame': i, 'diff_prev': round(float(a), 3), 'diff_next': round(float(b), 3), 'neighbours': round(float(ab), 3)})
    return out


def flash_case(shot_a, shot_b, at=6, n=12):
    """Correct construction of a frame-continuity defect: n consecutive frames of one shot with frame `at` replaced
    by a frame of a different shot (A A A X A A). Returns (frames, index of the flash). Replaces bench-0.2's
    construction, which held the last frame before a cut one frame longer (a late cut, not a flash)."""
    fr = list(shot_a[:n]); fr[at] = shot_b[len(shot_b) // 2]; return fr, at
