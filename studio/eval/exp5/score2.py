#!/usr/bin/env python3
"""Score bench-0.2: the frozen observer agent (VIS), the frozen deterministic checks (DET) and the frozen router.
Accuracy only on deterministic/consensus/synthetic keys; 'intended' keys are film legibility; 'unresolved' are agreement only."""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); CANT = 'cannot tell from these frames'
K = json.load(open(f'{H}/keys2.json'))['keys']; V = json.load(open(f'{H}/runs2/VIS-agent.json')); D = json.load(open(f'{H}/runs2/DET.json'))
RT = json.load(open(f'{H}/router2.json'))['routes']
ok = lambda a, k: a in (k if isinstance(k, list) else [k])
rows = []
for vid, k in K.items():
    name = k['id']; a = V['answers'][vid]; d = D['answers'].get(vid) or {}
    det = d.get('answer') if isinstance(d, dict) else d
    r = RT[name]; obs = r['observer']
    vis_ok = None if k['gt'] == 'unresolved' else ok(a['answer'], k['key'])
    det_ok = None if det is None or k['gt'] == 'unresolved' else ok(det, k['key'])
    # what the router actually delivers
    if obs is None: routed = {'outcome': 'no route', 'correct': None}
    elif obs.startswith('DET'): routed = {'outcome': obs, 'correct': det_ok, 'answer': det}
    elif obs.startswith('VIS'): routed = {'outcome': obs, 'correct': vis_ok, 'answer': a['answer']}
    else: routed = {'outcome': obs, 'correct': None}
    rows.append({'vid': vid, 'case': name, 'cls': k['cls'], 'gt': k['gt'], 'key': k['key'], 'vis': a['answer'], 'conf': a['confidence'],
                 'vis_correct': vis_ok, 'vis_abstain': a['answer'] == CANT, 'vis_wrong_attr': a['answer'] in (k.get('wrong') or []),
                 'det': det, 'det_correct': det_ok, 'route': routed})
acc = [r for r in rows if r['gt'] in ('deterministic', 'consensus', 'synthetic')]
leg = [r for r in rows if r['gt'] == 'intended']
S = {'vis_accuracy': f"{sum(bool(r['vis_correct']) for r in acc)}/{len(acc)}",
     'vis_wrong_attributions': [r['case'] for r in rows if r['vis_wrong_attr']],
     'vis_wrong': [r['case'] for r in acc if r['vis_correct'] is False],
     'vis_confident_wrong(>=0.7)': [r['case'] for r in rows if r['vis_correct'] is False and r['conf'] >= 0.7],
     'film_legibility': {r['case']: r['vis'] for r in leg},
     'det_answered': f"{sum(r['det'] is not None for r in rows)}/{len(rows)}", 'det_correct': f"{sum(bool(r['det_correct']) for r in rows)}/{sum(r['det_correct'] is not None for r in rows)}",
     'routed_correct': f"{sum(bool(r['route']['correct']) for r in rows)}/{sum(r['route']['correct'] is not None for r in rows)}",
     'no_route': [r['case'] for r in rows if r['route']['outcome'] == 'no route'],
     'routed_wrong_accuracy': [r['case'] for r in rows if r['route']['correct'] is False and r['gt']!='intended'],
     'routed_film_illegible': [r['case'] for r in rows if r['route']['correct'] is False and r['gt']=='intended']}
json.dump({'summary': S, 'rows': rows}, open(f'{H}/runs2/SCORE.json', 'w'), indent=1)
for r in rows: print(f"{r['case']:10s} {r['gt']:13s} vis={str(r['vis_correct']):5s} {r['vis'][:34]:34s} {r['conf']:.2f} det={str(r['det_correct']):5s} route={r['route']['outcome']}:{r['route']['correct']}")
print(json.dumps(S, indent=1))
