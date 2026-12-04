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
        rec = {'job': j['job'], 'pack': j['pack'], 'observer': j['observer'], 'model': j['model'], 'replicate': j['replicate'], 'dims': j['dims'],
               'ingested': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'schema_problems': problems, 'cost': costs.get(j['job']), 'answer': ans, 'raw_text': None if ans else txt}
        json.dump(rec, open(raw, 'w'), indent=1); done += 1
        c = costs.get(j['job']) or {}
        with open(ledger, 'a') as f:
            f.write(json.dumps({'ts': rec['ingested'], 'kind': 'evaluate-model', 'production': PACKS[j['pack']]['production'], 'observer': j['observer'], 'strategy': PACKS[j['pack']]['strategy'],
                                'control': PACKS[j['pack']].get('control') or PACKS[j['pack']].get('control_audio'), 'look': PACKS[j['pack']]['look'], 'tier': PACKS[j['pack']]['tier'],
                                'model': j['model'], 'job': j['job'], 'cache': 'miss', 'images': PACKS[j['pack']]['frames_shown'], 'pack_bytes': PACKS[j['pack']]['bytes'],
                                'tokens': c.get('tokens'), 'wall_s': c.get('seconds'), 'tool_uses': c.get('tool_uses'), 'schema_ok': not problems}) + '\n')
    print(f'ingested {done}')


if __name__ == '__main__':
    {'prepare': prepare, 'ingest': ingest}[sys.argv[1]]()
