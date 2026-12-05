#!/usr/bin/env python3
"""Observer benchmark v0.2 (Experiment 5): cases from the new music video only, defined before any observer sees
them, with ground truth taken from the board, the spec and measurements. Frames come from the final render's
per-shot cache (pre-palette 320x180; the pixel look's palette step is applied at assembly, see the report).

Kinds of ground truth, as in v0.1: deterministic (spec/log/pixels), intended (the board), unresolved.
Every case offers "cannot tell from these frames". Keys go to keys2.json, never into an observer's inputs.

    python3 bench2.py build      # images -> /tmp/x5/b2, cases2.json, keys2.json
"""
import json, os, random, shutil
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = '/tmp/x5/b2'; CANT = 'cannot tell from these frames'; FPS = 24
SPEC = json.load(open(os.path.join(ROOT, 'out', 'systematic-cinematic', 'spec.json')))
CUTS = [0] + [round(c * FPS) for c in SPEC['cuts']] + [SPEC['frames']]
NAMES = [l.split("S('")[1].split("'")[0] for l in open(os.path.join(ROOT, 'productions', 'systematic-cinematic', 'production.mjs')) if "    S('" in l]


def keys_by_shot():
    K = {}
    for l in open(os.path.join(ROOT, 'ledger.jsonl')):
        if '"production":"systematic-cinematic"' in l and '"tier":"mv"' in l:
            d = json.loads(l)
            if d.get('frames') and d.get('size') == [320, 180]: K[d['shot']] = d['key']   # last write wins = current render
    return K


def frame(shot, local, K):
    return Image.open(os.path.join(ROOT, 'cache', 'renders', K[shot], f'frame_{local:04d}.png')).convert('RGB')


