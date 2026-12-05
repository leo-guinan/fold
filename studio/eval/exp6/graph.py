#!/usr/bin/env python3
"""Visual causal graph (Experiment 6, part 7): world events -> state transitions -> visual evidence -> observation
windows -> narrative propositions, built from a production's spec, its event log and narrative.json.

Deterministic, from the spec only. For each proposition and evidence item it reports:
  occurred   the evidence state exists in the world at some frame of the window
  visible    frames where it is in the camera frustum and at least MIN_SIZE of the frame width (no occlusion test)
  survival   probability that an observer's sample set contains a frame where it is visible, per sampling strategy
             (uniform with a random phase: exact over all phases; fixed strategies: 0 or 1)
  links      causal edges actor -> target from the event log whose effect is in the proposition
and flags a proposition whose causal relationship exists in the world but whose evidence is never visible, or is
visible only in transients that a sparse observer is unlikely to sample.

Geometric visibility is necessary, not sufficient: it says nothing about whether the meaning is read.

    python3 graph.py <production-id> [--log <id>] [--json out.json]
"""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'exp3'))
from motion import track
FPS = 24; MIN_SIZE = 0.04; SENSOR = 36.0
N = json.load(open(os.path.join(HERE, 'narrative.json')))


def rotz(v, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a); return np.array([v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]])


def point_track(S, p, n):
    if isinstance(p, list): return np.tile(np.array(p, float), (n, 1))
    nd = S['nodes'][p['node']]; pos = track(nd['ch']['pos'], n); rot = track(nd['ch']['rot'], n)[:, 2]
    off = p.get('offset', [0, 0, 0]); return np.array([pos[f] + rotz(off, rot[f]) for f in range(n)])


def chan(S, node, channel, n):
    ch = S['nodes'][node]['ch']; key = channel if channel in ch else f'ch.{channel}'
    return track(ch[key], n)[:, 0] if key in ch else np.zeros(n)


