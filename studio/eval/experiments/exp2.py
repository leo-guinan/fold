#!/usr/bin/env python3
"""Experiment 2 (Director's Cut): build the blind comparison, ingest it, score it against the registration.

    python3 studio/eval/experiments/exp2.py prepare     # libraries, packs, prompts for every job
    python3 studio/eval/experiments/exp2.py curves      # grader prompts: what is known after each shot
    python3 studio/eval/experiments/exp2.py grade       # grader prompts: reconstructions vs intent (mixed, shuffled)
    python3 studio/eval/experiments/exp2.py report      # score + write experiments/directors-cut.result.{json,md}
Films are opaque ids: f7a1 = original draft, fdc1 = Director's Cut draft.
"""
import hashlib, json, os, random, shutil, statistics as st, sys, time
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); STUDIO = os.path.dirname(HERE); EXP = os.path.join(HERE, 'experiments')
sys.path.insert(0, HERE)
import progressive as PG
import observe as OB
OUT, JOBS, OBS = '/tmp/obs-out', '/tmp/obs-jobs', '/tmp/obs'
FILMS = {'f7a1': 'original', 'fdc1': 'directors-cut'}
REG = json.load(open(os.path.join(EXP, 'directors-cut.json')))
INTENT = json.load(open(os.path.join(HERE, 'intent', 'first-light.json')))['propositions']
J = lambda p: json.load(open(p))


def absolute_pack(film):
    d = os.path.join(OBS, 'm' + hashlib.sha256(film.encode()).hexdigest()[:9]); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    shots = sorted(f for f in os.listdir(os.path.join(PG.LIB, film)) if f.startswith('shot_'))
    for k, f in enumerate(shots, 1): shutil.copy(os.path.join(PG.LIB, film, f), os.path.join(d, f'sheet_{k:02d}.png'))
    open(os.path.join(d, 'README.txt'), 'w').write('21.00 s of video at 24 fps. Each image is one shot: still frames every half second, each labelled with its time in seconds and its shot number.\n')
    return d


def prepare():
    PG.library('first-light-dc/lowpoly-draft', 'fdc1')
    jobs = []
    spec = J(os.path.join(HERE, 'specs', 'blind-visual.json'))
    for film in FILMS:
        d = absolute_pack(film)
        for model, rep in (('opus', 1), ('opus', 2), ('sonnet', 1)):
            jid = f'e2a_{film}_{model}{rep}'; out = os.path.join(OUT, jid + '.json')
            open(os.path.join(JOBS, jid + '.txt'), 'w').write(OB.prompt(spec, d, out)); jobs.append({'job': jid, 'kind': 'absolute', 'film': film, 'model': model, 'out': out})
    for tag, (a, b) in (('dr', ('f7a1', 'fdc1')), ('nul', ('fdc1', 'fdc1'))):
        for qid, v in PG.pairpack(a, b, tag).items():
            for model in (('opus', 'sonnet') if tag == 'dr' else ('opus',)):
                jid = f'{qid}_{model}'; PG.pair_prompt(qid, v['dir'])
                txt = open(os.path.join(JOBS, qid + '.txt')).read().replace(f'{OUT}/{qid}.json', f'{OUT}/{jid}.json')
                open(os.path.join(JOBS, jid + '.txt'), 'w').write(txt)
                jobs.append({'job': jid, 'kind': 'pairwise', 'pair': tag, 'order': v['order'], 'X': v['X'], 'Y': v['Y'], 'model': model, 'out': os.path.join(OUT, jid + '.json')})
    reg = os.path.join(HERE, 'runs', 'progressive_observers.json'); R = J(reg); R['sdc1o'] = {'film': 'fdc1', 'kind': 'sequential'}; json.dump(R, open(reg, 'w'), indent=1)
    PG.seq('fdc1', 'sdc1o'); jobs.append({'job': 'sdc1o', 'kind': 'sequential', 'film': 'fdc1', 'model': 'opus'})
    json.dump(jobs, open(os.path.join(EXP, 'exp2.jobs.json'), 'w'), indent=1)
    for j in jobs: print(j['job'], j['kind'])


def props_text(): return '\n'.join(f"- {p['id']} ({p['type']}): {p['text']}" for p in INTENT)


