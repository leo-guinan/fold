#!/usr/bin/env python3
"""Experiment 11 (shared) accounting (from Exp5): every spend goes to studio/ledger.jsonl (kind exp11s-cost) against budget.json.

    python3 cost.py spend <phase> --tokens N | --render S [--estimated] [--reason ...] [--note ...]
    python3 cost.py reuse <phase> <artifact> --saves-tokens N | --saves-render S [--validated yes|no] [--note ...]
    python3 cost.py status

Phases: diagnosis, direction, preview, final, evaluation.L0..L4, knowledge.retrieval, knowledge.validation, human.
`reuse` records avoided work: an existing artifact used instead of recomputing it. `--validated no` marks work
merely omitted (nobody checked that skipping it was safe), which the report keeps separate from avoided work.
"""
import json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); LEDGER = os.path.join(HERE, '..', '..', '..', 'ledger.jsonl')
B = json.load(open(os.path.join(HERE, 'budget.json')))
def entries():
    return [json.loads(l) for l in open(LEDGER) if '"exp11s-' in l]
def totals():
    t = {'tokens': {}, 'render': {}, 'tokens_all': 0, 'render_all': 0}
    for e in entries():
        if e['kind'] != 'exp11s-cost': continue
        t['tokens'][e['phase']] = t['tokens'].get(e['phase'], 0) + e.get('tokens', 0); t['tokens_all'] += e.get('tokens', 0)
        t['render'][e['phase']] = t['render'].get(e['phase'], 0) + e.get('render_wall_s', 0); t['render_all'] += e.get('render_wall_s', 0)
    return t
def arg(k, d=None):
    a = sys.argv; return a[a.index('--' + k) + 1] if '--' + k in a else d
if __name__ == '__main__':
    cmd = sys.argv[1]; ts = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    if cmd == 'spend':
        ph = sys.argv[2]; tok = int(arg('tokens', 0)); rs = float(arg('render', 0)); t = totals()
        if t['tokens_all'] + tok > B['limits']['model_tokens'] or t['render_all'] + rs > B['limits']['render_wall_s']:
            sys.exit(f"REFUSED: would exceed the experiment limit ({t['tokens_all']}+{tok} tokens, {t['render_all']:.0f}+{rs:.0f} s)")
        alloc = B['allocations'].get(ph)
        if alloc is not None and tok and t['tokens'].get(ph, 0) + tok > alloc and not arg('reason'):
            sys.exit(f"REFUSED: {ph} allocation {alloc} would be exceeded; give --reason to escalate")
        e = {'ts': ts, 'kind': 'exp11s-cost', 'phase': ph, 'tokens': tok, 'render_wall_s': rs, 'basis': 'estimated' if '--estimated' in sys.argv else 'measured'}
        if rs: e['energy_wh_estimate'] = round(rs * 7.5 / 3600, 2)
        for k in ('reason', 'note'):
            if arg(k): e[k] = arg(k)
        open(LEDGER, 'a').write(json.dumps(e) + '\n'); print('recorded', e)
    elif cmd == 'reuse':
        e = {'ts': ts, 'kind': 'exp11s-reuse', 'phase': sys.argv[2], 'artifact': sys.argv[3], 'saves_tokens': int(arg('saves-tokens', 0)),
             'saves_render_s': float(arg('saves-render', 0)), 'validated': arg('validated', 'no'), 'note': arg('note', '')}
        open(LEDGER, 'a').write(json.dumps(e) + '\n'); print('recorded', e)
    elif cmd == 'status':
        t = totals(); print(json.dumps(t, indent=1)); print('limit', B['limits'])
        R = [e for e in entries() if e['kind'] == 'exp11s-reuse']
        print('reused/avoided:', sum(e['saves_tokens'] for e in R), 'tokens,', sum(e['saves_render_s'] for e in R), 's render;',
              'validated', sum(e['saves_tokens'] for e in R if e['validated'] == 'yes'), 'tokens')
