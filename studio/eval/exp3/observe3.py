#!/usr/bin/env python3
"""Experiment 3 observation: four knowledge states (acquired, accessible, salient, false) from one shot-gated run.

An observer sees a film one shot at a time and, at the end, answers probes one at a time. It drives the gate
itself, in a single agent run: `python3 GATE <observer> next` releases the next shot (or probe) only after the
state file for the current one exists and parses, and logs every release. The future is not on disk in the
observer's folder until released (the library lives elsewhere, under a name the observer is not given).

    python3 observe3.py library <render dir under studio/out> <film-id> [--step 11]
    python3 observe3.py start <film-id> <observer-id> [--lib <library-name>]     # writes the observer's prompt
    python3 observe3.py gate <observer-id> next                                  # what the observer runs
    python3 observe3.py audit <observer-id>                                      # release log + state timestamps
    python3 observe3.py collect <observer-id>                                    # one transcript JSON

Sampling: every 11 frames (0.458 s at 24 fps) by default. A 0.5 s step (12 frames) lands on the same phase of
anything that repeats on the beat at 120 or 96 BPM-multiples, which made The Ornithopter's wingbeat invisible
to every Experiment 2-era observer (see motion.py, aliasing).

Probes are non-leading: they name no object, event or cause from the film. They go from free to cued:
summary (salient) → free recall (accessible, uncued) → light/time, the figure, changes and causes, timing (cued).
"""
import json, os, shutil, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from packs import Seq, tile, sheet

ROOT = '/tmp/x3'; LIB = os.path.join(ROOT, '.lib-7c41e0'); OBS = os.path.join(ROOT, 'obs'); OUT = os.path.join(ROOT, 'out')
HERE = os.path.dirname(os.path.abspath(__file__))
GATE = f'python3 {os.path.abspath(__file__)} gate'

STATE = """{"shot": N,
 "new_this_shot": ["every new thing you saw or learned in this shot, one short item each; no limit"],
 "causal_relations": [{"cause": "...", "effect": "...", "confidence": 0.0}],
 "predictions": ["what you expect next"],
 "confusion": ["what you don't understand"],
 "story_so_far": "at most three sentences"}"""

PROBES = [
    ('salient', "Summarise the whole film in at most three sentences."),
    ('free', "Now, with no length limit, list everything you remember happening in the film, in order, one item per line. Include small things."),
    ('cued_light', "How did the light or the time of day change during the film, if at all? Say what you saw."),
    ('cued_figure', "What did the figure (or figures) do over the course of the film? Be as complete as you can."),
    ('cued_causes', "Did any objects change during the film? For each change you noticed, say what you think caused it. Give every explanation you find plausible, each with a confidence from 0 to 1."),
    ('cued_timing', "Why do you think the things in this film happened when they did, rather than at some other time?"),
]
ANSWER = '{"probe": "<name>", "answer": "..."}  (for the causes probe: {"probe": "cued_causes", "changes": [{"change": "...", "explanations": [{"cause": "...", "confidence": 0.0}]}]})'


def library(src, film, step=11):
    seq = Seq(src); d = os.path.join(LIB, film); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    meta = []
    for k, s in enumerate(seq.shots(), 1):
        idx = list(range(s['f0'], s['f1'], step))
        sheet([tile(seq, i, k) for i in idx], min(6, len(idx))).save(os.path.join(d, f'shot_{k:02d}.png'))
        meta.append({'shot': k, 't0': round(s['f0'] / seq.fps, 2), 't1': round(s['f1'] / seq.fps, 2), 'frames': len(idx)})
    json.dump({'source': src, 'step_frames': step, 'shots': meta}, open(os.path.join(d, 'meta.json'), 'w'), indent=1)
    reg = os.path.join(HERE, 'films.json'); R = json.load(open(reg)) if os.path.exists(reg) else {}
    R[film] = {'source': src, 'step_frames': step, 'shots': meta}; json.dump(R, open(reg, 'w'), indent=1)
    print(film, len(meta), 'shots', sum(m['frames'] for m in meta), 'frames')


