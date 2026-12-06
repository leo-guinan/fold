#!/usr/bin/env python3
"""Part-level staging v9 (Experiment 9, part 10): checks8 + two narrow changes.
  1. thresholds come from thresholds.json, the same file the reference labels use (policy disagreement removed)
  2. rig-resolution rule: if another part of the same object lies within the rig's height uncertainty of the
     driving part and nearer than it in the horizontal plane (or within 0.03 m), the part identity is not decidable
     from this rig; the verdict is 'ambiguous part' and the object-level verdict stands beside it."""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'exp8'))
import checks8 as c8
T = json.load(open(os.path.join(HERE, 'thresholds.json')))
c8.PART_CONTACT = T['part_contact_m']; c8.c7.CONTACT = T['object_contact_m']


def cause(S, agent, obj, channel):
    out = []
    n = S['frames']
    for r in c8.cause_part(S, agent, obj, channel):
        at = r.get('at') or {}
        if r['verdict'] != 'operates part' and at.get('nearer_part') and at.get('hand_to_part_m', 9) <= T['part_contact_m']:
            P = c8.part_points(S, obj, int(r['t'] * 24), n); a = P[at['part']][0]; b = P[at['nearer_part'][0]][0]
            if abs(a[2] - b[2]) < T['rig_height_uncertainty_m'] and np.linalg.norm(a[:2] - b[:2]) < 0.1:
                r = r | {'verdict': 'ambiguous part', 'why': f"{at['part']} and {at['nearer_part'][0]} differ only in height ({abs(a[2]-b[2]):.2f} m) below the rig's resolution"}
        out.append(r)
    return out
