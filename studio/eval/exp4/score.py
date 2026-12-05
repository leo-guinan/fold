#!/usr/bin/env python3
"""Score observers on bench-0.1 and evaluate the registered criteria (criteria.prereg.json).

Two kinds of score, kept apart:
  observer accuracy   cases with deterministic or consensus ground truth (what the observer should report)
  film legibility     cases with only intended ground truth: a "wrong" answer may be the film's failure, not the
                      observer's; reported as what observers saw, never as observer accuracy
'unresolved' cases are agreement only. DET is scored against the hidden fact (staging truth), not the observer key.
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
K = json.load(open(os.path.join(HERE, 'keys.json')))['keys']; CANT = 'cannot tell from these frames'
run = lambda n: json.load(open(os.path.join(HERE, 'runs', f'{n}.json')))
DET_FACT = {'ca-B': 'the figure touches or operates it', 'ca-C': 'the figure touches or operates it', 'ca-A': 'light falling on it from outside',
            'ca-0': ['nothing visible: it lights up by itself', 'light falling on it from outside'], 'ls-C': 'yes, light from outside (a window or the sun)',
            'ls-A': 'yes, light from outside (a window or the sun)', 'ls-B': "no separate patch: what's there is the radio's own glow or ordinary room light",
            'act-arms0': 'raising them (e.g. in celebration)', 'act-armsB': 'raising them (e.g. in celebration)', 'act-candle': 'it goes out',
            'dw-dc5': 'the abacus/counting board, but too briefly to read', 'dw-hold': 'the radio, shown long enough to read', 'jd-dc5': 'large jumps that would look jerky',
            'jd-tk1': 'small and even', 'al-05': 'no, the wings look the same in every frame', 'al-11': 'yes, the wings change position',
            'mu-0': 'no, it is late or does not respond', 'mu-tk': 'yes, on time', 'nu-dc': 'they are identical', 'nu-or': 'they are identical'}
ROUTED_TO_VISION = {'ca-B', 'ca-C', 'ca-A', 'ca-0', 'ls-C', 'ls-A', 'ls-B', 'act-candle', 'pr-dc'}  # by route.py kinds (legibility, preference)


def ok(ans, key):
    key = key if isinstance(key, list) else [key]; return ans in key


def score_obs(name):
    R = run(name)['answers']; out = {}
    for cid, a in R.items():
        k = K[cid]; ans = a['answer'] if isinstance(a, dict) else a
        if name == 'DET':
            if cid not in DET_FACT or ans is None: continue
            out[cid] = {'correct': ok(ans, DET_FACT[cid]), 'abstain': False, 'split': k['split'], 'kind': 'staging'}
            continue
        if k['gt'] == 'unresolved': out[cid] = {'agreement_only': ans, 'split': k['split']}; continue
        kind = 'legibility' if k['gt'] == 'intended' else 'accuracy'
        out[cid] = {'correct': ok(ans, k['key']), 'abstain': ans == CANT, 'wrong_attribution': ans in (k.get('wrong') or []) and ans != CANT,
                    'confidence': a.get('confidence'), 'split': k['split'], 'kind': kind, 'answer': ans}
    return out


def summary(S, split=None, only=None, kind='accuracy'):
    c = [v for cid, v in S.items() if 'correct' in v and v.get('kind', kind) in (kind, 'staging') and (split is None or v['split'] == split) and (only is None or cid in only)]
    return {'n': len(c), 'correct': sum(v['correct'] for v in c), 'acc': round(sum(v['correct'] for v in c) / len(c), 3) if c else None}


def calib(S):
    c = [v for v in S.values() if 'confidence' in v and v.get('kind') == 'accuracy' and not v['abstain']]
    hi = [v for v in c if v['confidence'] >= 0.6]; lo = [v for v in c if v['confidence'] < 0.6]
    f = lambda L: round(sum(v['correct'] for v in L) / len(L), 2) if L else None
    return {'answered': len(c), 'acc_conf>=0.6': f(hi), 'n_hi': len(hi), 'acc_conf<0.6': f(lo), 'n_lo': len(lo)}


if __name__ == '__main__':
    P = json.load(open(os.path.join(HERE, 'profile.runs.json'))); res = {}
    for n in ('DET', 'V1', 'V2', 'V3', 'V4'):
        S = score_obs(n); res[n] = {'cases': S, 'all': summary(S), 'dev': summary(S, 'dev'), 'heldout': summary(S, 'heldout'),
                                    'vision_routed_dev': summary(S, 'dev', ROUTED_TO_VISION), 'vision_routed_heldout': summary(S, 'heldout', ROUTED_TO_VISION),
                                    'legibility': {cid: v.get('answer') for cid, v in S.items() if v.get('kind') == 'legibility'}, 'calibration': calib(S),
                                    'false_attributions': [cid for cid, v in S.items() if v.get('wrong_attribution')]}
        print(n, 'all', res[n]['all'], 'dev', res[n]['dev'], 'heldout', res[n]['heldout'], '| vision-routed dev', res[n]['vision_routed_dev'], 'heldout', res[n]['vision_routed_heldout'])
        print('   wrong:', [cid for cid, v in S.items() if v.get('correct') is False], ' legibility:', res[n]['legibility'], ' false attributions:', res[n]['false_attributions'], ' calib:', res[n]['calibration'])
    # V3 vs V4 agreement (batch vs per case)
    a3, a4 = run('V3')['answers'], run('V4')['answers']; both = [c for c in a4 if c in a3]
    agree = sum(a3[c]['answer'] == a4[c]['answer'] for c in both); res['batch_vs_single'] = {'n': len(both), 'agree': agree}
    tok = {n: run(n)['tokens'] for n in ('V1', 'V2', 'V3', 'V4')}
    per_case = {'V1': tok['V1'] / 16, 'V2': tok['V2'] / 16, 'V3': tok['V3'] / 7, 'V4': tok['V4'] / 3}
    res['tokens'] = tok; res['tokens_per_case'] = {k: round(v) for k, v in per_case.items()}
    # K4: routing cost vs one model call per case
    single = sum(r['subagent_tokens'] for r in P if r['id'] in ('S1',)) ; general = next(r['subagent_tokens'] for r in P if r['id'] == 'P12s')
    n_cases = len(K); n_vis = len(ROUTED_TO_VISION) - 0
    res['routing_cost'] = {'all_cases_one_minimal_call_each': n_cases * 27000, 'all_cases_one_general_call_each': n_cases * general,
                           'routed_minimal_per_case': n_vis * 27000, 'routed_batched': round(n_vis * per_case['V1']), 'deterministic_cases': n_cases - n_vis}
    json.dump(res, open(os.path.join(HERE, 'score.result.json'), 'w'), indent=1)
    print('batch vs single', res['batch_vs_single'], '\ntokens per case', res['tokens_per_case'], '\nrouting', res['routing_cost'])