def visible(S, P, radius, n):
    cp = track(S['camera']['pos'], n); ct = track(S['camera']['target'], n); lens = track(S['camera']['lens'], n)[:, 0]
    out = np.zeros(n, bool)
    for f in range(n):
        fw = ct[f] - cp[f]; fw /= np.linalg.norm(fw); rt = np.cross(fw, [0, 0, 1]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
        d = P[f] - cp[f]; z = d @ fw
        if z < 0.2: continue
        th = SENSOR / 2 / lens[f]; tv = th * 9 / 16
        x, y = (d @ rt) / z, (d @ up) / z
        out[f] = abs(x) <= th * 0.95 and abs(y) <= tv * 0.95 and (radius / z) / th >= MIN_SIZE
    return out


def active(S, ev, n):
    if 'moved' in ev:
        p = point_track(S, {'node': ev['node']}, n); return np.linalg.norm(p - p[0], axis=1) > ev['moved']
    if 'node_prefix' in ev:
        nodes = [k for k in S['nodes'] if k.startswith(ev['node_prefix'])]
        a = np.stack([chan(S, k, ev['channel'], n) > ev['thr'] for k in nodes]) if nodes else np.zeros((1, n), bool)
        return a.sum(0) >= ev.get('min_count', 1)
    if ev['node'] not in S['nodes']: return np.zeros(n, bool)
    v = chan(S, ev['node'], ev['channel'], n)
    if ev['kind'] == 'motion' and 'thr' not in ev: return np.abs(np.gradient(v)) > 1e-4
    return v > ev['thr']


def ev_point(S, ev, n):
    p = ev['point']
    if isinstance(p, dict) and p['node'] not in S['nodes']: return None
    return point_track(S, p, n)


def survival_uniform(mask, k):
    """P(a k-frame uniform sample with a random phase hits a True frame), exact over integer phases."""
    n = len(mask); step = n / k; hits = 0; ph = max(int(round(step)), 1)
    for o in range(ph):
        idx = [min(int(o + i * step), n - 1) for i in range(k)]; hits += any(mask[i] for i in idx)
    return hits / ph


def survival_transition(prior, post, k):
    n = len(prior); step = n / k; hits = 0; ph = max(int(round(step)), 1)
    for o in range(ph):
        idx = [min(int(o + i * step), n - 1) for i in range(k)]; hits += any(prior[i] for i in idx) and any(post[i] for i in idx)
    return hits / ph


def fixed(mask, idx): return float(any(mask[i] for i in idx if 0 <= i < len(mask)))


def analyse(pid, log_id=None):
    S = json.load(open(os.path.join(STUDIO, 'out', pid, 'spec.json'))); n_all = S['frames']
    W = N['window']; f0, f1 = round(W['from_s'] * FPS), round(W['to_s'] * FPS)
    log = json.load(open(os.path.join(STUDIO, 'eval', 'logs', f'{log_id or pid}.json'))) if os.path.exists(os.path.join(STUDIO, 'eval', 'logs', f'{log_id or pid}.json')) else []
    cuts = [round(c * FPS) for c in S['cuts']]; bounds = [b for b in [0] + cuts + [n_all] if f0 <= b <= f1]
    if bounds[0] != f0: bounds = [f0] + bounds
    if bounds[-1] != f1: bounds = bounds + [f1]
    contact = [x - f0 for a, b in zip(bounds, bounds[1:]) for x in (a + 6, (a + b) // 2, b - 6)]
    out = {'production': pid, 'window_frames': [f0, f1], 'props': {}}
    for P in N['propositions']:
        aligned = [round(t * FPS) - f0 for t in W['aligned_s']]  # one event-aligned schedule for every proposition and variant
        R = {'evidence': {}, 'links': []}
        for ev in P['evidence']:
            pt = ev_point(S, ev, n_all)
            if pt is None: R['evidence'][ev['id']] = {'occurred': False}; continue
            act = active(S, ev, n_all)[f0:f1]; vis = visible(S, pt, ev['radius'], n_all)[f0:f1]; av = act & vis
            e = {'occurred': bool(act.any()), 'active_s': round(act.sum() / FPS, 2), 'visible_s': round(av.sum() / FPS, 2),
                 'persistent_share': round(float(av[act.argmax():].mean()) if act.any() else 0, 2)}
            if ev['kind'] == 'transition':
                prior = (~act) & vis; e['survival'] = {f'uniform{k}': round(survival_transition(prior, av, k), 2) for k in (4, 8, 16)}
                e['survival']['event_aligned'] = fixed(av, aligned) * float(any(prior[:max(aligned[0], 1)]) or prior.any())
            else:
                e['survival'] = {f'uniform{k}': round(survival_uniform(av, k), 2) for k in (4, 8, 16)}
                e['survival']['event_aligned'] = fixed(av, aligned)
            e['survival']['contact_sheet'] = fixed(av, contact)
            R['evidence'][ev['id']] = e
        tgt = {ev.get('node') for ev in P['evidence']} | {k for ev in P['evidence'] if 'node_prefix' in ev for k in S['nodes'] if k.startswith(ev['node_prefix'])}
        R['links'] = sorted({f"{x['actor']}->{x['target']}" for x in log if x.get('target') in tgt and f0 / FPS - 6 <= x['t'] <= f1 / FPS and x['actor'] != x.get('target')})
        occurred = [k for k, e in R['evidence'].items() if e['occurred']]
        best = {s: max((e['survival'][s] for e in R['evidence'].values() if e.get('occurred')), default=0) for s in ('uniform4', 'uniform8', 'uniform16', 'event_aligned', 'contact_sheet')}
        R['best_survival'] = best
        flags = []
        if not occurred: flags.append('no evidence occurs in the world in this window')
        elif all(R['evidence'][k]['visible_s'] == 0 for k in occurred): flags.append('evidence occurs but is never visible')
        elif best['uniform4'] < 0.5: flags.append(f"evidence visible only briefly: a 4-frame sparse observer finds it with p={best['uniform4']}")
        if P.get('cause') and not R['links'] and not P.get('declared_link') and 'radio' in P['cause'] and P['id'] != 'W1-turn-up': flags.append('declared cause has no logged causal edge to the evidence objects')
        R['flags'] = flags; out['props'][P['id']] = R
    return out


if __name__ == '__main__':
    a = sys.argv; pid = a[1]; log = a[a.index('--log') + 1] if '--log' in a else None
    R = analyse(pid, log)
    for k, v in R['props'].items():
        print(f"{k:20s} best {json.dumps(v['best_survival'])}  links {v['links']}  {'; '.join(v['flags'])}")
    if '--json' in a: json.dump(R, open(a[a.index('--json') + 1], 'w'), indent=1)
