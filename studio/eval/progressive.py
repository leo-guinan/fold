#!/usr/bin/env python3
"""Progressive observation: what an observer knows, believes and expects at each cut.

Sequential observers receive one shot at a time; the next shot's file is copied into their folder only after
they have answered for the current one, so the future is not on disk to be peeked at. Independent prefix
observers see shots 1..k at once and answer only for the state at the end of shot k: comparing the two
separates what the film accumulates from what an observer talks itself into.

Frames are sampled every 0.5 s inside each shot (not a fixed count per shot), so two cuts of the same film
with different shot counts show the same amount of picture per second.

    python3 studio/eval/progressive.py library <source> <film-id>     # per-shot sheets into the hidden library
    python3 studio/eval/progressive.py seq <film-id> <observer-id>     # start a sequential observer (shot 1 only)
    python3 studio/eval/progressive.py release <observer-id> <k>       # copy shot k into that observer's folder
    python3 studio/eval/progressive.py prefix <film-id> <k>            # an independent observer of shots 1..k
"""
import json, os, shutil, sys
from PIL import Image
from packs import Seq, tile, sheet, STUDIO, HERE

LIB = '/tmp/seq-lib'; OBS = '/tmp/seq'; OUT = '/tmp/obs-out'; JOBS = '/tmp/obs-jobs'
STEP = 0.5

STATE = """{"shot": <number>, "new_information": ["..."], "understanding_changes": ["what you now think differently, and why"],
 "causal_relations": [{"cause": "...", "effect": "...", "confidence": 0-1}], "predictions": ["what you expect next"],
 "confusion": ["what you still don't understand"], "emotion": "what you feel and how strongly", "focal_subject": "what your eye was on",
 "story_so_far": "two or three sentences: what has happened so far"}"""


def library(source, film):
    seq = Seq(source); d = os.path.join(LIB, film); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    meta = []
    for k, s in enumerate(seq.shots(), 1):
        idx = list(range(s['f0'], s['f1'], int(STEP * seq.fps)))
        cols = min(6, len(idx))
        sheet([tile(seq, i, k) for i in idx], cols).save(os.path.join(d, f'shot_{k:02d}.png'))
        meta.append({'shot': k, 't0': round(s['f0'] / seq.fps, 2), 't1': round(s['f1'] / seq.fps, 2), 'frames': len(idx)})
    json.dump({'source': source, 'shots': meta}, open(os.path.join(d, 'meta.json'), 'w'), indent=1)
    reg = os.path.join(HERE, 'runs', 'progressive_films.json'); R = json.load(open(reg)) if os.path.exists(reg) else {}
    R[film] = {'source': source, 'shots': meta}; json.dump(R, open(reg, 'w'), indent=1)
    print(film, len(meta), 'shots', sum(m['frames'] for m in meta), 'frames')


def readme(n_total=None):
    return ("A short animated film (no audio), shown to you one shot at a time. Each shot is one image: a sheet of still frames taken "
            "every half second, each labelled with its time in seconds and its shot number. You cannot see motion between frames.\n")


def seq(film, oid):
    d = os.path.join(OBS, oid); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    shutil.copy(os.path.join(LIB, film, 'shot_01.png'), d); open(os.path.join(d, 'README.txt'), 'w').write(readme())
    os.makedirs(OUT, exist_ok=True); os.makedirs(JOBS, exist_ok=True)
    prompt = f"""You are an independent viewer of a short animated film. You have NOT been told what it is about, and you must not try to find out.

You will see it ONE SHOT AT A TIME. Right now only shot 1 exists in {d}/. More shots will be added to that folder later, one at a time, when you are told.

RULES
- Read ONLY {d}/README.txt and the shot images in {d}/ that you are told about. Open images with the Read tool.
- Do not list, open or search any other file or folder; do not use web search; do not look for shots you haven't been given.
- Report only what the frames show; mark interpretations as interpretations.

AFTER EACH SHOT, write your state to {OUT}/{oid}_shot<NN>.json (NN = the shot number, two digits) with the Write tool:
{STATE}
Then reply only: ready

Start now with shot 1: {d}/shot_01.png"""
    pf = os.path.join(JOBS, oid + '.txt'); open(pf, 'w').write(prompt); print(pf)


def release(oid, k):
    film = json.load(open(os.path.join(HERE, 'runs', 'progressive_observers.json')))[oid]['film']
    shutil.copy(os.path.join(LIB, film, f'shot_{k:02d}.png'), os.path.join(OBS, oid))
    last = k == len(json.load(open(os.path.join(LIB, film, 'meta.json')))['shots'])
    print(f"Shot {k} is now in {OBS}/{oid}/shot_{k:02d}.png. Look at it, then write your updated state to {OUT}/{oid}_shot{k:02d}.json in the same format. "
          + ("This was the last shot. Also add a field \"final_story\" (the whole story as you now understand it, in order) to that same file. " if last else "")
          + "Reply only: ready")


