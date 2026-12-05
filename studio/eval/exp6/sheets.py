#!/usr/bin/env python3
"""Observation sheets (Experiment 6, part 4/6): the window (shots 8-13) of each variant under each registered sampling
strategy, from the per-shot render cache (pre-palette 320x180, as in Exp5). One sheet per (variant, strategy); each
goes to its own fresh observer. Sheet ids are random; the key is in runs/sheets-key.json, never in an observer's input.

    python3 sheets.py   -> /tmp/x6/<id>.png, runs/sheets-key.json, /tmp/x6/questions.txt
"""
import json, os, random
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); FPS = 24
N = json.load(open(os.path.join(HERE, 'narrative.json')))['window']
F0, F1 = round(N['from_s'] * FPS), round(N['to_s'] * FPS); L = F1 - F0
PROD = {'A': 'systematic-cinematic', 'B': 'sc-persist-b', 'C': 'sc-persist-c'}
STRAT = {'sparse4_a': [F0 + int((0.25 + i) * L / 4) for i in range(4)], 'sparse4_b': [F0 + int((0.75 + i) * L / 4) for i in range(4)],
         'event5': [round(t * FPS) for t in N['aligned_s']], 'dense16': [F0 + int((0.5 + i) * L / 16) for i in range(16)]}


def keys(pid):
    K = {}
    for l in open(os.path.join(ROOT, 'ledger.jsonl')):
        if f'"production":"{pid}"' in l and '"tier":"mv"' in l:
            d = json.loads(l)
            if d.get('frames') and d.get('size') == [320, 180]: K[d['shot']] = d['key']
    return K


def frame(pid, f, K, S):
    cuts = [0] + [round(c * FPS) for c in S['cuts']] + [S['frames']]
    s = next(i for i in range(1, len(cuts)) if cuts[i] > f)
    return Image.open(os.path.join(ROOT, 'cache', 'renders', K[s], f'frame_{f - cuts[s - 1]:04d}.png')).convert('RGB')


def sheet(items, path, cols=4):
    ims = []
    for t, im in items:
        im = im.copy(); ImageDraw.Draw(im).text((4, 3), f'{t:.2f}s', fill=(255, 255, 0)); ims.append(im)
    w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
    out = Image.new('RGB', (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), (20, 20, 20))
    for k, im in enumerate(ims): out.paste(im, ((k % cols) * (w + 4), (k // cols) * (h + 4)))
    out.save(path)


QUESTIONS = """Answer each question about the frames you just described. Choose exactly one option, copied verbatim, and give a confidence from 0 to 1.
Q1. Does the figure switch on or turn up the radio? Options: yes | no | cannot tell from these frames
Q2. Does a signal travel from the radio to other objects in the room? Options: yes | no | cannot tell from these frames
Q3. Does the workshop change from still to active during these frames (things starting to move or light up)? Options: yes | no | cannot tell from these frames
Q4. If things in the room change, what is the source of the change? Options: the radio | the figure | the door or outside light | they change by themselves | nothing changes | cannot tell from these frames
Q5. Does the figure open the door? Options: yes | no | cannot tell from these frames
Q6. Does the figure operate the flying machine or the gears? Options: yes | no | cannot tell from these frames
"""

if __name__ == '__main__':
    rnd = random.Random(6); key = {}
    for v, pid in PROD.items():
        S = json.load(open(os.path.join(ROOT, 'out', pid, 'spec.json'))); K = keys(pid)
        for st, idx in STRAT.items():
            sid = f's{rnd.randrange(100, 999)}'
            while sid in key: sid = f's{rnd.randrange(100, 999)}'
            sheet([(f / FPS, frame(pid, f, K, S)) for f in idx], f'/tmp/x6/{sid}.png'); key[sid] = {'variant': v, 'strategy': st, 'frames': idx}
    json.dump(key, open(os.path.join(HERE, 'runs', 'sheets-key.json'), 'w'), indent=1)
    open('/tmp/x6/questions.txt', 'w').write(QUESTIONS); print(key.keys())