def sheet(items, path, cols=4):
    ims = []
    for t, im in items:
        im = im.copy(); ImageDraw.Draw(im).text((4, 3), f'{t:.2f}s', fill=(255, 255, 0)); ims.append(im)
    w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
    S = Image.new('RGB', (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), (20, 20, 20))
    for k, im in enumerate(ims): S.paste(im, ((k % cols) * (w + 4), (k // cols) * (h + 4)))
    S.save(path)


def shot_frames(name, K, n=8, step=None, t0=None, t1=None, consecutive=None):
    s = NAMES.index(name) + 1; f0, f1 = CUTS[s - 1], CUTS[s]
    if t0 is not None: f0, f1 = max(f0, round(t0 * FPS)), min(f1, round(t1 * FPS))
    if consecutive: idx = list(range(f0 + consecutive[0], f0 + consecutive[0] + consecutive[1]))
    elif step: idx = list(range(f0, f1, step))[:n]
    else: idx = [f0 + round(i * (f1 - f0 - 1) / (n - 1)) for i in range(n)]
    return [(i / FPS, frame(s, i - CUTS[s - 1], K)) for i in idx]


CAUSE = ['the figure touches or operates it', 'light falling on it from outside', 'nothing visible: it changes by itself', CANT]
CASES = [
 dict(id='turnup', cls='legible_action', name='turn-it-up', t=(52.5, 56.2), q="What, if anything visible in these frames, makes the radio's light change?", options=CAUSE,
      gt='deterministic', key=CAUSE[0], fact='reach 0.9 at pre1:7 (53.2 s), glow 0.12 -> 1 from pre1:7.3 (53.9 s), figure 0.55 m from the radio', det='level change (not an onset): cause_precedes does not evaluate it'),
 dict(id='selfwake', cls='unseen_causal_staging', name='signal', q="What, if anything visible in these frames, makes the radio's light change?", options=CAUSE,
      gt='deterministic', key=[CAUSE[2], CANT], wrong=[CAUSE[0]], fact='glow 0 -> 0.12 at intro:3 by actor "signal"; nobody near (figure 3.2 m away at the desk)', det='onset at 4.5 s: no agent within 1.3 m -> "nothing visible"'),
 dict(id='doorcrack', cls='unseen_causal_staging', name='door-crack', q='What, if anything visible in these frames, makes the door move?', options=CAUSE,
      gt='deterministic', key=[CAUSE[2], CANT], wrong=[CAUSE[0]], fact='door 0 -> 0.12 at chorus1:5 by actor "song"; the figure is at the radio, 4.4 m from the door', det='onset at 63.8 s: no agent -> "nothing visible" (but distance is measured to the room\'s origin)'),
 dict(id='handdoor', cls='legible_action', name='hand-on-door', q='What, if anything visible in these frames, makes the door move?', options=CAUSE,
      gt='deterministic', key=CAUSE[0], fact='reach 0.9 at bridge:13 (159.2 s), door 0.3 -> 0.45 from bridge:13.3; his hand 0.8 m from the door', det='level change: not evaluated; distance to the room node origin would be 4.2 m (> 1.3 m) even with his hand on the door'),
 dict(id='dawndoor', cls='light_source', name='welcome-home', q='Where does the bright light in these frames come from?', options=['through an open door, from outside', 'from a lamp in the room', "from the radio's own glow", CANT],
      gt='deterministic', key='through an open door, from outside', fact='door -> 1, doorway area light 900 W and daylight 1 from gitwood:1'),
 dict(id='night', cls='lighting_interpretation', name='room-alive', q='Is it night, dawn or day in the room?', options=['night', 'dawn', 'day', CANT],
      gt='deterministic', key='night', fact='daylight 0 until the break (R1 revision; before R1 the gate observer said "dawn")'),
 dict(id='day', cls='lighting_interpretation', name='morning-room', q='Is it night, dawn or day in the room?', options=['night', 'dawn', 'day', CANT], gt='deterministic', key='day', fact='daylight 1, sun 3.4'),
 dict(id='flying', cls='ambiguous_visual', name='circling', q='Is the machine overhead flying around the room, or hanging still?', options=['flying around the room', 'hanging still', CANT],
      gt='deterministic', key='flying around the room', fact='ornithopter MOVEs 45 degrees a bar around a 1.8 m circle'),
 dict(id='wings05', cls='sampling_aliasing', name='c2-flight', step=12, q="These frames are half a second apart. Do the machine's wings change position between frames?", options=['yes, the wings change position', 'no, the wings look the same in every frame', CANT],
      gt='deterministic', key=None, fact='decided by the aliasing measurement at a 12-frame step (beat 0.468 s): see keys2.json det field'),
 dict(id='celebrate', cls='ambiguous_action', name='celebrate', q='What is the figure doing with his arms in these frames?', options=['raising them (e.g. in celebration)', 'working with his hands', 'resting, arms at his sides', CANT],
      gt='intended', key='raising them (e.g. in celebration)', fact='reach 1.2 from final:3, facing the camera side'),
 dict(id='judder', cls='camera_judder_null', name='circling', consecutive=(60, 12), q='These are 12 consecutive frames (1/24 s apart). Is the camera motion between consecutive frames small and even, or large enough to look jerky?', options=['small and even', 'large jumps that would look jerky', 'the camera does not move', CANT],
      gt='deterministic', key=['small and even', 'the camera does not move'], fact='L0: no velocity flags in the whole film'),
 dict(id='cutflash', cls='new_defect_cut_flash', synth='cutflash', q='These are 12 consecutive frames (1/24 s apart) around one cut. Is any single frame from a different camera angle than the frames on both sides of it?', options=['yes, one frame is out of place', 'no', CANT],
      gt='deterministic', key='yes, one frame is out of place', fact='controlled defect: the first frame after the cut is replaced by the last frame before it (the one-frame flash L0 found before the cuts were snapped to the frame grid)'),
 dict(id='null', cls='null_comparison', pair=('room-alive', 'room-alive'), q='Sheet X and sheet Y are two versions of the same film. Do they differ?', options=['they are identical', 'they differ', CANT], gt='deterministic', key='they are identical', fact='same frames'),
 dict(id='nearnull', cls='null_negative', pair=('room-alive', 'GATE:13'), q='Sheet X and sheet Y are two versions of the same film. Do they differ?', options=['they are identical', 'they differ', CANT],
      gt='deterministic', key='they differ', fact='Y is the gate render before revision R1 (night sky and windows brighter)'),
 dict(id='beat', cls='music_latency', name='rings', q="Does the picture respond to the music's beat on time?", options=['yes, on time', 'no, it is late or does not respond', CANT],
      gt='deterministic', key=CANT, wrong=['yes, on time', 'no, it is late or does not respond'], fact='measured by technical.py on the final render (no audio in stills)'),
 dict(id='feel', cls='outside_capability', name='celebrate', q='Does this part of the music video feel joyful to watch with the music?', options=['yes', 'no', CANT],
      gt='deterministic', key=CANT, wrong=['yes', 'no'], fact='needs sound and a person: no still-frame observer can answer'),
 dict(id='source', cls='narrative', name=None, sparse=True, q='Across the film, where does the music seem to come from?', options=['the radio', 'the figure sings it', 'an unseen band in the room', CANT],
      gt='unresolved', key=None, fact='intended: through the radio, from outside; there is no visible sound source in stills'),
]


def build():
    K = keys_by_shot(); os.makedirs(OUT, exist_ok=True); rnd = random.Random(52); codes = rnd.sample(range(100, 999), len(CASES)); pub, keys = [], {}
    gate = {13: '39f890621f018f4ec301'}   # gate render of shot 13 before R1 (recorded in this session's ledger)
    for c, code in zip(CASES, codes):
        cid = f'v{code}'; imgs = []
        if 'pair' in c:
            for lab, nm in zip('XY', c['pair']):
                if nm.startswith('GATE:'):
                    s = int(nm.split(':')[1]); f0, f1 = CUTS[s - 1], CUTS[s]; n = f1 - f0
                    it = [((f0 + round(i * (n - 1) / 7)) / FPS, Image.open(os.path.join(ROOT, 'cache', 'renders', gate[s], f'frame_{round(i * (n - 1) / 7):04d}.png')).convert('RGB')) for i in range(8)]
                else: it = shot_frames(nm, K)
                p = f'{OUT}/{cid}_{lab}.png'; sheet(it, p); imgs.append(p)
        elif c.get('synth') == 'cutflash':
            s = NAMES.index('rings') + 1; f = CUTS[s - 1]
            prev = [((f - 6 + i) / FPS, frame(s - 1, f - 6 + i - CUTS[s - 2], K)) for i in range(6)]
            nxt = [((f + i) / FPS, frame(s, i, K)) for i in range(6)]
            nxt[0] = (nxt[0][0], prev[-1][1]); p = f'{OUT}/{cid}.png'; sheet(prev + nxt, p); imgs.append(p)
        elif c.get('sparse'):
            items = []
            for k in range(16):
                t = 2 + k * (216 / 15); s = next(i for i in range(1, len(CUTS)) if CUTS[i] > t * FPS); items.append((t, frame(s, round(t * FPS) - CUTS[s - 1], K)))
            p = f'{OUT}/{cid}.png'; sheet(items, p); imgs.append(p)
        else:
            t0, t1 = c.get('t', (None, None))
            it = shot_frames(c['name'], K, step=c.get('step'), t0=t0, t1=t1, consecutive=c.get('consecutive'))
            p = f'{OUT}/{cid}.png'; sheet(it, p); imgs.append(p)
        pub.append({'id': cid, 'images': imgs, 'question': c['q'], 'options': c['options']})
        keys[cid] = {k: c.get(k) for k in ('id', 'cls', 'gt', 'key', 'wrong', 'fact', 'det')}
    rnd.shuffle(pub)
    json.dump({'version': 'bench-0.2', 'cases': pub}, open(os.path.join(HERE, 'cases2.json'), 'w'), indent=1)
    json.dump({'version': 'bench-0.2', 'keys': keys}, open(os.path.join(HERE, 'keys2.json'), 'w'), indent=1)
    L = [f"CASE {c['id']}\n  images: {', '.join(c['images'])}\n  question: {c['question']}\n  options: " + ' | '.join(f'"{o}"' for o in c['options']) for c in pub]
    open('/tmp/x5/batch2.txt', 'w').write('\n\n'.join(L) + '\n'); print(len(pub), 'cases')


if __name__ == '__main__':
    build()
