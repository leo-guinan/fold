#!/usr/bin/env python3
"""Model observers: prepare jobs, ingest raw answers, keep the cache and the ledger honest.

The runner in this environment is a fresh Claude Code subagent per job (no API key is configured for direct
model calls). `prepare` writes one prompt per job; each job's cache key covers the observer spec, the versions
of the rubric dimensions it uses, the pack and the model, so changing one rubric dimension or one pack only
re-runs the jobs that use it. `ingest` validates each raw answer against the output schema, stores it
verbatim under runs/raw/, and records the job's cost in the studio ledger as evaluation (not rendering) work.

    python3 studio/eval/observe.py prepare      # → runs/jobs.json (skips jobs already in the cache)
    python3 studio/eval/observe.py ingest       # reads /tmp/obs-out/<job>.json → runs/raw/, ledger
"""
import hashlib, json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.dirname(HERE)
OUT = os.environ.get('FOLD_OBS_OUT', '/tmp/obs-out')
RUBRIC = json.load(open(os.path.join(HERE, 'rubric.json')))
DIM = {d['id']: d for d in RUBRIC['dimensions']}
PACKS = json.load(open(os.path.join(HERE, 'packs', 'index.json')))

# the evaluation plan: (pack name, observer spec, model, replicate)
PLAN = [(n, 'blind-visual', 'opus', 1) for n in ['FL-lowpoly-shots', 'FL-lowpoly-sparse', 'FL-lowpoly-events', 'FL-pixel-shots', 'FL-preview-shots',
                                                'OR-lowpoly-shots', 'OR-preview-shots', 'FL-ctl-dark', 'FL-ctl-shuffle', 'FL-ctl-missing', 'FL-ctl-repeat']]
PLAN += [('FL-lowpoly-shots', 'blind-visual', 'opus', 2), ('FL-lowpoly-shots', 'blind-visual', 'sonnet', 1), ('OR-lowpoly-shots', 'blind-visual', 'sonnet', 1)]
PLAN += [(n, 'blind-av', 'opus', 1) for n in ['FL-lowpoly-av', 'OR-lowpoly-av', 'FL-ctl-desync-av']]
# experiment improvement-r1: the revision under the same spec and models as the original's three runs
PLAN += [('FLr1-lowpoly-shots', 'blind-visual', 'opus', 1), ('FLr1-lowpoly-shots', 'blind-visual', 'opus', 2), ('FLr1-lowpoly-shots', 'blind-visual', 'sonnet', 1)]


def sha(x): return hashlib.sha256(x.encode()).hexdigest()


def prompt(spec, pack_dir, out_path):
    dims = '\n'.join(f"- {d}: {DIM[d]['question']} Anchors: " + '; '.join(f"{k}={v}" for k, v in DIM[d]['anchors'].items()) + f" (needs: {', '.join(DIM[d]['requires'])})" for d in spec['dimensions'])
    qs = '\n'.join(f'- {k}: {v}' for k, v in spec['questions'].items())
    audio = 'audio_features.txt' in os.listdir(pack_dir)
    return f"""You are an independent observer of a short animated film. You have NOT been told what it is about, and you must not try to find out.

RULES
- Read ONLY the files in {pack_dir}/ (README.txt, the sheet_*.png images{', and audio_features.txt' if audio else ''}). Open each image with the Read tool.
- Do not list, open or search any other file or folder, and do not use web search. Everything you may know is in that folder.
- Report only what the frames{' and audio features' if audio else ''} show. Keep literal observations ("a door opens at 2.0 s") apart from interpretations ("it feels tense"), and mark which is which.
- Each image is a sheet of still frames, each labelled with its time in seconds{' and shot number' if 'shot' in open(os.path.join(pack_dir, 'README.txt')).read() else ''}. You cannot see continuous motion between frames.{' You cannot hear the audio: you have a text list of audio features from a beat tracker.' if audio else ' You have no audio.'}

ANSWER THESE (cite timestamps for every claim):
{qs}

SCORE THESE DIMENSIONS on 0–5 using the anchors. Use the string "unavailable" (never 0) when your inputs cannot support a judgement, e.g. continuous motion from stills, or anything about sound without sound. For each dimension give: score, evidence (list of timestamps), explanation, confidence (0–1), limitations, suggested_improvement.
{dims}

OUTPUT
Write ONE JSON object to {out_path} with the Write tool, with exactly these keys:
{json.dumps(spec['output_schema']['properties'], indent=1)}
Use "dimension ids" exactly as listed above as the keys of "scores". After writing the file, reply with only the word: done"""


