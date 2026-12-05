#!/usr/bin/env python3
"""Camera-placement check for the workshop: flags frames where the camera is inside a wall (left/right wall,
back wall) or above the beams. The front (-y) is open like a stage, so cameras may stand there.
    python3 inroom.py <production>"""
import json, sys, os
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'exp3')); from motion import track
S = json.load(open(f'studio/out/{sys.argv[1]}/spec.json')); n = S['frames']; P = track(S['camera']['pos'], n)
cuts = [0] + [round(c * 24) for c in S['cuts']] + [n]; bad_any = False
for i in range(len(cuts) - 1):
    p = P[cuts[i]:cuts[i + 1]]; bad = (np.abs(p[:, 0]) > 4.85) | (p[:, 1] > 3.35) | (p[:, 2] > 3.4) | (p[:, 2] < 0.15)
    if bad.any(): bad_any = True; print('shot', i + 1, 'camera in a wall or above the beams in', int(bad.sum()), 'frames, e.g.', np.round(p[bad][0], 2))
print('camera placement:', 'problems above' if bad_any else 'ok')
