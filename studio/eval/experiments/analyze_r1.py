#!/usr/bin/env python3
"""improvement-r1: score the outcome against the criteria registered before any result existed.

    python3 studio/eval/experiments/analyze_r1.py ingest     # pairwise answers → runs/raw, ledger
    python3 studio/eval/experiments/analyze_r1.py grade      # grader prompts mixing original + r1 reconstructions
    python3 studio/eval/experiments/analyze_r1.py report     # → experiments/improvement-r1.result.json and .md
"""
import json, os, random, statistics as st, sys, time, hashlib
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); STUDIO = os.path.dirname(HERE)
OUT = '/tmp/obs-out'; EXP = os.path.join(HERE, 'experiments')
REG = json.load(open(os.path.join(EXP, 'improvement-r1.json')))
PACKS = json.load(open(os.path.join(HERE, 'packs', 'index.json')))
SHOT4 = (12.99, 15.49)


def raws(name):
    out = []
    for f in os.listdir(os.path.join(HERE, 'runs', 'raw')):
        if not f.startswith('j'): continue
        r = json.load(open(os.path.join(HERE, 'runs', 'raw', f)))
        if r.get('answer') and PACKS[r['pack']]['name'] == name and r['observer'] == 'blind-visual': out.append(r)
    return sorted(out, key=lambda r: (r['model'], r['replicate']))


def ingest():
    jobs = json.load(open(os.path.join(HERE, 'runs', 'pair_jobs.json')))
    costs = json.load(open(os.path.join(HERE, 'runs', 'agent_costs.json')))
    for j in jobs:
        raw = os.path.join(HERE, 'runs', 'raw', j['job'] + '.json')
        if os.path.exists(raw) or not os.path.exists(j['out']): continue
        ans = json.load(open(j['out']))
        json.dump({'job': j['job'], 'observer': 'pairwise-blind', 'spec': 'fold-eval/pairwise@0.1', 'model': 'opus', 'pair': j['pair'], 'kind': j['pair'] if False else j.get('pair'),
                   'pair_kind': j['pair'], 'order': j['order'], 'X': j['X'], 'Y': j['Y'],
                   'original_is': j['original_is'], 'answer': ans, 'cost': costs.get(j['job'])}, open(raw, 'w'), indent=1)
        c = costs.get(j['job'], {})
        open(os.path.join(STUDIO, 'ledger.jsonl'), 'a').write(json.dumps({'ts': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'kind': 'evaluate-model', 'observer': 'pairwise-blind', 'experiment': 'improvement-r1',
                                                                          'job': j['job'], 'model': 'opus', 'cache': 'miss', 'tokens': c.get('tokens'), 'wall_s': c.get('seconds'), 'evidence': f"eval/runs/raw/{j['job']}.json"}) + '\n')
    print('ingested pairwise')


def grade():
    """Two graders (Opus, Sonnet), original's 3 + r1's 3 reconstructions shuffled together, First Light's intent."""
    sys.path.insert(0, HERE); from grade import recon_text
    intent = json.load(open(os.path.join(HERE, 'intent', 'first-light.json')))
    rs = raws('FL-lowpoly-shots') + raws('FLr1-lowpoly-shots'); jobs = []
    for model in ('opus', 'sonnet'):
        order = rs[:]; random.Random(f'r1-{model}').shuffle(order)
        labels = {f'R{k + 1}': r['job'] for k, r in enumerate(order)}
        gid = 'h' + hashlib.sha256(json.dumps({'labels': sorted(labels.values()), 'model': model, 'grader': 'intent-aware@0.1'}).encode()).hexdigest()[:16]
        out = os.path.join(OUT, gid + '.json')
        props = '\n'.join(f"- {p['id']} ({p['type']}): {p['text']}" for p in intent['propositions'])
        recs = '\n\n'.join(f"=== {lab} ===\n{recon_text(next(r for r in rs if r['job'] == j)['answer'])}" for lab, j in labels.items())
        prompt = open(f"/tmp/obs-jobs/{json.load(open(os.path.join(HERE, 'runs', 'grade_jobs.json')))[2]['job']}.txt").read()
        head, _, _ = prompt.partition('INTENDED PROPOSITIONS')
        tail = prompt[prompt.index('OUTPUT:'):]
        tail = tail.replace(tail[tail.index('to ') + 3:tail.index(' with the Write tool')], out)
        pf = f'/tmp/obs-jobs/{gid}.txt'; open(pf, 'w').write(head + 'INTENDED PROPOSITIONS\n' + props + '\n\nRECONSTRUCTIONS\n' + recs + '\n\n' + tail)
        jobs.append({'job': gid, 'model': model, 'labels': labels, 'out': out, 'prompt_file': pf})
    json.dump(jobs, open(os.path.join(EXP, 'improvement-r1.grade_jobs.json'), 'w'), indent=1)
    for j in jobs: print(j['job'], j['model'])