def prepare():
    os.makedirs(OUT, exist_ok=True); os.makedirs(os.path.join(HERE, 'runs', 'raw'), exist_ok=True)
    byname = {v['name']: (k, v) for k, v in PACKS.items()}; jobs = []
    for name, obs, model, rep in PLAN:
        pid, pack = byname[name]; spec = json.load(open(os.path.join(HERE, 'specs', obs + '.json')))
        dimv = {d: DIM[d]['version'] for d in spec['dimensions']}
        key = sha(json.dumps({'spec': spec['id'] + '@' + spec['version'], 'dims': dimv, 'pack': pid, 'model': model, 'rep': rep}, sort_keys=True))[:16]
        job = {'job': 'j' + key, 'pack': pid, 'pack_name': name, 'observer': obs, 'model': model, 'replicate': rep, 'dims': dimv,
               'out': os.path.join(OUT, f'j{key}.json'), 'cached': os.path.exists(os.path.join(HERE, 'runs', 'raw', f'j{key}.json'))}
        job['prompt'] = prompt(spec, pack['staged'], job['out'])
        os.makedirs('/tmp/obs-jobs', exist_ok=True); job['prompt_file'] = f"/tmp/obs-jobs/{job['job']}.txt"
        open(job['prompt_file'], 'w').write(job['prompt'])
        jobs.append(job)
    json.dump(jobs, open(os.path.join(HERE, 'runs', 'jobs.json'), 'w'), indent=1)
    todo = [j for j in jobs if not j['cached']]
    print(f'{len(jobs)} jobs, {len(jobs) - len(todo)} cached, {len(todo)} to run')
    for j in todo: print(j['job'], j['model'], j['observer'], j['pack'])


def ingest(costs=None):
    jobs = json.load(open(os.path.join(HERE, 'runs', 'jobs.json')))
    costs = costs or (json.load(open(os.path.join(HERE, 'runs', 'agent_costs.json'))) if os.path.exists(os.path.join(HERE, 'runs', 'agent_costs.json')) else {})
    ledger = os.path.join(STUDIO, 'ledger.jsonl'); done = 0
    for j in jobs:
        raw = os.path.join(HERE, 'runs', 'raw', j['job'] + '.json')
        if os.path.exists(raw) or not os.path.exists(j['out']): continue
        txt = open(j['out']).read()
        try: ans = json.loads(txt); problems = [k for k in ['events', 'changes', 'mood', 'engagement', 'scores'] if k not in ans]
        except Exception as e: ans = None; problems = [f'not JSON: {e}']
        spec = json.load(open(os.path.join(HERE, 'specs', j['observer'] + '.json')))
        if ans: problems += [f'missing score {d}' for d in spec['dimensions'] if d not in ans.get('scores', {})]
        rec = {'job': j['job'], 'observer_spec': f"fold-eval/{j['observer']}@0.1", 'pack': j['pack'], 'observer': j['observer'], 'model': j['model'], 'replicate': j['replicate'], 'dims': j['dims'],
               'ingested': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'schema_problems': problems, 'cost': costs.get(j['job']), 'answer': ans, 'raw_text': None if ans else txt}
        json.dump(rec, open(raw, 'w'), indent=1); done += 1
        c = costs.get(j['job']) or {}
        with open(ledger, 'a') as f:
            f.write(json.dumps({'ts': rec['ingested'], 'kind': 'evaluate-model', 'production': PACKS[j['pack']]['production'], 'observer': j['observer'], 'strategy': PACKS[j['pack']]['strategy'],
                                'control': PACKS[j['pack']].get('control') or PACKS[j['pack']].get('control_audio'), 'look': PACKS[j['pack']]['look'], 'tier': PACKS[j['pack']]['tier'],
                                'model': j['model'], 'job': j['job'], 'cache': 'miss', 'images': PACKS[j['pack']]['frames_shown'], 'pack_bytes': PACKS[j['pack']]['bytes'],
                                'tokens': c.get('tokens'), 'wall_s': c.get('seconds'), 'tool_uses': c.get('tool_uses'), 'schema_ok': not problems}) + '\n')
    print(f'ingested {done}')


