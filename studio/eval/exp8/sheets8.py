#!/usr/bin/env python3
"""Gate 1/2 identification sheets from the v8-objects stills. Close-ups: one tile per object, numbered, in a
shuffled order. Wide: the room with numbered boxes on the five objects (boxes from the camera projection).
Tiles are shown at 640x360: the pixel7 look is its 320x180 frame blown up 2x with nearest neighbour; lowpoly is
native 640x360. Key in runs/sheets-key.json."""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(H, '..', '..'))
sys.path.insert(0, os.path.join(H, '..', 'exp3')); from motion import track
S = json.load(open(os.path.join(ROOT, 'out', 'v8-objects', 'spec.json'))); NF = S['frames']
NAMES = [c for c in S['shot_names']] if 'shot_names' in S else None
PLAN = []
for light in ['night', 'day']:
    for o in ['radio', 'bench', 'ornithopter', 'ledger', 'desk']: PLAN.append((light, 'close-front', o))
    if light == 'night':
        for o in ['radio', 'bench', 'ornithopter']: PLAN.append((light, 'close-side', o))
    PLAN.append((light, 'wide', 'room'))
PTS = {'radio': [0.4, 2.95, 1.2], 'bench': [2.6, -1.05, 0.95], 'ornithopter': [0.1, -0.6, 2.75], 'ledger': [3.3, 2.05, 1.0], 'desk': [-1.6, 1.2, 0.8]}
RAD = {'radio': 0.75, 'bench': 0.9, 'ornithopter': 1.2, 'ledger': 0.9, 'desk': 0.9}


def img(look, i):
    d = {'pixel': ('pixel7-mv', 320, 180), 'lowpoly': ('lowpoly-draft', 640, 360)}[look]
    im = Image.open(os.path.join(ROOT, 'out', 'v8-objects', d[0], f'frame_{2 * i:04d}.png')).convert('RGB')
    return im.resize((d[1], d[2]), Image.NEAREST if look == 'pixel' else Image.LANCZOS).resize((640, 360), Image.NEAREST)


def project(f, p):
    cp = track(S['camera']['pos'], NF)[f]; ct = track(S['camera']['target'], NF)[f]; lens = track(S['camera']['lens'], NF)[f, 0]
    fw = (ct - cp) / np.linalg.norm(ct - cp); rt = np.cross(fw, [0, 0, 1]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
    d = np.array(p) - cp; z = d @ fw; th = 18 / lens; tv = th * 9 / 16
    return 320 + (d @ rt) / z / th * 320, 180 - (d @ up) / z / tv * 180, z, th


def close_sheet(look, light, kind, objs, path, rnd):
    order = objs[:]; rnd.shuffle(order); tiles = []
    for k, o in enumerate(order):
        im = img(look, PLAN.index((light, kind, o))); ImageDraw.Draw(im).rectangle([4, 4, 34, 30], fill=(0, 0, 0)); ImageDraw.Draw(im).text((12, 9), str(k + 1), fill=(255, 255, 0)); tiles.append(im)
    cols = min(3, len(tiles)); rows = (len(tiles) + cols - 1) // cols
    out = Image.new('RGB', (cols * 644 - 4, rows * 364 - 4), (20, 20, 20))
    for k, t in enumerate(tiles): out.paste(t, ((k % cols) * 644, (k // cols) * 364))
    out.save(path); return {str(k + 1): o for k, o in enumerate(order)}


def wide_sheet(look, light, path, rnd):
    i = PLAN.index((light, 'wide', 'room')); im = img(look, i); dr = ImageDraw.Draw(im)
    order = list(PTS); rnd.shuffle(order)
    for k, o in enumerate(order):
        x, y, z, th = project(2 * i, PTS[o]); r = RAD[o] / z / th * 320
        dr.rectangle([x - r, y - r * 0.8, x + r, y + r * 0.8], outline=(255, 255, 0), width=2); dr.rectangle([x - r, y - r * 0.8 - 16, x - r + 16, y - r * 0.8], fill=(0, 0, 0)); dr.text((x - r + 4, y - r * 0.8 - 14), str(k + 1), fill=(255, 255, 0))
    im.save(path); return {str(k + 1): o for k, o in enumerate(order)}


if __name__ == '__main__':
    rnd = random.Random(8); K = {}
    C = {'G1': ('pixel', 'night', 'close-front'), 'G2': ('pixel', 'night', 'close-side'), 'G3': ('pixel', 'day', 'close-front'), 'G4': ('pixel', 'night', 'wide'),
         'G5': ('pixel', 'day', 'wide'), 'G6': ('lowpoly', 'night', 'close-front'), 'G7': ('lowpoly', 'night', 'wide')}
    for g, (look, light, kind) in C.items():
        p = f'/tmp/x8/{g}.png'
        if kind == 'wide': K[g] = {'look': look, 'light': light, 'kind': kind, 'items': wide_sheet(look, light, p, rnd)}
        else:
            objs = ['radio', 'bench', 'ornithopter'] + ([] if kind == 'close-side' else ['ledger', 'desk'])
            K[g] = {'look': look, 'light': light, 'kind': kind, 'items': close_sheet(look, light, kind, objs, p, rnd)}
    json.dump(K, open(os.path.join(H, 'runs', 'sheets-key.json'), 'w'), indent=1); print(json.dumps({g: v['items'] for g, v in K.items()}))
