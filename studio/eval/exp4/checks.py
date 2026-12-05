#!/usr/bin/env python3
"""Compiled directing checks (Experiment 4, part 6): findings from the directing knowledge base that were validated
well enough to run as deterministic checks before any observer is commissioned. Each check names the knowledge
entry it compiles, its threshold and where the threshold came from. None of them judges taste; they flag
conditions that earlier experiments tied to failures, for a director (or the router) to act on.

    python3 checks.py <production-id> [--cause agent:object:channel ...]

Checks
  dwell             reveal-pan-to-link-objects        a shot's final subject settled < 1.0 s (fail) / < 1.5 s (caution)
  velocity          fixing-motion-flags...            pan > hfov/3 per s (judder risk); > hfov/7 (7-second rule, caution)
  roll              (new)                             camera roll beyond 3 deg, or changing faster than 10 deg/s
  aliasing          observer-sampling-aliasing         periodic channel invisible at the observers' sampling step
  beat_response     effect-onset-at-the-beat          picture does not answer the kick within BT.1359 (needs a render)
  cause_precedes    cause-before-effect-two-shot      an intended agent acts (reach) within 1.5 s before the effect,
                                                      within 1.3 m of the object (arm's reach plus the object's depth)
"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'exp3'))
from motion import analyse, track

FPS = 24


def roll(S):
    r = np.degrees(track(S['camera']['roll'], S['frames'])[:, 0]) if 'roll' in S['camera'] else np.zeros(S['frames'])
    rate = np.abs(np.diff(r)) * FPS
    out = []
    if np.abs(r).max() > 3: out.append(f'camera roll reaches {np.abs(r).max():.1f} deg (frames {np.where(np.abs(r) > 3)[0][[0, -1]].tolist()})')
    if len(rate) and rate.max() > 10: out.append(f'camera roll changes at up to {rate.max():.1f} deg/s')
    return out


def cause_precedes(S, agent, obj, channel, reach_m=1.3, window_s=1.5):
    nodes = S['nodes']
    if agent not in nodes or obj not in nodes: return [f'{agent} or {obj} not in this film']
    v = track(nodes[obj]['ch'][channel], S['frames'])[:, 0]
    onsets = [f for f in range(1, len(v)) if v[f] > 0.05 and v[f - 1] <= 0.05]
    if not onsets: return [f'{obj}.{channel} never switches on']
    reach = track(nodes[agent]['ch']['ch.reach'], S['frames'])[:, 0]; pos = track(nodes[agent]['ch']['pos'], S['frames']); op = track(nodes[obj]['ch']['pos'], S['frames'])
    out = []
    for f in onsets:
        lo = max(f - round(window_s * FPS), 0); d = np.linalg.norm(pos[f, :2] - op[f, :2])
        if reach[lo:f + 1].max() < 0.5 or d > reach_m:
            out.append(f'{obj} switches on at {f / FPS:.2f}s with no {agent} action within {window_s}s and {reach_m} m (reach {reach[lo:f + 1].max():.2f}, distance {d:.2f} m)')
    return out


def beat_response(pid):
    for f in sorted(os.listdir(os.path.join(HERE, '..', 'runs'))):
        if not f.startswith('technical'): continue
        for r in json.load(open(os.path.join(HERE, '..', 'runs', f)))['conditions']:
            src = r.get('source') or ''
            if r['condition'] and (src.startswith(pid + '/') or r['condition'] in ('FL-lowpoly',) and pid == 'first-light'):
                m = r['checks'][4]
                return [] if m['pass'] else [f"picture answers the kick: {m['measured']['bt1359']} ({m['measured']['sound_advanced_ms']} ms)"]
    return ['beat response not measured: render, then run technical.py']


def run(pid, causes=()):
    S = json.load(open(os.path.join(ROOT, 'out', pid, 'spec.json'))); M = analyse(S)
    F = {'dwell': [f for f in M['flags'] if 'dwell' in f], 'velocity': [f for f in M['flags'] if 'pan' in f or 'judder' in f or 'discontinuity' in f],
         'roll': roll(S), 'aliasing': [f for f in M['flags'] if 'aliased' in f], 'beat_response': beat_response(pid),
         'cause_precedes': [x for c in causes for x in cause_precedes(S, *c.split(':'))]}
    return {'production': pid, 'findings': F, 'clean': not any(F.values())}


if __name__ == '__main__':
    a = sys.argv; causes = [x for i, x in enumerate(a) if i > 0 and a[i - 1] == '--cause']
    R = run(a[1], causes)
    for k, v in R['findings'].items(): print(f'{k:15s}', 'ok' if not v else '; '.join(v))
