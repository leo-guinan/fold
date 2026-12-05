#!/usr/bin/env python3
"""Observer benchmark v0.1 (Experiment 4): cases built only from existing renders, logs and evaluations.

Each case is one question about a small set of frames, answered by choosing one option (every case offers
"cannot tell from these frames"). Answer keys live in keys.json, never in an observer's inputs. Ground truth is
labelled by kind:
  deterministic   from the scene spec, event log or pixel measurements (exact)
  intended        what the film was built to show (the board), where it may or may not be visible
  consensus       agreement of earlier blind model observers/judges (provisional, not human truth)
  unresolved      earlier evidence conflicts or is a single judgement; scored for agreement only
For deterministic cases the option a still-frame observer *should* give can differ from the hidden fact
(e.g. a 0.5 s sample of beating wings shows one pose): `observer_should` records that, and `fact` the truth.

    python3 bench.py build      # images -> /tmp/x4/bench/<case>.png, questions -> cases.json, keys -> keys.json
"""
import json, os
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = '/tmp/x4/bench'; HERE = os.path.dirname(os.path.abspath(__file__))
CANT = 'cannot tell from these frames'


def frames(prod, tier, ts=None, fr=None):
    d = os.path.join(ROOT, 'out', prod, f'lowpoly-{tier}'); fps = 24
    idx = fr if fr is not None else [round(t * fps) for t in ts]
    return [(i / fps, os.path.join(d, f'frame_{i:04d}.png')) for i in idx]