def prefix(film, k):
    oid = f'{film}_p{k}'; d = os.path.join(OBS, oid); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for i in range(1, k + 1): shutil.copy(os.path.join(LIB, film, f'shot_{i:02d}.png'), d)
    open(os.path.join(d, 'README.txt'), 'w').write("The opening of a short animated film (no audio), shown as one image per shot: a sheet of still frames taken every half second, each labelled with its time in seconds and its shot number. You cannot see motion between frames. You are given only the opening; it may continue.\n")
    prompt = f"""You are an independent viewer of the opening of a short animated film. You have NOT been told what it is about, and you must not try to find out.

RULES
- Read ONLY the files in {d}/ (README.txt and shot_01.png … shot_{k:02d}.png). Open each image with the Read tool, in order.
- Do not list, open or search any other file or folder, and do not use web search.
- Report only what the frames show; mark interpretations as interpretations.

Having watched shots 1 to {k}, write your state at the END of shot {k} to {OUT}/{oid}.json with the Write tool:
{STATE}
("new_information" and "understanding_changes" refer to what shot {k} added to shots 1..{k - 1}.) Then reply only: done"""
    pf = os.path.join(JOBS, oid + '.txt'); open(pf, 'w').write(prompt); print(oid, pf)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'library': library(a[1], a[2])
    elif a[0] == 'seq':
        reg = os.path.join(HERE, 'runs', 'progressive_observers.json'); R = json.load(open(reg)) if os.path.exists(reg) else {}
        R[a[2]] = {'film': a[1], 'kind': 'sequential'}; json.dump(R, open(reg, 'w'), indent=1); seq(a[1], a[2])
    elif a[0] == 'release': release(a[1], int(a[2]))
    elif a[0] == 'prefix': prefix(a[1], int(a[2]))


def pairpack(film_a, film_b, tag):
    """Two films side by side for a pairwise judge, in both orders: X/ and Y/ hold each film's per-shot sheets."""
    out = {}
    for order, (x, y) in (('AB', (film_a, film_b)), ('BA', (film_b, film_a))):
        qid = f'q{tag}{order}'; d = os.path.join(OBS, qid); shutil.rmtree(d, ignore_errors=True)
        for lab, f in (('X', x), ('Y', y)):
            os.makedirs(os.path.join(d, lab))
            for g in sorted(os.listdir(os.path.join(LIB, f))):
                if g.startswith('shot_'): shutil.copy(os.path.join(LIB, f, g), os.path.join(d, lab, g))
        open(os.path.join(d, 'README.txt'), 'w').write('Two versions, X and Y, of the same short animated film (about 21 s, no audio). Each folder holds one image per shot: still frames every half second, each labelled with its time in seconds and shot number. The versions may have different numbers of shots.\n')
        out[qid] = {'X': x, 'Y': y, 'order': order, 'dir': d}
    reg = os.path.join(HERE, 'runs', 'pairpacks.json'); R = json.load(open(reg)) if os.path.exists(reg) else {}
    R.update(out); json.dump(R, open(reg, 'w'), indent=1)
    return out


def pair_prompt(qid, d, model_note=''):
    out = os.path.join(OUT, qid + '.json')
    p = f"""You are an independent judge comparing two versions, X and Y, of the same short animated film. You have NOT been told what it is about or how the versions were made, and you must not try to find out.

RULES
- Read ONLY the files in {d}/ (README.txt, X/shot_*.png and Y/shot_*.png). Open each image with the Read tool.
- Do not list, open or search any other file or folder, and do not use web search.
- You see still frames every half second; you cannot see motion and there is no audio. The versions may differ a lot, a little, or not at all; report only differences you can see.

DECIDE
1. Which version better communicates what happens and why: "X", "Y", or "no meaningful difference".
2. For each: "X", "Y" or "same": narrative_clarity (what happens, in order), causal_clarity (why things change), subject_readability (can you tell what you're looking at), character_legibility (can you tell what the figure does and feels), anticipation (does the film make you expect what comes next), emotional_transmission, cinematic_quality, predicted_engagement (which would hold a viewer's attention better).
3. Each version's story in two or three sentences, as you understand it.
4. Every concrete difference you see that matters to your decision, with time and shot for each version.

OUTPUT: write ONE JSON object to {out} with the Write tool:
{{"overall": "X|Y|no meaningful difference", "confidence": 0-1, "by_dimension": {{"<dimension>": "X|Y|same"}}, "story_X": "...", "story_Y": "...", "differences": [{{"X": "...", "Y": "..."}}], "reasons": "..."}}
After writing the file, reply only: done"""
    pf = os.path.join(JOBS, qid + '.txt'); open(pf, 'w').write(p); return pf


if __name__ == '__main__' and sys.argv[1] == 'pairpack':
    for qid, v in pairpack(sys.argv[2], sys.argv[3], sys.argv[4]).items(): print(qid, pair_prompt(qid, v['dir']))
