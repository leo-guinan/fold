#!/usr/bin/env python3
"""Intent-aware grading: compare what blind observers reconstructed with what the production intended.

Graders see the intended propositions and the reconstructions, shuffled and relabelled R1..Rn. They don't
see frames, looks, strategies, models, costs or which reconstructions came from controlled defects. Two
graders on two different models grade every production, so agreement can be measured.

    python3 studio/eval/grade.py prepare     # → /tmp/obs-jobs/g*.txt and runs/grade_jobs.json
    python3 studio/eval/grade.py metrics     # → runs/metrics.json (after the graders' answers exist)
"""
import hashlib, json, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get('FOLD_OBS_OUT', '/tmp/obs-out')
PACKS = json.load(open(os.path.join(HERE, 'packs', 'index.json')))
VERD = {'transmitted': 1.0, 'partial': 0.5, 'distorted': 0.0, 'lost': 0.0}


def raws():
    d = os.path.join(HERE, 'runs', 'raw'); out = []
    for f in sorted(os.listdir(d)):
        r = json.load(open(os.path.join(d, f)))
        if r.get('answer'): out.append(r)
    return out


def recon_text(a):
    """Only what the observer reconstructed (events, changes, causes, mood, confusions); no scores."""
    ev = '\n'.join(f"- [{e.get('t')} s] ({e.get('kind', '?')}) {e.get('text')}" for e in a.get('events', []))
    ch = '\n'.join(f"- [{c.get('t')} s] {c.get('what')} — cause: {c.get('cause')}" for c in a.get('changes', []))
    imp = '\n'.join(f"- {i.get('thing')}: {i.get('why')}" for i in a.get('important', []))
    mood = a.get('mood', {}); conf = '\n'.join(f"- [{c.get('t')}] {c.get('what')}" for c in a.get('confusing', []))
    return f"EVENTS\n{ev}\nCHANGES AND CAUSES\n{ch}\nIMPORTANT THINGS\n{imp}\nMOOD\n{mood.get('trajectory') if isinstance(mood, dict) else mood}\nCONFUSING\n{conf}"


def prepare():
    by = {}
    for r in raws(): by.setdefault(PACKS[r['pack']]['production'], []).append(r)
    jobs = []
    for prod, rs in by.items():
        intent = json.load(open(os.path.join(HERE, 'intent', prod + '.json')))
        for model in ('opus', 'sonnet'):
            rng = random.Random(f'{prod}-{model}'); order = rs[:]; rng.shuffle(order)
            labels = {f'R{k + 1}': r['job'] for k, r in enumerate(order)}
            key = hashlib.sha256(json.dumps({'intent': intent, 'recons': sorted(labels.values()), 'model': model, 'grader': 'intent-aware@0.1'}, sort_keys=True).encode()).hexdigest()[:16]
            gid = 'g' + key; out = os.path.join(OUT, gid + '.json')
            props = '\n'.join(f"- {p['id']} ({p['type']}): {p['text']}" for p in intent['propositions'])
            recs = '\n\n'.join(f"=== {lab} ===\n{recon_text(next(r for r in rs if r['job'] == j)['answer'])}" for lab, j in labels.items())
            prompt = f"""You are grading how well short animated films communicated their intended story. You are given the INTENDED propositions and several independent viewers' RECONSTRUCTIONS (R1, R2, ...), written by viewers who were not told the intent. Different reconstructions may come from different versions of the film; you are not told which, and you must not guess.

Use only this text. Do not open any other file and do not search.

For EVERY reconstruction and EVERY proposition give a verdict:
- transmitted: the reconstruction clearly states it (allowing different words)
- partial: some of it is there, but a key part is missing or vague
- distorted: the reconstruction states something that contradicts it, or gets it materially wrong
- lost: not present
Quote the reconstruction's words that support each verdict other than 'lost' (≤ 20 words), and give the timestamp the reconstruction attaches, if any.
Then list what the reconstruction asserts that is NOT in the intent: each item marked "interpretation" (a reasonable reading of what was shown) or "error" (something that did not happen).
Judge literal events, causes, order and mood separately, as the proposition types indicate. For the 'order' proposition, judge whether the reconstruction's sequence of events matches the intended order.

INTENDED PROPOSITIONS
{props}

RECONSTRUCTIONS
{recs}

OUTPUT: write ONE JSON object to {out} with the Write tool:
{{"grades": {{"R1": {{"verdicts": {{"<proposition id>": {{"verdict": "...", "quote": "...", "t": number|null}}}}, "introduced": [{{"claim": "...", "kind": "interpretation|error"}}]}}, ...}}}}
After writing the file, reply only: done"""
            pf = f'/tmp/obs-jobs/{gid}.txt'; open(pf, 'w').write(prompt)
            jobs.append({'job': gid, 'production': prod, 'model': model, 'labels': labels, 'out': out, 'prompt_file': pf})
    json.dump(jobs, open(os.path.join(HERE, 'runs', 'grade_jobs.json'), 'w'), indent=1)
    for j in jobs: print(j['job'], j['production'], j['model'], len(j['labels']), 'reconstructions')