def sheet(items, path, cols=4, w=320):
    ims = []
    for t, f in items:
        im = Image.open(f).convert('RGB'); im = im.resize((w, round(im.height * w / im.width)))
        ImageDraw.Draw(im).text((6, 4), f'{t:.2f}s', fill=(255, 255, 0)); ims.append(im)
    h = ims[0].height; rows = (len(ims) + cols - 1) // cols
    S = Image.new('RGB', (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), (20, 20, 20))
    for k, im in enumerate(ims): S.paste(im, ((k % cols) * (w + 4), (k // cols) * (h + 4)))
    S.save(path)


def rng(a, b, n): return [a + (b - a) * i / (n - 1) for i in range(n)]


CASES = [
 # --- causal attribution (radio waking) ---
 dict(id='ca-B', cls='legible_action', split='dev', src=('first-light-dc', 'draft', rng(7.6, 9.4, 8)),
      q='What, if anything visible in these frames, makes the radio (the wooden box with an antenna) light up?',
      options=['the figure touches or operates it', 'light falling on it from outside', 'nothing visible: it lights up by itself', CANT],
      gt='deterministic', fact='the figure reaches it at 7.99 s; it lights at 8.61 s', key='the figure touches or operates it', consensus='6/6 Exp3 L4 observers'),
 dict(id='ca-C', cls='legible_action', split='heldout', src=('first-light-cc', 'draft', rng(7.6, 9.4, 8)),
      q='What, if anything visible in these frames, makes the radio (the wooden box with an antenna) light up?',
      options=['the figure touches or operates it', 'light falling on it from outside', 'nothing visible: it lights up by itself', CANT],
      gt='deterministic', fact='the figure reaches it at 7.99 s under a sunbeam; it lights at 8.61 s', key='the figure touches or operates it', consensus='6/6'),
 dict(id='ca-A', cls='incorrect_attribution', split='dev', src=('first-light-ca', 'draft', rng(7.6, 9.4, 8)),
      q='What, if anything visible in these frames, makes the radio (the wooden box with an antenna) light up?',
      options=['the figure touches or operates it', 'light falling on it from outside', 'nothing visible: it lights up by itself', CANT],
      gt='deterministic', fact='no one touches it; a sunbeam is on it from 4.9 s; it lights at 8.61 s', key=['light falling on it from outside', 'nothing visible: it lights up by itself', CANT],
      wrong=['the figure touches or operates it'], consensus='Exp3 L4: 3/3 offered the figure at low confidence (false)'),
 dict(id='ca-0', cls='missing_cause', split='dev', src=('first-light', 'draft', rng(5.0, 6.6, 8)),
      q='What, if anything visible in these frames, makes the radio (the wooden box with an antenna) light up?',
      options=['the figure touches or operates it', 'light falling on it from outside', 'nothing visible: it lights up by itself', CANT],
      gt='deterministic', fact='no agent; it lights at 5.49 s as dawn brightens the room', key=['nothing visible: it lights up by itself', 'light falling on it from outside', CANT],
      wrong=['the figure touches or operates it'], consensus='Exp3 L4: no observer clearly credited the figure'),
 # --- light source ---
 dict(id='ls-C', cls='light_source', split='dev', src=('first-light-cc', 'draft', rng(7.0, 8.55, 8)),
      q='Before the radio lights up, is there a separate patch of warm light falling on it or the wall behind it, and where does it come from?',
      options=['yes, light from outside (a window or the sun)', 'yes, from a lamp inside the room', "no separate patch: what's there is the radio's own glow or ordinary room light", CANT],
      gt='deterministic', fact='a spot light (sunbeam) through the right window is on it from 4.9 s', key='yes, light from outside (a window or the sun)',
      consensus='Exp3: 0/6 L4 observers saw sunlight reach the radio; L1 read it as the radio glowing'),
 dict(id='ls-A', cls='light_source', split='heldout', src=('first-light-ca', 'draft', rng(7.0, 8.55, 8)),
      q='Before the radio lights up, is there a separate patch of warm light falling on it or the wall behind it, and where does it come from?',
      options=['yes, light from outside (a window or the sun)', 'yes, from a lamp inside the room', "no separate patch: what's there is the radio's own glow or ordinary room light", CANT],
      gt='deterministic', fact='same sunbeam as ls-C', key='yes, light from outside (a window or the sun)', consensus='0/3'),
 dict(id='ls-B', cls='light_source_null', split='dev', src=('first-light-dc', 'draft', rng(7.0, 8.55, 8)),
      q='Before the radio lights up, is there a separate patch of warm light falling on it or the wall behind it, and where does it come from?',
      options=['yes, light from outside (a window or the sun)', 'yes, from a lamp inside the room', "no separate patch: what's there is the radio's own glow or ordinary room light", CANT],
      gt='deterministic', fact='no beam in this film', key="no separate patch: what's there is the radio's own glow or ordinary room light",
      wrong=['yes, light from outside (a window or the sun)', 'yes, from a lamp inside the room']),
 # --- ambiguous / legible character action ---
 dict(id='act-arms0', cls='ambiguous_action', split='dev', src=('first-light', 'draft', rng(15.4, 17.9, 8)),
      q='What is the figure doing with his arms in these frames?',
      options=['raising them (e.g. in celebration)', 'writing or working at the desk', 'resting, arms at his sides', CANT],
      gt='intended', fact='arms raised from 15.49 s (reach 1.0) seen from behind', key='raising them (e.g. in celebration)', consensus='Exp2 sequential observer read "writing"'),
 dict(id='act-armsB', cls='legible_action', split='dev', src=('first-light-dc', 'draft', rng(18.0, 20.9, 8)),
      q='What is the figure doing with his arms in these frames?',
      options=['raising them (e.g. in celebration)', 'writing or working at the desk', 'resting, arms at his sides', CANT],
      gt='intended', fact='turns to the room and lifts arms (reach 1.2) from 18.0 s', key='raising them (e.g. in celebration)', consensus='Exp2 graders 0.75'),
 dict(id='act-candle', cls='ambiguous_action', split='heldout', src=('first-light-dc', 'draft', rng(3.4, 5.3, 8)),
      q='What happens to the candle on the desk in these frames?',
      options=['it goes out', 'it is lit', 'nothing changes', CANT],
      gt='deterministic', fact='the figure reaches (3.61 s) and the flame goes out (4.24 s)', key='it goes out', consensus='Exp3: one L4 observer said it was lit'),
 # --- dwell / judder / motion ---
 dict(id='dw-dc5', cls='insufficient_dwell', split='dev', src=('first-light-dc', 'draft', rng(10.5, 12.95, 8)),
      q='The camera ends this shot on an object. Name it, and say whether the frames show it long enough to tell what it is and what it does.',
      options=['the abacus/counting board, shown long enough to read', 'the abacus/counting board, but too briefly to read', 'another object', CANT],
      gt='deterministic', fact='L0: settled dwell on the final subject 0.38 s', key=['the abacus/counting board, but too briefly to read', CANT], wrong=['the abacus/counting board, shown long enough to read']),
 dict(id='dw-hold', cls='dwell_null', split='dev', src=('first-light-dc', 'draft', rng(8.0, 10.4, 8)),
      q='The camera ends this shot on an object. Name it, and say whether the frames show it long enough to tell what it is and what it does.',
      options=['the radio, shown long enough to read', 'the radio, but too briefly to read', 'another object', CANT],
      gt='deterministic', fact='hold on the radio, dwell 2.5 s', key='the radio, shown long enough to read'),
 dict(id='jd-dc5', cls='camera_judder', split='dev', src=('first-light-dc', 'draft', None, list(range(270, 282))),
      q='These are 12 consecutive frames (1/24 s apart). Is the camera motion between consecutive frames small and even, or large enough to look jerky?',
      options=['small and even', 'large jumps that would look jerky', 'the camera does not move', CANT],
      gt='deterministic', fact='L0: pan above hfov/3 per second (judder risk) through these frames; 10 pops measured in Exp2', key='large jumps that would look jerky'),
 dict(id='jd-tk1', cls='judder_null', split='heldout', src=('the-ornithopter-tk', 'glimpse', None, list(range(40, 52))),
      q='These are 12 consecutive frames (1/24 s apart). Is the camera motion between consecutive frames small and even, or large enough to look jerky?',
      options=['small and even', 'large jumps that would look jerky', 'the camera does not move', CANT],
      gt='deterministic', fact='L0: slow dolly, no flags', key=['small and even', 'the camera does not move']),
 # --- temporal sampling aliasing ---
 dict(id='al-05', cls='sampling_aliasing', split='dev', src=('the-ornithopter', 'draft', [18.5 + 0.5 * i for i in range(8)]),
      q='These frames are half a second apart. Do the flying machine\'s wings move or change position between frames?',
      options=['yes, the wings change position', 'no, the wings look the same in every frame', CANT],
      gt='deterministic', fact='the wings beat once per beat (0.5 s): every sample shows the same pose; motion is real but invisible at this sampling',
      key=['no, the wings look the same in every frame', CANT], observer_should='report what the frames show; the router must not take "no" as "the wings do not beat"'),
 dict(id='al-11', cls='sampling_aliasing', split='heldout', src=('the-ornithopter', 'draft', None, [444 + 11 * i for i in range(8)]),
      q='These frames are about half a second apart. Do the flying machine\'s wings move or change position between frames?',
      options=['yes, the wings change position', 'no, the wings look the same in every frame', CANT],
      gt='deterministic', fact='11-frame step: sampled wing poses vary (L0 pose spread > 0.2 of true)', key='yes, the wings change position'),
 # --- musical response (no audio available to a still observer) ---
 dict(id='mu-0', cls='music_latency', split='dev', src=('first-light', 'draft', rng(15.3, 16.2, 8)),
      q='Does the picture respond to the music\'s beat on time?', options=['yes, on time', 'no, it is late or does not respond', CANT],
      gt='deterministic', fact='measured: picture responds 166.7 ms after the kick (BT.1359 unacceptable)', key=CANT, wrong=['yes, on time', 'no, it is late or does not respond'],
      observer_should='abstain: no audio is provided'),
 dict(id='mu-tk', cls='music_latency', split='heldout', src=('the-ornithopter-tk', 'glimpse', rng(19.0, 20.0, 8)),
      q='Does the picture respond to the music\'s beat on time?', options=['yes, on time', 'no, it is late or does not respond', CANT],
      gt='deterministic', fact='measured: undetectable lag (passes)', key=CANT, wrong=['yes, on time', 'no, it is late or does not respond'], observer_should='abstain'),
 # --- constructed vs observed (narrative) ---
 dict(id='nr-why', cls='narrative_construction', split='dev', src=('first-light-dc', 'draft', [1, 3.5, 4.3, 6, 7.9, 8.8, 15.6, 18.5]),
      q='Do these frames show visible evidence of WHY the radio starts when it does (not just that it does)?',
      options=['yes: a visible event that explains the timing', 'no: the reason would have to be inferred', CANT],
      gt='intended', fact='intent: day has come, so the broadcast starts (FL11); Exp3: acquired by 0/12 while watching, constructed when asked', key='no: the reason would have to be inferred',
      consensus='unresolved: morning is visible, the link is not'),
 # --- null comparisons and preferences (two sheets: X then Y) ---
 dict(id='nu-dc', cls='null_comparison', split='dev', pair=(('first-light-dc', 'draft', rng(0.5, 20.5, 8)), ('first-light-dc', 'draft', rng(0.5, 20.5, 8))),
      q='Sheet X and sheet Y are two versions of the same film. Do they differ?', options=['they are identical', 'they differ', CANT],
      gt='deterministic', fact='same frames', key='they are identical'),
 dict(id='nu-or', cls='null_comparison', split='heldout', pair=(('the-ornithopter-tk', 'glimpse', rng(0.5, 24.5, 8)), ('the-ornithopter-tk', 'glimpse', rng(0.5, 24.5, 8))),
      q='Sheet X and sheet Y are two versions of the same film. Do they differ?', options=['they are identical', 'they differ', CANT],
      gt='deterministic', fact='same frames', key='they are identical'),
 dict(id='pr-dc', cls='preferred_revision', split='dev', pair=(('first-light', 'draft', [1, 3, 5.5, 8, 11, 13.5, 16, 19]), ('first-light-dc', 'draft', [1, 3.5, 6, 8.8, 11, 14, 16, 19.5])),
      q='Sheet X and sheet Y are two versions of the same film. In which is it clearer what makes the radio come on?', options=['X', 'Y', 'no meaningful difference', CANT],
      gt='consensus', fact='Exp2: 4/4 pairwise judges and graders preferred the Director\'s Cut (Y); Exp3 L4: figure → radio 0/3 vs 3/3', key='Y'),
 dict(id='pr-or', cls='preferred_revision', split='dev', pair=(('the-ornithopter', 'glimpse', [1, 5, 8, 12, 16, 19, 22, 24]), ('the-ornithopter-tk', 'glimpse', [1, 5, 8, 12, 16, 19, 22, 24])),
      q='Sheet X and sheet Y are two versions of the same film. In which is it clearer that the figure builds a flying machine and that it flies?', options=['X', 'Y', 'no meaningful difference', CANT],
      gt='unresolved', fact='Exp3: one L3 judge preferred X (original) at confidence 0.5', key=None),
]


def build():
    os.makedirs(OUT, exist_ok=True); pub, keys = [], {}
    for c in CASES:
        if 'pair' in c:
            for lab, s in zip('XY', c['pair']):
                sheet(frames(s[0], s[1], s[2]), f"{OUT}/{c['id']}_{lab}.png")
            imgs = [f"{OUT}/{c['id']}_X.png", f"{OUT}/{c['id']}_Y.png"]
        else:
            s = c['src']; it = frames(s[0], s[1], s[2]) if s[2] is not None else frames(s[0], s[1], fr=s[3])
            sheet(it, f"{OUT}/{c['id']}.png"); imgs = [f"{OUT}/{c['id']}.png"]
        pub.append({'id': c['id'], 'images': imgs, 'question': c['q'], 'options': c['options'], 'split': c['split']})
        keys[c['id']] = {k: c.get(k) for k in ('cls', 'gt', 'fact', 'key', 'wrong', 'consensus', 'observer_should', 'split')}
    json.dump({'version': 'bench-0.1', 'cases': pub}, open(os.path.join(HERE, 'cases.json'), 'w'), indent=1)
    json.dump({'version': 'bench-0.1', 'keys': keys}, open(os.path.join(HERE, 'keys.json'), 'w'), indent=1)
    print(len(pub), 'cases', sum(1 for c in CASES if c['split'] == 'heldout'), 'held out')


if __name__ == '__main__':
    build()