def shot4_complaints(r):
    a = r['answer']; hits = []
    for w in a['engagement'].get('weakest', []) + a.get('confusing', []) + a['engagement'].get('attention_decline', []):
        t = w.get('t'); text = (w.get('why') or w.get('what') or '')
        try: t = float(str(t).split('-')[0].split('–')[0]) if t is not None else None
        except ValueError: t = None
        if (t is not None and SHOT4[0] <= t < SHOT4[1]) or 'shot 4' in text.lower(): hits.append(f"{t}: {text}")
    for x in a['engagement'].get('repetitive', []):
        t0 = x.get('t0'); t1 = x.get('t1')
        try:
            if t0 is not None and t1 is not None and float(t0) < SHOT4[1] and float(t1) > SHOT4[0]: hits.append(f"{t0}-{t1}: {x.get('why')}")
        except (TypeError, ValueError): pass
    return hits


def report():
    res = {'registered': REG, 'evaluated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'criteria': {}}
    # pairwise
    P = {}
    for f in os.listdir(os.path.join(HERE, 'runs', 'raw')):
        if f.startswith('k'):
            r = json.load(open(os.path.join(HERE, 'runs', 'raw', f))); a = r['answer']
            pick = a['overall'].strip()
            label = 'no difference' if pick.lower().startswith('no') else ('original' if pick == r['original_is'] else 'other')
            P.setdefault(r['pair_kind'], []).append({'order': r['order'], 'choice': label, 'confidence': a.get('confidence'), 'by_dimension': {d: ('original' if v == r['original_is'] else 'same' if v == 'same' else 'other') for d, v in a.get('by_dimension', {}).items()},
                                                     'differences': len(a.get('differences', [])), 'first_difference': (a.get('differences') or [{}])[0], 'job': r['job']})
    res['pairwise'] = P
    imp = P.get('improvement', []); reg = P.get('regression', []); nul = P.get('null', [])
    res['criteria']['pairwise_improvement'] = {'pass': len(imp) == 2 and all(x['choice'] == 'other' for x in imp), 'observed': [x['choice'] for x in imp]}
    res['criteria']['pairwise_regression'] = {'pass': len(reg) == 2 and all(x['choice'] == 'original' for x in reg), 'observed': [x['choice'] for x in reg]}
    cn = [x['choice'] for x in nul]
    res['criteria']['pairwise_null'] = {'pass': len(nul) == 2 and (all(c == 'no difference' for c in cn) or len(set(cn)) == 2), 'observed': cn, 'differences_invented': [x['differences'] for x in nul]}
    # absolute
    O, R = raws('FL-lowpoly-shots'), raws('FLr1-lowpoly-shots')
    oc = [len(shot4_complaints(r)) > 0 for r in O]; rc = [len(shot4_complaints(r)) > 0 for r in R]
    res['absolute'] = {'original': {'jobs': [r['job'] for r in O], 'shot4_complaint': oc, 'examples': [shot4_complaints(r)[:2] for r in O]},
                       'r1': {'jobs': [r['job'] for r in R], 'shot4_complaint': rc, 'examples': [shot4_complaints(r)[:2] for r in R]}}
    res['criteria']['absolute_shot4'] = {'pass': sum(rc) < sum(oc), 'observed': f'{sum(oc)}/{len(oc)} original vs {sum(rc)}/{len(rc)} r1 observers raised a shot-4 weakness'}
    cs = lambda rs, d: [r['answer']['scores'][d]['score'] for r in rs if isinstance(r['answer']['scores'][d].get('score'), (int, float))]
    res['scores'] = {d: {'original': cs(O, d), 'r1': cs(R, d)} for d in ['narrative_clarity', 'causal_clarity', 'pacing', 'repetition', 'emotional_transmission', 'shot_transitions']}
    co, cr = st.mean(cs(O, 'causal_clarity')), st.mean(cs(R, 'causal_clarity'))
    res['criteria']['absolute_causal'] = {'pass': cr >= co + 0.5, 'observed': f'causal_clarity {co:.2f} → {cr:.2f}'}
    # graded
    gj = json.load(open(os.path.join(EXP, 'improvement-r1.grade_jobs.json')))
    intent = json.load(open(os.path.join(HERE, 'intent', 'first-light.json')))['propositions']
    V = {'transmitted': 1, 'partial': .5}
    per = {}
    for g in gj:
        if not os.path.exists(g['out']): continue
        d = json.load(open(g['out']))
        for lab, job in g['labels'].items():
            v = d['grades'][lab]['verdicts']
            per.setdefault(job, {})[g['model']] = {'retained': sum(V.get(v.get(p['id'], {}).get('verdict'), 0) for p in intent) / len(intent), 'verdicts': {p['id']: v.get(p['id'], {}).get('verdict') for p in intent}}
    ro = [st.mean(x['retained'] for x in per[r['job']].values()) for r in O if r['job'] in per]
    rr = [st.mean(x['retained'] for x in per[r['job']].values()) for r in R if r['job'] in per]
    res['graded'] = {'original': ro, 'r1': rr, 'by_proposition': {p['id']: {'original': [per[r['job']][m]['verdicts'][p['id']] for r in O if r['job'] in per for m in per[r['job']]], 'r1': [per[r['job']][m]['verdicts'][p['id']] for r in R if r['job'] in per for m in per[r['job']]]} for p in intent}}
    if ro and rr: res['criteria']['graded'] = {'pass': st.mean(rr) >= st.mean(ro), 'observed': f'story retained {st.mean(ro):.3f} → {st.mean(rr):.3f}'}
    json.dump(res, open(os.path.join(EXP, 'improvement-r1.result.json'), 'w'), indent=1)
    L = [f"# Experiment improvement-r1: can the evaluators tell an improvement from a regression?", '', f"Registered {REG['registered']} (before any result). Evaluated {res['evaluated']}.", '', REG['revision'], '',
         '| Criterion (registered) | Pass | Observed |', '|---|---|---|'] + [f"| {k}: {REG['success_criteria'][k]} | {'✅' if v['pass'] else '❌'} | {v['observed']} |" for k, v in res['criteria'].items()]
    L += ['', '## Pairwise judges (Opus, stills, both orders)', '']
    for k, xs in P.items():
        for x in xs: L.append(f"- **{k}** ({x['order']}): chose **{x['choice']}** (confidence {x['confidence']}); {x['differences']} differences listed; first: {json.dumps(x['first_difference'])[:200]}")
    L += ['', '## Per-dimension scores (original → r1) [model]', ''] + [f"- {d}: {v['original']} → {v['r1']}" for d, v in res['scores'].items()]
    L += ['', '## Propositions whose verdict changed [graded]', '']
    sym = {'transmitted': '●', 'partial': '◐', 'distorted': '✕', 'lost': '○', None: '?'}
    for pid, v in res.get('graded', {}).get('by_proposition', {}).items():
        a, b = ''.join(sym[x] for x in v['original']), ''.join(sym[x] for x in v['r1'])
        if sorted(a) != sorted(b): L.append(f"- {pid}: original {a} → r1 {b}")
    L += ['', '## Shot-4 complaints', ''] + [f"- original {j}: {e}" for j, e in zip(res['absolute']['original']['jobs'], res['absolute']['original']['examples'])] + [f"- r1 {j}: {e}" for j, e in zip(res['absolute']['r1']['jobs'], res['absolute']['r1']['examples'])]
    open(os.path.join(EXP, 'improvement-r1.result.md'), 'w').write('\n'.join(L))
    print('\n'.join(L[:14]))


if __name__ == '__main__':
    {'ingest': ingest, 'grade': grade, 'report': report}[sys.argv[1]]()
