#!/usr/bin/env python3
"""Exp7 sheets: frames are the ASSEMBLED pixel7 frames (after the palette step, i.e. what a person sees), reduced
to 320x180 with nearest-neighbour. (Exp5/6 used pre-palette cache frames; the vocabulary is a colour, so the
palette step matters here.) Random sheet ids; key in runs/sheets-key.json."""
import json, os, random
from PIL import Image, ImageDraw
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
def fr(scene, f): return Image.open(os.path.join(ROOT, 'out', f'v7-{scene}', 'pixel7-mv', f'frame_{f:04d}.png')).convert('RGB').resize((320, 180), Image.NEAREST)
def sheet(scene, idx, path, cols=4):
    ims = []
    for f in idx:
        im = fr(scene, f); ImageDraw.Draw(im).text((4, 3), f'{f / 24:.2f}s', fill=(255, 255, 0)); ims.append(im)
    rows = (len(ims) + cols - 1) // cols; S = Image.new('RGB', (cols * 324 - 4, rows * 184 - 4), (20, 20, 20))
    for k, im in enumerate(ims): S.paste(im, ((k % cols) * 324, (k // cols) * 184))
    S.save(path)
if __name__ == '__main__':
    rnd = random.Random(7); key = {}; nid = lambda: f's{rnd.randrange(100, 999)}'
    for v in 'ABCN':
        for st, idx in {'sparse4': [int((i + 0.5) * 72) for i in range(4)], 'dense12': [int((i + 0.5) * 24) for i in range(12)]}.items():
            s = nid(); sheet(f'radio-{v}', idx, f'/tmp/x7/{s}.png'); key[s] = {'kind': 'cold', 'variant': v, 'strategy': st, 'frames': idx}
    for sc, n in [('demo-rel', 192), ('demo-unr', 192), ('transfer', 240)]:
        s = nid(); sheet(sc, [int((i + 0.5) * n / 8) for i in range(8)], f'/tmp/x7/{s}.png'); key[s] = {'kind': sc, 'frames': 'dense8'}
    json.dump(key, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'runs', 'sheets-key.json'), 'w'), indent=1); print(key)