def pairs_prepare():
    spec = json.load(open(os.path.join(HERE, 'specs', 'pairwise.json'))); P = json.load(open(os.path.join(HERE, 'packs', 'pairs.json')))
    dims = '\n'.join(f"- {d}: {DIM[d]['question']}" for d in spec['dimensions']); jobs = []
    for qid, q in P.items():
        key = 'k' + sha(json.dumps({'spec': spec['id'] + '@' + spec['version'], 'pack': qid, 'model': 'opus'}, sort_keys=True))[:16]
        out = os.path.join(OUT, key + '.json')
        prompt = f"""You are an independent judge comparing two versions, X and Y, of the same short animated film. You have NOT been told what the film is about or how the versions were made, and you must not try to find out.

RULES
- Read ONLY the files in {q['staged']}/ (README.txt, X/sheet_*.png and Y/sheet_*.png). Open each image with the Read tool.
- Do not list, open or search any other file or folder, and do not use web search.
- Each sheet holds still frames labelled with time in seconds and shot number. You cannot see motion and have no audio.
- The versions may differ a lot, a little, or not at all. Report only differences you can actually see; if you see none, say so.

DECIDE
1. Which version better communicates what happens and why: "X", "Y", or "no meaningful difference".
2. For each dimension: "X", "Y" or "same".
{dims}
3. List every concrete difference you see, each with a timestamp and shot, what X shows and what Y shows.

OUTPUT: write ONE JSON object to {out} with the Write tool:
{{"overall": "X|Y|no meaningful difference", "confidence": 0-1, "by_dimension": {{"<dimension>": "X|Y|same"}}, "differences": [{{"t": number, "shot": number, "X": "...", "Y": "..."}}], "reasons": "..."}}
After writing the file, reply only: done"""
        pf = f'/tmp/obs-jobs/{key}.txt'; open(pf, 'w').write(prompt)
        jobs.append({'job': key, 'pair': qid, **q, 'out': out, 'prompt_file': pf, 'cached': os.path.exists(os.path.join(HERE, 'runs', 'raw', key + '.json'))})
    json.dump(jobs, open(os.path.join(HERE, 'runs', 'pair_jobs.json'), 'w'), indent=1)
    for j in jobs: print(j['job'], j['pair'], j['order'])