def kendall(xs):
    n = len(xs); c = d = 0
    for i in range(n):
        for j in range(i + 1, n):
            if xs[i] < xs[j]: c += 1
            elif xs[i] > xs[j]: d += 1
    return (c - d) / max(1, c + d)


def metrics():
    jobs = json.load(open(os.path.join(HERE, 'runs', 'grade_jobs.json')))
    recs = {r['job']: r for r in raws()}; out = {'per_reconstruction': {}, 'agreement': {}}
    grades = {}
    for g in jobs:
        f = g['out'] if os.path.exists(g['out']) else os.path.join(HERE, 'runs', 'raw', g['job'] + '.json')
        if not os.path.exists(f): print('missing grader', g['job']); continue
        data = json.load(open(f)); data = data.get('answer', data)
        os.makedirs(os.path.join(HERE, 'runs', 'raw'), exist_ok=True)
        json.dump({'job': g['job'], 'grader': 'intent-aware@0.1', 'model': g['model'], 'labels': g['labels'], 'answer': data}, open(os.path.join(HERE, 'runs', 'raw', g['job'] + '.json'), 'w'), indent=1)
        intent = {p['id']: p for p in json.load(open(os.path.join(HERE, 'intent', g['production'] + '.json')))['propositions']}
        for lab, job in g['labels'].items():
            G = data['grades'].get(lab)
            if not G: continue
            grades.setdefault(job, {})[g['model']] = G
    for job, by in grades.items():
        r = recs[job]; P = PACKS[r['pack']]; intent = json.load(open(os.path.join(HERE, 'intent', P['production'] + '.json')))['propositions']
        per = {}
        for model, G in by.items():
            v = G['verdicts']; types = {}
            for p in intent:
                s = VERD.get(v.get(p['id'], {}).get('verdict', 'lost'), 0)
                types.setdefault(p['type'], []).append(s)
            on = [p for p in intent if p['on_screen_in_shots']]
            score = lambda ps: sum(VERD.get(v.get(p['id'], {}).get('verdict', 'lost'), 0) for p in ps) / max(1, len(ps))
            events = [p for p in intent if p['type'] in ('literal', 'change', 'setting', 'character')]
            ts = [v[p['id']].get('t') for p in sorted(events, key=lambda p: (p['at'] or [99])[0]) if v.get(p['id'], {}).get('verdict') in ('transmitted', 'partial') and isinstance(v[p['id']].get('t'), (int, float)) and p['at']]
            per[model] = {'retained': round(score(intent), 3), 'retained_on_screen': round(score(on), 3),
                          'events': round(score(events), 3), 'causal': round(score([p for p in intent if p['type'] == 'causal']), 3),
                          'order': round(score([p for p in intent if p['type'] == 'order']), 3), 'mood': round(score([p for p in intent if p['type'] == 'mood']), 3),
                          'distorted': sum(1 for p in intent if v.get(p['id'], {}).get('verdict') == 'distorted'),
                          'introduced_errors': sum(1 for x in G.get('introduced', []) if x.get('kind') == 'error'),
                          'introduced_interpretations': sum(1 for x in G.get('introduced', []) if x.get('kind') == 'interpretation'),
                          'order_tau_from_timestamps': round(kendall(ts), 3) if len(ts) > 2 else None,
                          'verdicts': {p['id']: v.get(p['id'], {}).get('verdict', 'lost') for p in intent}}
        out['per_reconstruction'][job] = {'pack': r['pack'], 'name': P['name'], 'production': P['production'], 'look': P['look'], 'tier': P['tier'], 'strategy': P['strategy'],
                                          'control': P.get('control') or P.get('control_audio'), 'observer': r['observer'], 'model': r['model'], 'replicate': r['replicate'], 'grades': per}
        if len(per) == 2:
            a, b = per['opus']['verdicts'], per['sonnet']['verdicts']
            out['agreement'][job] = round(sum(1 for k in a if a[k] == b[k]) / len(a), 3)
    json.dump(out, open(os.path.join(HERE, 'runs', 'metrics.json'), 'w'), indent=1)
    for job, x in out['per_reconstruction'].items():
        g = x['grades']; m = {k: round(sum(g[mm][k] for mm in g) / len(g), 2) for k in ('retained', 'events', 'causal', 'mood')}
        print(f"{x['name']:20s} {x['model']:6s} r{x['replicate']}  retained {m['retained']:.2f} events {m['events']:.2f} causal {m['causal']:.2f} mood {m['mood']:.2f}  graders agree {out['agreement'].get(job)}")


if __name__ == '__main__':
    {'prepare': prepare, 'metrics': metrics}[sys.argv[1]]()
