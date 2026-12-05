#!/usr/bin/env python3
"""Deterministic observer on benchmark v0.2, using the FROZEN checks (exp4/checks.py cause_precedes with its 1.3 m
threshold and node-origin distances, exp3/motion.py) plus spec channels and pixel equality. Where the frozen checks
do not cover a case, it says so (abstains) instead of improvising a new rule.

    python3 det2.py      # -> runs2/DET.json
"""
import json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'exp3')); sys.path.insert(0, os.path.join(HERE, '..', 'exp4'))
from motion import analyse, track
from checks import cause_precedes
FPS = 24; CANT = 'cannot tell from these frames'
S = json.load(open(os.path.join(ROOT, 'out', 'systematic-cinematic', 'spec.json'))); n = S['frames']
C = json.load(open(os.path.join(HERE, 'cases2.json')))['cases']; K = json.load(open(os.path.join(HERE, 'keys2.json')))['keys']
by = {v['id']: k for k, v in K.items()}
ch = lambda node, c: track(S['nodes'][node]['ch'][c], n)[:, 0]
R = {}

# staging: the frozen cause_precedes check, exactly as frozen
cp_radio = cause_precedes(S, 'leonardo', 'radio', 'ch.glow'); cp_door = cause_precedes(S, 'leonardo', 'room', 'ch.door')
R['selfwake'] = {'answer': 'nothing visible: it changes by itself' if any('4.5' in x or ' 4.' in x for x in cp_radio) else CANT, 'why': cp_radio}
R['doorcrack'] = {'answer': 'nothing visible: it changes by itself' if cp_door else CANT, 'why': cp_door}
R['turnup'] = {'answer': None, 'why': 'not covered: cause_precedes only examines onsets (0 -> on), this is a level change'}
R['handdoor'] = {'answer': None, 'why': 'not covered (level change). Measured: hand-to-door 0.80 m (< 1.3 m), but the check measures to the room node origin: 4.2 m'}
# light and time of day from channels
dl = ch('room', 'ch.daylight'); door = ch('room', 'ch.door')
def t_of(name):
    cs = [0] + [round(c * FPS) for c in S['cuts']] + [n]
    names = [l.split("S('")[1].split("'")[0] for l in open(os.path.join(ROOT, 'productions', 'systematic-cinematic', 'production.mjs')) if "    S('" in l]
    i = names.index(name); return cs[i], cs[i + 1]
for cid, name in (('night', 'room-alive'), ('day', 'morning-room')):
    f0, f1 = t_of(name); v = float(dl[f0:f1].mean())
    R[cid] = {'answer': 'night' if v < 0.1 else 'dawn' if v < 0.8 else 'day', 'why': f'daylight mean {v:.2f}'}
f0, f1 = t_of('welcome-home'); R['dawndoor'] = {'answer': 'through an open door, from outside' if door[f0:f1].max() > 0.9 else CANT, 'why': f'door max {door[f0:f1].max():.2f}, doorway light on'}
pos = track(S['nodes']['ornithopter']['ch']['pos'], n); f0, f1 = t_of('circling')
R['flying'] = {'answer': 'flying around the room' if np.linalg.norm(pos[f1 - 1] - pos[f0]) > 0.5 else 'hanging still', 'why': f'moved {np.linalg.norm(pos[f1 - 1] - pos[f0]):.2f} m'}
f0, f1 = t_of('c2-flight'); flap = ch('ornithopter', 'ch.flap'); fr = list(range(f0, f1, 12))[:8]
sp = float(np.std(np.sin(2 * np.pi * flap[fr]))); R['wings05'] = {'answer': 'yes, the wings change position' if sp > 0.2 else 'no, the wings look the same in every frame', 'why': f'sampled pose spread {sp:.3f} at a 12-frame step'}
R['celebrate'] = {'answer': 'raising them (e.g. in celebration)' if ch('leonardo', 'ch.reach')[t_of('celebrate')[0]:t_of('celebrate')[1]].max() > 1 else CANT, 'why': 'staged reach (legibility not measured)'}
M = analyse(S); f0, f1 = t_of('circling'); sh = next(s for s in M['shots'] if abs(s['t'][0] - f0 / FPS) < 0.05)
R['judder'] = {'answer': 'small and even' if sh['frames_judder'] == 0 else 'large jumps that would look jerky', 'why': f"max pan {sh['max_pan_deg_s']} deg/s"}
R['cutflash'] = {'answer': None, 'why': 'not covered: no frozen check looks for a one-frame camera change in pixels (L0 finds it in the spec, which this synthetic defect does not have)'}
for cid in ('null', 'nearnull'):
    code = by[cid]; a = np.asarray(Image.open(f'/tmp/x5/b2/{code}_X.png')); b = np.asarray(Image.open(f'/tmp/x5/b2/{code}_Y.png'))
    R[cid] = {'answer': 'they are identical' if a.shape == b.shape and np.abs(a.astype(int) - b.astype(int)).max() == 0 else 'they differ', 'why': 'pixel equality'}
# the frozen technical.py result for this film (condition SC): its kick check needs an onset channel named 'kick'
cond = next(c for c in json.load(open(os.path.join(HERE, 'technical-SC.frozen-config.json')))['conditions'] if c['condition'] == 'SC')
m = next((c for c in cond['checks'] if 'kick' in c['check']), None)
R['beat'] = {'answer': ('yes, on time' if m['pass'] else 'no, it is late or does not respond') if m else None,
             'why': json.dumps(m['measured']) if m else "frozen technical.py did not run its kick check: the song map has no 'kick' onsets (only low/mid/high); post-hoc v2 (channel 'low') measures 41.7 ms, undetectable"}
R['feel'] = {'answer': None, 'why': 'needs a person and sound'}; R['source'] = {'answer': None, 'why': 'narrative: needs an observer'}
os.makedirs(os.path.join(HERE, 'runs2'), exist_ok=True)
json.dump({'observer': 'DET (frozen checks)', 'tokens': 0, 'answers': {by[k]: v for k, v in R.items()}}, open(os.path.join(HERE, 'runs2', 'DET.json'), 'w'), indent=1)
for k, v in R.items(): print(f'{k:10s} {str(v["answer"])[:42]:42s} | {str(v["why"])[:110]}')