def start(film, oid):
    d = os.path.join(OBS, oid); shutil.rmtree(d, ignore_errors=True); os.makedirs(d); os.makedirs(OUT, exist_ok=True)
    json.dump({'film': film, 'released': [{'item': 'shot 1', 'at': time.time()}]}, open(os.path.join(ROOT, f'.gate-{oid}.json'), 'w'))
    shutil.copy(os.path.join(LIB, film, 'shot_01.png'), d)
    prompt = f"""You are an independent viewer of a short animated film with no sound. You have NOT been told what it is about.

You will see it ONE SHOT AT A TIME, then answer some questions ONE AT A TIME. Each shot is one image: a sheet of still frames taken about every half second, labelled with time and shot number. You cannot see motion between frames.

RULES
- Open images with the Read tool. Read only files the gate tells you about, in {d}/. Do not list, open or search any other file or folder, and do not use the web.
- Report what the frames show; mark interpretations as interpretations. Do not guess what the film is "supposed" to be.

LOOP
1. Look at the current shot image.
2. Write your state to {OUT}/{oid}_shot<NN>.json (NN = two-digit shot number) with the Write tool, in this format (no length limit on the lists):
{STATE}
3. Run: {GATE} {oid} next
   It tells you the next shot's file, or, after the last shot, the first question.
4. For each question: write {OUT}/{oid}_probe<NN>.json (NN = question number) as {ANSWER}, then run the gate again.
   Answer from what you remember and noted; do not go back and reread shot images for the questions.
5. When the gate says you are done, reply only: done

Start now: {d}/shot_01.png"""
    open(os.path.join(ROOT, f'{oid}.prompt.txt'), 'w').write(prompt); print(os.path.join(ROOT, f'{oid}.prompt.txt'))


def gate(oid):
    g = os.path.join(ROOT, f'.gate-{oid}.json'); G = json.load(open(g)); film = G['film']
    n = len(json.load(open(os.path.join(LIB, film, 'meta.json')))['shots'])
    shots = sum(1 for r in G['released'] if r['item'].startswith('shot')); probes = sum(1 for r in G['released'] if r['item'].startswith('probe'))
    if probes == 0:
        need = os.path.join(OUT, f'{oid}_shot{shots:02d}.json')
    else:
        need = os.path.join(OUT, f'{oid}_probe{probes:02d}.json')
    try: json.load(open(need))
    except Exception as e: sys.exit(f'Not yet: write valid JSON to {need} first ({type(e).__name__}).')
    if shots < n and probes == 0:
        k = shots + 1; shutil.copy(os.path.join(LIB, film, f'shot_{k:02d}.png'), os.path.join(OBS, oid))
        G['released'].append({'item': f'shot {k}', 'at': time.time()}); json.dump(G, open(g, 'w'))
        print(f'Shot {k} of {n}: {OBS}/{oid}/shot_{k:02d}.png  ->  then write {OUT}/{oid}_shot{k:02d}.json and run the gate again.')
    elif probes < len(PROBES):
        k = probes + 1; name, q = PROBES[k - 1]
        G['released'].append({'item': f'probe {k}', 'at': time.time()}); json.dump(G, open(g, 'w'))
        print(f'That was the last shot. ' * (k == 1) + f'Question {k} of {len(PROBES)} ("{name}"): {q}\n  ->  write {OUT}/{oid}_probe{k:02d}.json and run the gate again.')
    else:
        G['done'] = time.time(); json.dump(G, open(g, 'w')); print('You are done. Reply only: done')


def audit(oid):
    G = json.load(open(os.path.join(ROOT, f'.gate-{oid}.json'))); bad = []
    for i, r in enumerate(G['released'][1:], 1):
        prev = G['released'][i - 1]['item'].split(); f = os.path.join(OUT, f"{oid}_{'shot' if prev[0] == 'shot' else 'probe'}{int(prev[1]):02d}.json")
        if not os.path.exists(f) or os.path.getmtime(f) > r['at'] + 1: bad.append(f"{r['item']} released before {os.path.basename(f)} was final")
    return {'film': G['film'], 'released': len(G['released']), 'done': 'done' in G, 'violations': bad}


def collect(oid):
    G = json.load(open(os.path.join(ROOT, f'.gate-{oid}.json'))); film = G['film']
    n = len(json.load(open(os.path.join(LIB, film, 'meta.json')))['shots'])
    T = {'observer': oid, 'film': film, 'shots': [], 'probes': {}, 'audit': audit(oid)}
    for k in range(1, n + 1):
        f = os.path.join(OUT, f'{oid}_shot{k:02d}.json'); T['shots'].append(json.load(open(f)) if os.path.exists(f) else None)
    for k, (name, _) in enumerate(PROBES, 1):
        f = os.path.join(OUT, f'{oid}_probe{k:02d}.json')
        if os.path.exists(f): T['probes'][name] = json.load(open(f))
    return T


if __name__ == '__main__':
    a = sys.argv; c = a[1]
    if c == 'library': library(a[2], a[3], int(a[a.index('--step') + 1]) if '--step' in a else 11)
    elif c == 'start': start(a[2], a[3])
    elif c == 'gate': gate(a[2])
    elif c == 'audit': print(json.dumps(audit(a[2]), indent=1))
    elif c == 'collect': print(json.dumps(collect(a[2]), indent=1))
