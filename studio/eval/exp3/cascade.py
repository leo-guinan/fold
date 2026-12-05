#!/usr/bin/env python3
"""The evaluation cascade (Experiment 3, part D). Each level is cheaper than the next; escalate only when the
cheaper level leaves the decision uncertain.

  L0  deterministic: spec validation, timing, event order from the log, motion (motion.py). No model.
  L1  sparse visual: one observer, 12 frames per candidate, flags framing/lighting/legibility defects.
  L2  targeted: one observer per candidate, only the shots that carry the relation in question, one question.
  L3  blind pairwise: candidates side by side on the targeted shots, both orders.
  L4  comprehensive: shot-gated observers with four-state probes, graded (observe3.py, grade3.py).

    python3 cascade.py pack L1 <tag> <lib:label> ...        # sheets for an L1 observer
    python3 cascade.py pack L2 <tag> <lib> <shots>          # e.g. shots 2,3,4
    python3 cascade.py pack L3 <tag> <libX> <libY> <shots>  # both orders
Packs go to /tmp/x3/cascade/<tag>/ with candidate identities replaced by letters; keys in keys.json (not shown).
"""
import json, os, random, shutil, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from observe3 import LIB

C = '/tmp/x3/cascade'; HERE = os.path.dirname(os.path.abspath(__file__))


def sparse(lib, n=12):
    """n tiles spread over the whole film, as one sheet (tiles cut from the per-shot sheets)."""
    meta = json.load(open(os.path.join(LIB, lib, 'meta.json')))
    tiles = []
    for s in meta['shots']:
        im = Image.open(os.path.join(LIB, lib, f"shot_{s['shot']:02d}.png")); cols = min(6, s['frames'])
        w = (im.width - (cols - 1) * 4) // cols; rows = (s['frames'] + cols - 1) // cols; h = (im.height - (rows - 1) * 4) // rows
        for k in range(s['frames']): tiles.append(im.crop(((k % cols) * (w + 4), (k // cols) * (h + 4), (k % cols) * (w + 4) + w, (k // cols) * (h + 4) + h)))
    pick = [tiles[round(i * (len(tiles) - 1) / (n - 1))] for i in range(n)]
    w, h = pick[0].size; S = Image.new('RGB', (4 * w + 12, 3 * h + 8), (24, 24, 24))
    for k, t in enumerate(pick): S.paste(t, ((k % 4) * (w + 4), (k // 4) * (h + 4)))
    return S


def pack(level, tag, args):
    d = os.path.join(C, tag); shutil.rmtree(d, ignore_errors=True); os.makedirs(d); keys = {}
    if level == 'L1':
        libs = args[:]; random.Random(tag).shuffle(libs)
        for i, lib in enumerate(libs):
            lab = 'XYZW'[i]; sparse(lib).save(os.path.join(d, f'film_{lab}.png')); keys[lab] = lib
    elif level == 'L2':
        lib, shots = args[0], [int(x) for x in args[1].split(',')]
        for k in shots: shutil.copy(os.path.join(LIB, lib, f'shot_{k:02d}.png'), os.path.join(d, f'part_{shots.index(k) + 1}.png'))
        keys['film'] = lib
    elif level == 'L3':
        a, b, shots = args[0], args[1], [int(x) for x in args[2].split(',')]
        for order, (x, y) in (('AB', (a, b)), ('BA', (b, a))):
            for lab, lib in (('X', x), ('Y', y)):
                os.makedirs(os.path.join(d, order, lab))
                for j, k in enumerate(shots, 1): shutil.copy(os.path.join(LIB, lib, f'shot_{k:02d}.png'), os.path.join(d, order, lab, f'part_{j}.png'))
            keys[order] = {'X': x, 'Y': y}
    json.dump(keys, open(os.path.join(C, f'.keys-{tag}.json'), 'w')); print(d, keys if level != 'L1' else '(keys hidden)')


if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'pack': pack(a[2], a[3], a[4:])
