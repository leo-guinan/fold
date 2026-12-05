#!/usr/bin/env python3
"""C4 technical checks on the window (shots 8-13) of a variant: L0 flags (motion.py) on those shots, cameras in the
room (exp5 inroom.py), frame continuity on the rendered frames (checks6.frame_continuity), and mean luma per shot
against the A window's darkest shot.   python3 tech6.py <production-id>"""
import json, os, sys, subprocess
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'exp3'))
from checks6 import frame_continuity
from motion import analyse
from sheets import keys, FPS, F0, F1


def frames(pid):
    S = json.load(open(os.path.join(ROOT, 'out', pid, 'spec.json'))); K = keys(pid)
    cuts = [0] + [round(c * FPS) for c in S['cuts']] + [S['frames']]; out = []
    for f in range(F0, F1):
        s = next(i for i in range(1, len(cuts)) if cuts[i] > f)
        out.append((s, np.asarray(Image.open(os.path.join(ROOT, 'cache', 'renders', K[s], f'frame_{f - cuts[s - 1]:04d}.png')).convert('L'))))
    return S, out


def run(pid):
    S, fr = frames(pid); M = analyse(S)
    l0 = [f for f in M['flags'] if any(f'shot {k} ' in f or f'shot {k}:' in f for k in range(8, 14))]
    room = subprocess.run(['python3', os.path.join(ROOT, 'eval', 'exp5', 'inroom.py'), pid], capture_output=True, text=True, cwd=os.path.dirname(ROOT)).stdout.strip().splitlines()[-1:]
    flash = frame_continuity([x for _, x in fr])
    luma = {}
    for s, x in fr: luma.setdefault(s, []).append(float(x.mean()))
    luma = {s: round(sum(v) / len(v), 1) for s, v in luma.items()}
    return {'production': pid, 'L0_flags': l0, 'inroom': room, 'frame_continuity_flags': flash, 'luma_by_shot': luma}


if __name__ == '__main__':
    R = run(sys.argv[1]); json.dump(R, open(os.path.join(HERE, 'runs', f'tech-{sys.argv[1]}.json'), 'w'), indent=1); print(json.dumps(R))