def grader_prompt(items, out, what):
    return f"""You are grading what viewers understood of a short animated film. You are given the INTENDED propositions and several independent viewers' {what} (labelled). Viewers were not told the intent. Different reports may come from different versions of the film or from different points in it; you are not told which, and must not guess.

Use only this text. Do not open any other file and do not search.

For EVERY report and EVERY proposition give a verdict: transmitted (clearly stated, any wording), partial (some of it, a key part missing or vague), distorted (contradicts it or gets it materially wrong), lost (not present). Quote the supporting words (≤ 20) for anything but lost. Then list what each report asserts that is NOT in the intent, marked "interpretation" or "error".

INTENDED PROPOSITIONS
{props_text()}

REPORTS
{items}

OUTPUT: write ONE JSON object to {out} with the Write tool:
{{"grades": {{"<label>": {{"verdicts": {{"<proposition id>": {{"verdict": "...", "quote": "..."}}}}, "introduced": [{{"claim": "...", "kind": "interpretation|error"}}]}}}}}}
After writing the file, reply only: done"""


def state_text(s):
    return (f"STORY SO FAR: {s.get('story_so_far', '')}\nCAUSES: " + '; '.join(f"{c.get('cause')} → {c.get('effect')}" for c in s.get('causal_relations', []))
            + f"\nEMOTION: {s.get('emotion', '')}\nPREDICTIONS: " + '; '.join(s.get('predictions', [])))


def curves():
    """One grader per model over every per-shot state (original sequential, original prefixes, cut sequential), shuffled."""
    states = []
    for k in range(1, 7):
        states.append((f'seq:f7a1:{k}', J(os.path.join(OUT, f's7a1o_shot{k:02d}.json'))))
        states.append((f'pre:f7a1:{k}', J(os.path.join(OUT, f'f7a1_p{k}.json'))))
    for k in range(1, 9): states.append((f'seq:fdc1:{k}', J(os.path.join(OUT, f'sdc1o_shot{k:02d}.json'))))
    jobs = []
    for model in ('opus', 'sonnet'):
        order = states[:]; random.Random('curves-' + model).shuffle(order)
        labels = {f'S{i + 1}': key for i, (key, _) in enumerate(order)}
        jid = f'e2c_{model}'; out = os.path.join(OUT, jid + '.json')
        items = '\n\n'.join(f'=== {lab} ===\n{state_text(dict(states)[key])}' for lab, key in labels.items())
        open(os.path.join(JOBS, jid + '.txt'), 'w').write(grader_prompt(items, out, "running accounts, each written partway through or at the end of a film,"))
        jobs.append({'job': jid, 'model': model, 'labels': labels, 'out': out})
    json.dump(jobs, open(os.path.join(EXP, 'exp2.curve_jobs.json'), 'w'), indent=1); print([j['job'] for j in jobs])


def recon(a):
    from grade import recon_text
    return recon_text(a)


def grade():
    recs = [(j['job'], J(j['out'])) for j in J(os.path.join(EXP, 'exp2.jobs.json')) if j['kind'] == 'absolute']
    jobs = []
    for model in ('opus', 'sonnet'):
        order = recs[:]; random.Random('e2g-' + model).shuffle(order)
        labels = {f'R{i + 1}': jid for i, (jid, _) in enumerate(order)}
        jid = f'e2g_{model}'; out = os.path.join(OUT, jid + '.json')
        items = '\n\n'.join(f'=== {lab} ===\n{recon(dict(recs)[j])}' for lab, j in labels.items())
        open(os.path.join(JOBS, jid + '.txt'), 'w').write(grader_prompt(items, out, 'RECONSTRUCTIONS of the whole film'))
        jobs.append({'job': jid, 'model': model, 'labels': labels, 'out': out})
    json.dump(jobs, open(os.path.join(EXP, 'exp2.grade_jobs.json'), 'w'), indent=1); print([j['job'] for j in jobs])


V = {'transmitted': 1, 'partial': .5}


