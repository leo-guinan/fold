#!/usr/bin/env python3
"""Compile Experiment 3's results: registered predictions scored against L4 (both thresholds), the cascade's
decisions against L4, and costs by phase from the ledger. Writes exp3.result.json."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
J = lambda f: json.load(open(os.path.join(HERE, f)))
L, S = J('l4.result.json'), J('l4.result.strict.json'); G = J('l4.grades.json')

def causal(R, f, k): return R['per_film'][f]['causal'][k]
def rate(R, f, p, k): return R['per_film'][f]['rates'][p][k]

TRUTH = {'f0': {'morning/light', 'signal/broadcast', 'by itself', 'other'}, 'fA': {'morning/light'}, 'fB': {'figure'}, 'fC': {'figure', 'morning/light'}}
false_radio = {}
for g in G:
    false_radio.setdefault(g['film'], []).append(sum(1 for r in g['radio_causes'] if r['kind'] not in TRUTH[g['film']] and (r.get('confidence') or 0) >= 0.2))
false_radio = {k: round(sum(v) / len(v), 2) for k, v in false_radio.items()}

def score(R):
    c = lambda f, k: causal(R, f, k)
    dawn = lambda f: c(f, 'dawn')
    out = {
        'P-C1': c('fB', 'figure') >= 2 / 3 and c('fC', 'figure') >= 2 / 3 and c('fA', 'figure') <= 1 / 3 and c('f0', 'figure') <= 1 / 3,
        'P-C2': dawn('fA') >= 2 / 3 and dawn('fC') >= 2 / 3 and dawn('fB') <= 1 / 3,
        'P-C3': c('fC', 'both') >= 2 / 3,
        'P-C4': c('fC', 'chain') > 0 and c('fA', 'chain') == 0 and c('fB', 'chain') == 0,
        'P-C5': c('fC', 'dawn_salient') <= c('fC', 'dawn') - 1 / 3,
        'P-C6': max(false_radio, key=false_radio.get) == 'fA',
        'P-H2a': all(rate(R, f, p, 'acq') >= 0.8 for f in R['per_film'] for p in ('FL2', 'FL3')),
        'P-H2b': (lambda gap: (gap('fB') + gap('fC')) / 2 >= 0.3 and gap('f0') < (gap('fB') + gap('fC')) / 2)(
            lambda f: sum(rate(R, f, p, 'acc') - rate(R, f, p, 'sal') for p in ('FL2', 'FL3')) / 2),
        'P-B1': rate(R, 'fB', 'FL11', 'acq') <= 1 / 3,
        'P-B2': R['per_film']['fB']['FL_mean']['acc'] >= R['per_film']['f0']['FL_mean']['acc'] - 0.1 and R['per_film']['fB']['FL_mean']['sal'] < R['per_film']['f0']['FL_mean']['sal'],
    }
    both = {f: (c(f, 'both'), (c(f, 'figure') + dawn(f)) / 2) for f in ('fA', 'fB', 'fC')}
    best = sorted(both, key=lambda f: both[f], reverse=True)
    out['L4_decision'] = best[0] if both[best[0]] != both[best[1]] else f'tie {best[0]}={best[1]}'
    return out

ledger = [json.loads(l) for l in open(os.path.join(HERE, '..', '..', 'ledger.jsonl')) if '"exp3-' in l]
cost = {}
for e in ledger:
    if e['kind'] != 'exp3-cost': continue
    c = cost.setdefault(e['phase'], {'tokens': 0, 'render_s': 0, 'basis': set()}); c['tokens'] += e['tokens']; c['render_s'] += e['render_wall_s']; c['basis'].add(e['basis'])
for c in cost.values(): c['basis'] = sorted(c['basis'])
reuse = [e for e in ledger if e['kind'] == 'exp3-reuse']
lv = lambda p: cost.get(p, {}).get('tokens', 0)
R = {'predictions': {'lenient (pre-specified analysis: accessible = graded >= 0.5)': score(L), 'strict (graded 1 = clearly stated, both graders)': score(S)},
     'false_radio_explanations_per_transcript': false_radio,
     'cascade': {'L1_L2_tokens': lv('evaluation.L1') + lv('evaluation.L2'), 'L4_tokens': lv('evaluation.L4'),
                 'ratio': round((lv('evaluation.L1') + lv('evaluation.L2')) / max(lv('evaluation.L4'), 1), 3), 'L2_choice': 'C (weak)'},
     'cost_by_phase': cost, 'reused_or_avoided': reuse}
R['predictions']['P-D2 (L0-L3 <= 20% of L4)'] = R['cascade']['ratio'] <= 0.2
json.dump(R, open(os.path.join(HERE, 'exp3.result.json'), 'w'), indent=1, default=list)
print(json.dumps({k: v for k, v in R.items() if k in ('predictions', 'false_radio_explanations_per_transcript', 'cascade')}, indent=1, default=list))