def provenance():
    """One `evaluation-artifact` ledger line per evaluation (observer or grader job), written once: what was
    evaluated (production version, asset versions, render configuration), by what (evaluator, rubric and model),
    how (observation strategy), at what cost, from cache or not, where the evidence is, and how uncertain."""
    import glob, statistics
    done_f = os.path.join(HERE, 'runs', 'provenance_recorded.json')
    done = set(json.load(open(done_f))) if os.path.exists(done_f) else set()
    ledger = os.path.join(STUDIO, 'ledger.jsonl'); costs = {}
    for f in ('agent_costs.json', 'grader_costs.json'):
        pth = os.path.join(HERE, 'runs', f)
        if os.path.exists(pth):
            c = json.load(open(pth)); costs.update(c.get('per_job', c))
    assets = {}
    for kind in os.listdir(os.path.join(STUDIO, 'assets')):
        for f in os.listdir(os.path.join(STUDIO, 'assets', kind)):
            a = json.load(open(os.path.join(STUDIO, 'assets', kind, f))); assets[a['id']] = a['version']
    def prod_version(prod):
        sp = os.path.join(STUDIO, 'out', prod, 'spec.json')
        spec = json.load(open(sp)); used = sorted({n['asset'] for n in spec['nodes'].values()})
        return sha(open(sp).read())[:16], {a: assets.get(a) for a in used}
    n = 0
    for f in sorted(glob.glob(os.path.join(HERE, 'runs', 'raw', '*.json'))):
        r = json.load(open(f)); job = r['job']
        if job in done: continue
        if job.startswith('j'):
            P = PACKS[r['pack']]; prod = P['production']
            run = json.load(open(os.path.join(STUDIO, 'out', prod, f"{P['look']}-{P['tier']}", 'run.json')))
            pv, av = prod_version(prod)
            conf = [v.get('confidence') for v in (r['answer'] or {}).get('scores', {}).values() if isinstance(v.get('confidence'), (int, float))]
            entry = {'kind': 'evaluation-artifact', 'job': job, 'production': prod, 'production_version': pv, 'asset_versions': av,
                     'render': {'look': P['look'], 'tier': P['tier'], 'shot_keys': [x['key'] for x in run['shots']]},
                     'evaluator': f"fold-eval/{r['observer']}@0.1", 'rubric': 'fold-studio-rubric@0.1', 'dimension_versions': r['dims'], 'model': r['model'], 'replicate': r['replicate'],
                     'strategy': P['strategy'], 'control': P.get('control') or P.get('control_audio'), 'information': {'available': P['available'], 'unavailable': P['unavailable'], 'frames_shown': P['frames_shown']},
                     'inference': costs.get(job), 'cache': 'miss', 'evidence': os.path.relpath(f, STUDIO),
                     'uncertainty': {'observer_mean_confidence': round(statistics.mean(conf), 3) if conf else None, 'replicates_of_this_config': None, 'note': 'single observer; see reports/summary.json for spread across replicates'}}
        else:
            entry = {'kind': 'evaluation-artifact', 'job': job, 'evaluator': 'fold-eval/intent-aware@0.1', 'model': r.get('model'), 'reconstructions': len(r.get('labels', {})),
                     'inference': costs.get(job), 'cache': 'miss', 'evidence': os.path.relpath(f, STUDIO), 'uncertainty': {'note': 'agreement with the other model\'s grader is in runs/metrics.json'}}
        entry['ts'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
        open(ledger, 'a').write(json.dumps(entry) + '\n'); done.add(job); n += 1
    json.dump(sorted(done), open(done_f, 'w'))
    print(f'provenance recorded for {n} evaluations')


def record_hits():
    """Ledger lines for jobs answered from the cache in this plan (work avoided)."""
    jobs = json.load(open(os.path.join(HERE, 'runs', 'jobs.json'))); costs = json.load(open(os.path.join(HERE, 'runs', 'agent_costs.json')))
    with open(os.path.join(STUDIO, 'ledger.jsonl'), 'a') as f:
        for j in jobs:
            if j['cached']:
                c = costs.get(j['job'], {})
                f.write(json.dumps({'ts': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'kind': 'evaluate-model', 'job': j['job'], 'observer': j['observer'], 'model': j['model'],
                                    'production': PACKS[j['pack']]['production'], 'cache': 'hit', 'avoided_tokens': c.get('tokens'), 'avoided_s': c.get('seconds')}) + '\n')


if __name__ == '__main__':
    {'prepare': prepare, 'ingest': ingest, 'provenance': provenance, 'hits': record_hits, 'pairs': pairs_prepare}[sys.argv[1]]()