def report():
    jobs = J(os.path.join(EXP, 'exp2.jobs.json')); res = {'registered': REG['registered'], 'evaluated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'criteria': {}}
    # pairwise
    P = []
    for j in (x for x in jobs if x['kind'] == 'pairwise'):
        a = J(j['out']); pick = a['overall'].strip()
        cut_label = 'X' if FILMS.get(j['X']) == 'directors-cut' and j['pair'] == 'dr' else 'Y' if j['pair'] == 'dr' else None
        choice = 'no difference' if pick.lower().startswith('no') else ('cut' if pick == cut_label else 'original' if j['pair'] == 'dr' else pick)
        P.append({'pair': j['pair'], 'order': j['order'], 'model': j['model'], 'choice': choice, 'confidence': a.get('confidence'),
                  'dims': {k: ('cut' if v == cut_label else 'same' if v == 'same' else ('original' if j['pair'] == 'dr' else v)) for k, v in a.get('by_dimension', {}).items()},
                  'reasons': a.get('reasons', '')[:500], 'story_cut': a.get('story_' + (cut_label or 'X'), '')[:400]})
    res['pairwise'] = P
    dr = [p for p in P if p['pair'] == 'dr']; nul = [p for p in P if p['pair'] == 'nul']
    res['criteria']['pairwise'] = {'pass': len(dr) == 4 and all(p['choice'] == 'cut' for p in dr) and (all(p['choice'] == 'no difference' for p in nul) or len({p['choice'] for p in nul}) == 2),
                                   'observed': f"cut chosen {sum(p['choice'] == 'cut' for p in dr)}/{len(dr)}; null pair: {[p['choice'] for p in nul]}"}
    # graded reconstructions
    G = {}
    for g in J(os.path.join(EXP, 'exp2.grade_jobs.json')):
        d = J(g['out'])
        for lab, jid in g['labels'].items(): G.setdefault(jid, {})[g['model']] = d['grades'][lab]['verdicts']
    film_of = {j['job']: j['film'] for j in jobs if j['kind'] == 'absolute'}
    def retained(v, ids=None): ps = [p for p in INTENT if not ids or p['id'] in ids]; return sum(V.get((v.get(p['id']) or {}).get('verdict'), 0) for p in ps) / len(ps)
    R = {f: [st.mean(retained(v) for v in G[j].values()) for j in G if film_of[j] == f] for f in FILMS}
    C = {f: [st.mean(retained(v, ['FL10', 'FL11']) for v in G[j].values()) for j in G if film_of[j] == f] for f in FILMS}
    res['graded'] = {'retained': R, 'causal': C}
    res['criteria']['graded_retained'] = {'pass': st.mean(R['fdc1']) >= st.mean(R['f7a1']) + 0.10, 'observed': f"{st.mean(R['f7a1']):.3f} → {st.mean(R['fdc1']):.3f}"}
    res['criteria']['graded_causal'] = {'pass': st.mean(C['fdc1']) > st.mean(C['f7a1']), 'observed': f"{st.mean(C['f7a1']):.3f} → {st.mean(C['fdc1']):.3f}"}
    moved = {}
    for pid in ('FL5', 'FL6', 'FL8', 'FL9'):
        o = [V.get((v.get(pid) or {}).get('verdict'), 0) for j in G if film_of[j] == 'f7a1' for v in G[j].values()]
        c = [V.get((v.get(pid) or {}).get('verdict'), 0) for j in G if film_of[j] == 'fdc1' for v in G[j].values()]
        moved[pid] = {'original': o, 'cut': c, 'cut_majority_at_least_partial': sum(x >= .5 for x in c) > len(c) / 2, 'up': st.mean(c) > st.mean(o)}
    res['targets'] = moved
    res['criteria']['targets'] = {'pass': sum(m['up'] and m['cut_majority_at_least_partial'] for m in moved.values()) >= 3, 'observed': {k: f"{st.mean(m['original']):.2f} → {st.mean(m['cut']):.2f}" for k, m in moved.items()}}
    # grader agreement
    agree = []
    for jid, by in G.items():
        if len(by) == 2:
            a, b = list(by.values()); agree.append(sum((a.get(p['id']) or {}).get('verdict') == (b.get(p['id']) or {}).get('verdict') for p in INTENT) / len(INTENT))
    res['grader_agreement'] = round(st.mean(agree), 3) if agree else None
    # absolute scores
    S = {}
    for j in (x for x in jobs if x['kind'] == 'absolute'):
        a = J(j['out'])
        for d, s in a['scores'].items():
            if isinstance(s.get('score'), (int, float)): S.setdefault(d, {}).setdefault(j['film'], []).append(s['score'])
    res['scores'] = {d: {FILMS[f]: v for f, v in by.items()} for d, by in S.items()}
    # technical sync and cost
    T = J(os.path.join(HERE, 'runs', 'technical.json'))
    sync = {c['condition']: next((k['measured'] for k in c['checks'] if 'kick' in k['check']), None) for c in T['conditions'] if c['condition'] in ('FL-lowpoly', 'FL-dc')}
    res['sync'] = sync
    dcs = sync.get('FL-dc') or {}
    res['criteria']['sync'] = {'pass': dcs.get('bt1359') == 'undetectable', 'observed': f"original {sync.get('FL-lowpoly', {}).get('sound_advanced_ms')} ms ({sync.get('FL-lowpoly', {}).get('bt1359')}) → cut {dcs.get('sound_advanced_ms')} ms ({dcs.get('bt1359')})"}
    L = [json.loads(l) for l in open(os.path.join(STUDIO, 'ledger.jsonl')) if l.strip()]
    def wall(prod): rs = [l for l in L if l.get('kind') == 'render' and l.get('production') == prod and l.get('look') == 'lowpoly' and l.get('tier') == 'draft']; cur = {}; [cur.__setitem__(r['shot'], r['key']) for r in rs]; return sum(next((r['wall_s'] for r in rs if r['shot'] == s and r['key'] == k and r['cache'] == 'miss'), 0) for s, k in cur.items())
    wo, wd = wall('first-light'), wall('first-light-dc')
    before = open(os.path.join(EXP, 'directors-cut.assets-before.txt')).read().split('\n')
    import subprocess
    after = subprocess.run(['node', 'studio/bin/studio.mjs', 'assets'], cwd=os.path.dirname(STUDIO), capture_output=True, text=True).stdout
    after = [' '.join(l.split()[:2]) for l in after.split('\n') if l and not l.startswith(' ')]
    same_assets = sorted(filter(None, before)) == sorted(after)
    res['cost'] = {'render_original_s': round(wo, 1), 'render_cut_s': round(wd, 1)}
    res['criteria']['cost'] = {'pass': abs(wd - wo) / wo <= 0.2 and same_assets, 'observed': f"render {wo:.0f} s → {wd:.0f} s ({(wd - wo) / wo * 100:+.0f}%); assets unchanged: {same_assets}"}
    json.dump(res, open(os.path.join(EXP, 'directors-cut.result.json'), 'w'), indent=1)
    for k, v in res['criteria'].items(): print(('PASS ' if v['pass'] else 'FAIL ') + k, v['observed'])




def curvereport():
    """Knowledge after each shot: propositions held (graded), what each shot added, sequential vs independent."""
    jobs = J(os.path.join(EXP, 'exp2.curve_jobs.json')); by = {}
    for g in jobs:
        d = J(g['out'])
        for lab, key in g['labels'].items(): by.setdefault(key, []).append(d['grades'][lab]['verdicts'])
    def known(key):
        vs = by[key]; return {p['id']: st.mean(V.get((v.get(p['id']) or {}).get('verdict'), 0) for v in vs) for p in INTENT}
    C = {key: known(key) for key in by}
    curve = lambda prefix, n: [round(sum(C[f'{prefix}:{k}'].values()) / len(INTENT), 3) for k in range(1, n + 1)]
    out = {'original_sequential': curve('seq:f7a1', 6), 'original_independent': curve('pre:f7a1', 6), 'cut_sequential': curve('seq:fdc1', 8)}
    # what each shot added (propositions whose score rose by ≥ 0.5 from the previous boundary), sequential
    gains = {}
    for film, n in (('f7a1', 6), ('fdc1', 8)):
        prev = {p['id']: 0 for p in INTENT}; gains[film] = []
        for k in range(1, n + 1):
            cur = C[f'seq:{film}:{k}']; gains[film].append([pid for pid in cur if cur[pid] - prev[pid] >= 0.5]); prev = cur
    out['gains'] = gains
    # self-conditioning: sequential minus independent, per boundary (original)
    out['self_conditioning'] = [round(a - b, 3) for a, b in zip(out['original_sequential'], out['original_independent'])]
    out['known'] = C
    json.dump(out, open(os.path.join(EXP, 'directors-cut.curves.json'), 'w'), indent=1)
    for k, v in out.items():
        if k not in ('known',): print(k, v)


if __name__ == '__main__':
    {'prepare': prepare, 'curves': curves, 'grade': grade, 'report': report, 'curvereport': curvereport}[sys.argv[1]]()
